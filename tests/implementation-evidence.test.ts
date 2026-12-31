import { mkdtempSync, rmSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ enabled: false }));
vi.mock("../src/lib/config", () => ({ openaiApiKey: () => auth.enabled ? "mock-credential" : undefined }));

import { buildReviewRequest, generateReview, requestReviewAssessment, REVIEW_PROMPT_HASH, REVIEW_PROMPT_VERSION, reviewContentSchema, validateReviewEvidence, type ReviewAssessmentInput } from "../src/lib/review";
import { closeDatabases, createSession, latestSnapshot, setStatus, storeRun } from "../src/lib/db";
import { getProblem } from "../src/lib/problems";
import { REVIEW_AREAS, type CaseStatus, type Rating, type RunResult } from "../src/lib/types";

let folder: string;
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "implementation-evidence-"));
  process.env.INTERVIEW_DB_PATH = join(folder, "isolated.sqlite");
  auth.enabled = false;
  vi.stubGlobal("fetch", vi.fn(() => { throw new Error("Unexpected mocked network request"); }));
});
afterEach(() => {
  closeDatabases();
  rmSync(folder, { recursive: true, force: true });
  delete process.env.INTERVIEW_DB_PATH;
  vi.unstubAllGlobals();
});

function fixture(): ReviewAssessmentInput {
  const problem = getProblem("lc-1");
  const time = "2026-12-30T00:00:00.000Z";
  return {
    problem,
    session: { id: "i_binding", problemId: problem.id, createdAt: time, updatedAt: time, status: "ended", stage: "ended", elapsedSeconds: 600, hintLevel: 0, heartbeatAt: null },
    events: [],
    snapshots: [{ id: "s_current", sessionId: "i_binding", version: 2, code: problem.referenceCode, createdAt: time }],
    // Synthetic recorded results; these tests do not execute Java or a real model.
    runs: [{
      id: "r_current", sessionId: "i_binding", snapshotId: "s_current", version: 2,
      source: "samples", status: "complete", createdAt: time,
      results: [{ name: "synthetic", input: { nums: [2, 7], target: 9 }, expected: [0, 1], actual: [0, 1], status: "passed", stdout: "", stderr: "", durationMs: 1 }],
    }],
  };
}

function report(rating: Rating = "meets", evidenceIds = ["s_current", "r_current"]) {
  return reviewContentSchema.parse({
    summary: "Synthetic evidence-binding check; not a human assessment.",
    dimensions: REVIEW_AREAS.map((area) => ({
      area, rating: area === "implementation" ? rating : "unobserved",
      feedback: area === "implementation" ? "当前代码通过给定测试，达到实现要求。" : "没有相关观察。",
      evidenceIds: area === "implementation" ? evidenceIds : [],
    })),
    improvements: [], englishExamples: [], weakTopics: [], independence: "fixture", limitations: [],
  });
}

function assess(input: ReviewAssessmentInput, rating: Rating = "meets", ids?: string[]) {
  const prepared = buildReviewRequest(input);
  return validateReviewEvidence(report(rating, ids), prepared.ids, prepared.evidenceEvents, prepared)
    .dimensions.find((dimension) => dimension.area === "implementation")!;
}

describe("B1–B9 current implementation evidence", () => {
  it("B1: code alone cannot support meets or strong, and lack of evidence is not developing", () => {
    const input = fixture();
    input.runs = [];
    for (const rating of ["meets", "strong"] as const) {
      const dimension = assess(input, rating, ["s_current"]);
      expect(dimension.rating).toBe("unobserved");
      expect(dimension.feedback).not.toContain("当前代码通过给定测试");
    }
  });

  it("B2: current snapshot plus an old passing run cannot qualify", () => {
    const input = fixture();
    input.snapshots.unshift({ ...input.snapshots[0], id: "s_old", version: 1 });
    Object.assign(input.runs[0], { snapshotId: "s_old", version: 1 });
    expect(assess(input).rating).toBe("unobserved");
  });

  it("B2: mixing an old citation into otherwise sufficient evidence is rejected", () => {
    const input = fixture();
    input.snapshots.unshift({ ...input.snapshots[0], id: "s_old", version: 1 });
    input.runs.push({ ...structuredClone(input.runs[0]), id: "r_old", snapshotId: "s_old", version: 1 });
    expect(assess(input, "strong", ["s_current", "r_current", "r_old"]).rating).toBe("unobserved");
    expect(assess(input, "strong", ["s_current", "r_current", "s_old"]).rating).toBe("unobserved");
  });

  it.each([
    ["snapshotId", "different-snapshot"], ["sessionId", "different-session"], ["version", 1],
  ] as const)("B3: a run with mismatched %s cannot support current code", (field, value) => {
    const input = fixture();
    Object.assign(input.runs[0], { [field]: value });
    expect(assess(input).rating).toBe("unobserved");
  });

  it("B3: another session's snapshot cannot replace this session's latest snapshot", () => {
    const input = fixture();
    input.snapshots.push({ ...input.snapshots[0], sessionId: "other", id: "s_other", version: 100 });
    input.runs.push({ ...structuredClone(input.runs[0]), id: "r_other", sessionId: "other", snapshotId: "s_other", version: 100 });
    expect(assess(input, "strong", ["s_other", "r_other"]).rating).toBe("unobserved");
    expect(assess(input, "strong").rating).toBe("strong");
  });

  it.each(["compile_error", "runtime_error", "timeout", "output_limit", "unavailable"] as const)("B4: a completed run with %s is not a passing run", (status) => {
    const input = fixture();
    input.runs[0].results[0].status = status;
    expect(assess(input).rating).toBe("unobserved");
  });

  it("B4: unavailable run status does not become passing because a case says passed", () => {
    const input = fixture();
    input.runs[0].status = "unavailable";
    expect(assess(input).rating).toBe("unobserved");
  });

  it("B5: empty results cannot produce a vacuous passing judgment", () => {
    const input = fixture();
    input.runs[0].results = [];
    expect(assess(input).rating).toBe("unobserved");
  });

  it.each(["executed", "passed"] as const)("B6: %s without its own expected value is not a verified pass", (status) => {
    const input = fixture();
    input.runs[0].source = "custom";
    delete input.runs[0].results[0].expected;
    input.runs[0].results[0].status = status;
    expect(assess(input).rating).toBe("unobserved");
  });

  it("B6: expected:null is an explicit expected value", () => {
    const input = fixture();
    input.runs[0].results[0].expected = null;
    input.runs[0].results[0].actual = null;
    expect(assess(input).rating).toBe("meets");
  });

  it.each(["failed", "compile_error", "runtime_error", "timeout", "output_limit"] as const)("B7: another current %s result cannot be ignored in favor of a passing run", (status) => {
    const input = fixture();
    const conflicting = structuredClone(input.runs[0]);
    conflicting.id = "r_conflicting";
    conflicting.results[0].status = status;
    input.runs.push(conflicting);
    expect(assess(input, "strong").rating).toBe("unobserved");
  });

  it("B7: mixed passing and failing cases in one run cannot qualify", () => {
    const input = fixture();
    input.runs[0].results.push({ ...input.runs[0].results[0], name: "failed-case", status: "failed" });
    expect(assess(input).rating).toBe("unobserved");
  });

  it("B8: preserves a concrete current-code defect and a neutral static observation without runtime evidence", () => {
    const input = fixture();
    input.runs = [];
    input.snapshots[0].code = "class Solution { public int[] twoSum(int[] nums, int target) { return new int[]{0, 0}; } }";
    const prepared = buildReviewRequest(input);
    const defect = report("developing", ["s_current"]);
    defect.dimensions[3].feedback = "当前代码 return new int[]{0, 0} 复用了同一个索引，违反两个不同元素的约定。";
    const neutral = report("unobserved", ["s_current"]);
    neutral.dimensions[3].feedback = "当前方法体只有一个 return 分支；尚未执行这份代码。";
    for (const original of [defect, neutral]) {
      const expected = structuredClone(original.dimensions[3]);
      expect(validateReviewEvidence(original, prepared.ids, prepared.evidenceEvents, prepared).dimensions[3]).toEqual(expected);
    }
  });

  it("B8: retains an existing developing judgment supported by a current failed case", () => {
    const input = fixture();
    input.runs[0].results[0].status = "failed";
    input.runs[0].results[0].actual = [0, 0];
    expect(assess(input, "developing").rating).toBe("developing");
  });

  it.each(["meets", "strong"] as const)("B9: keeps %s when current snapshot, cited run and actual passing evidence agree", (rating) => {
    expect(assess(fixture(), rating).rating).toBe(rating);
  });

  it.each(["meets", "strong"] as const)("retains a valid %s implementation through the mock request and records the review prompt identity", async (rating) => {
    const input = fixture();
    const original = report(rating);
    auth.enabled = true;
    const network = vi.fn(async (_url: unknown, options?: RequestInit) => {
      const sent = JSON.parse(String(options?.body));
      expect(createHash("sha256").update(sent.instructions).digest("hex")).toBe(REVIEW_PROMPT_HASH);
      const evidence = JSON.parse(sent.input);
      expect(evidence.runs).toEqual(input.runs);
      return Response.json({ status: "completed", output: [{ type: "message", content: [{ type: "output_text", text: JSON.stringify(original) }] }] });
    });
    vi.stubGlobal("fetch", network);
    const result = await requestReviewAssessment(input);
    const prepared = buildReviewRequest(input);
    expect(network).toHaveBeenCalledTimes(1);
    expect(prepared.promptVersion).toBe(REVIEW_PROMPT_VERSION);
    expect(prepared.promptHash).toBe(REVIEW_PROMPT_HASH);
    expect(result.observation).toMatchObject({ promptVersion: prepared.promptVersion, promptHash: prepared.promptHash });
    expect(result.observation.parsed).toEqual(original);
    expect(result.content.dimensions[3]).toEqual(original.dimensions[3]);
    expect(result.evidenceCorrections).toEqual([]);
    expect(result.observation.changes.some((change) => change.path.startsWith("/dimensions/3/"))).toBe(false);
  });

  it("B9: requires both the current snapshot and a valid corresponding run to be cited", () => {
    expect(assess(fixture(), "meets", ["s_current"]).rating).toBe("unobserved");
    expect(assess(fixture(), "meets", ["r_current"]).rating).toBe("unobserved");
  });

  it("records the new evidence-binding reason without losing the model's original positive claim", async () => {
    const input = fixture();
    input.runs = [];
    const original = report("strong", ["s_current"]);
    auth.enabled = true;
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({
      status: "completed", output: [{ type: "message", content: [{ type: "output_text", text: JSON.stringify(original) }] }],
    })));
    const result = await requestReviewAssessment(input);
    expect(result.observation.parsed).toEqual(original);
    expect(result.content.dimensions[3].rating).toBe("unobserved");
    const changes = result.observation.changes.filter((change) => change.path.startsWith("/dimensions/3/"));
    expect(changes.length).toBeGreaterThan(0);
    expect(changes.every((change) => change.reason.includes("当前") && change.reason.includes("运行"))).toBe(true);
  });
});

describe("partial reviews use the same implementation evidence threshold", () => {
  async function partial(status: CaseStatus | "empty", withExpected = true, contradictory = false) {
    const problem = getProblem("lc-1");
    const session = createSession(problem.id, problem.referenceCode);
    setStatus(session.id, "ended");
    const snapshot = latestSnapshot(session.id);
    const run: RunResult = {
      ...fixture().runs[0], id: `${session.id}_r_partial`, sessionId: session.id, snapshotId: snapshot.id, version: snapshot.version, source: "hidden",
    };
    if (status === "empty") run.results = [];
    else run.results[0].status = status;
    if (!withExpected && run.results[0]) delete run.results[0].expected;
    storeRun(run);
    if (contradictory) {
      const other = structuredClone(run);
      other.id = `${session.id}_r_failed_sample`;
      other.source = "samples";
      other.results[0].status = "failed";
      storeRun(other);
    }
    return (await generateReview(session.id, problem)).dimensions[3];
  }

  it.each(["empty", "executed", "compile_error", "runtime_error", "timeout", "output_limit", "unavailable"] as const)("does not call %s an implementation pass or infer a negative grade from missing usable evidence", async (status) => {
    expect((await partial(status)).rating).toBe("unobserved");
  });
  it("requires expected values even in a synthetically labeled passed run", async () => {
    expect((await partial("passed", false)).rating).toBe("unobserved");
  });
  it("preserves genuine passing evidence and distinguishes an explicit failed expected result", async () => {
    expect((await partial("passed")).rating).toBe("meets");
    // Separate session keeps both sets of synthetic records independent.
    expect((await partial("failed")).rating).toBe("developing");
  });
  it("cannot select a passing hidden run while ignoring a current failed sample", async () => {
    expect((await partial("passed", true, true)).rating).toBe("developing");
  });
});
