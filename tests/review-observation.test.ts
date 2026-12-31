import { mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/lib/config", () => ({ openaiApiKey: () => "mock-credential-not-a-real-key" }));

import { requestReviewAssessment, reviewContentSchema, type ReviewAssessmentInput } from "../src/lib/review";
import { ReviewAssessmentError, reviewFieldChanges } from "../src/lib/review-observation";
import { AREA_LABELS, REVIEW_AREAS } from "../src/lib/types";
import { reviewScenarios, type ReviewScenario } from "../evals/review-scenarios";
import { evaluateReviewScenario } from "../evals/review-result";
import { EvaluationArtifactWriteError, saveEvaluationReport } from "../evals/artifacts";

const temporaryFolders: string[] = [];
const network = vi.fn();

beforeEach(() => {
  network.mockReset();
  // No test in this file can fall through to the network or the credential loader.
  network.mockRejectedValue(new Error("Unexpected mocked request"));
  vi.stubGlobal("fetch", network);
});
afterEach(() => {
  vi.unstubAllGlobals();
  for (const folder of temporaryFolders.splice(0)) rmSync(folder, { recursive: true, force: true });
});

function fixture(): ReviewAssessmentInput {
  const input = structuredClone(reviewScenarios.find((row) => row.id === "review-code-only")!.input);
  input.events = [{
    id: "e_observation_candidate",
    sessionId: input.session.id,
    createdAt: input.session.createdAt,
    elapsedSeconds: 90,
    kind: "transcript",
    data: { role: "user", text: "Are the indexes distinct? I check the complement before insertion. A hash map gives expected O(n) time and O(n) space. I would test duplicate and negative values, then run those cases." },
  }];
  input.runs = [{
    id: "r_observation_synthetic",
    sessionId: input.session.id,
    snapshotId: input.snapshots[0].id,
    version: input.snapshots[0].version,
    source: "hidden",
    status: "complete",
    createdAt: input.session.createdAt,
    results: [{ name: "synthetic-only", input: { nums: [2, 7], target: 9 }, expected: [0, 1], actual: [0, 1], status: "passed", stdout: "", stderr: "", durationMs: 1 }],
  }];
  return input;
}

function content(input = fixture()) {
  return reviewContentSchema.parse({
    summary: "合成取证测试，不是真实候选人评价。",
    dimensions: REVIEW_AREAS.map((area) => ({
      area,
      rating: "meets",
      feedback: "仅用于验证业务稿保存和证据绑定。",
      evidenceIds: area === "implementation"
        ? [input.snapshots[0].id, input.runs[0]?.id].filter(Boolean)
        : ["e_observation_candidate"],
    })),
    improvements: [],
    englishExamples: [],
    weakTopics: [],
    independence: "合成固定数据，无真人完成结论。",
    limitations: [],
  });
}

function reply(text: string, status = "completed") {
  network.mockResolvedValueOnce(Response.json({
    status,
    output: [
      // Even a non-message item with an output_text-looking part must not be retained.
      { type: "reasoning", content: [{ type: "output_text", text: "EXCLUDED_NON_BUSINESS_PAYLOAD" }] },
      { type: "message", content: [
        { type: "output_text", text: text.slice(0, 13) },
        { type: "output_text", text: text.slice(13) },
      ] },
    ],
    usage: { total_tokens: 1 },
  }));
}

function scenario(input: ReviewAssessmentInput): ReviewScenario {
  return {
    id: "synthetic-observation",
    description: "Offline mocked observation fixture; no real model or Java execution.",
    split: "development",
    input,
    expectedUnobserved: [],
    expectedObserved: [],
    allowEnglishExamples: true,
    humanRubric: ["UNREVIEWED: this fixture checks preservation, not interview quality."],
  };
}

async function rejected(input: ReviewAssessmentInput) {
  try {
    await requestReviewAssessment(input);
    throw new Error("Expected an assessment failure");
  } catch (error) {
    expect(error).toBeInstanceOf(ReviewAssessmentError);
    return error as ReviewAssessmentError;
  }
}

describe("immutable review business-output observations", () => {
  it("retains exact text and independent frozen JSON with an empty diff when nothing changes", async () => {
    const original = content();
    const text = `\n${JSON.stringify(original, null, 2)}\n`;
    reply(text);
    const result = await requestReviewAssessment(fixture());
    expect(result.observation.outputText).toBe(text);
    expect(result.observation.outputTextParts?.join("")).toBe(text);
    expect(result.observation.parsed).toEqual(original);
    expect(result.observation.final).toEqual(original);
    expect(result.observation.changes).toEqual([]);
    expect(result.observation.parsed).not.toBe(result.content);
    expect(result.observation.parsed).not.toBe(result.observation.final);
    expect(Object.isFrozen((result.observation.parsed as typeof original).dimensions[0])).toBe(true);
    result.content.dimensions[0].feedback = "later caller mutation";
    expect(result.observation.parsed).toEqual(original);
    expect(result.observation.final).toEqual(original);
    expect(JSON.stringify(result.observation)).not.toContain("EXCLUDED_NON_BUSINESS_PAYLOAD");
  });

  it("keeps the model's unsupported ratings and every guard change instead of overwriting the original", async () => {
    const input = fixture();
    input.events = [];
    const original = content(input);
    for (const dimension of original.dimensions) {
      dimension.rating = "strong";
      // Implementation is the positive control: it cites both current code and its run.
      dimension.evidenceIds = dimension.area === "implementation"
        ? [input.snapshots[0].id, input.runs[0].id] : [input.snapshots[0].id];
    }
    reply(JSON.stringify(original));
    const result = await requestReviewAssessment(input);
    expect(result.observation.parsed).toEqual(original);
    expect(result.content.dimensions[0].rating).toBe("unobserved");
    expect(result.evidenceCorrections).toHaveLength(5);
    expect(result.observation.changes.map((change) => change.path)).toEqual(expect.arrayContaining([
      "/dimensions/0/rating", "/dimensions/0/feedback", "/dimensions/0/evidenceIds",
    ]));
    expect(result.observation.changes.every((change) => change.reason && change.beforeExists && change.afterExists)).toBe(true);
  });

  it("records feedback, references, topic filtering and coverage additions even when ratings do not change", async () => {
    const input = fixture();
    input.events = [{
      id: "e_gap", sessionId: input.session.id, kind: "missing_evidence", elapsedSeconds: 1,
      createdAt: input.session.createdAt, data: { reason: "synthetic transcription gap" },
    }];
    input.runs = [];
    const original = content(input);
    for (const dimension of original.dimensions) {
      dimension.rating = "unobserved";
      dimension.feedback = "An unsupported claim despite an unobserved rating";
      dimension.evidenceIds = [input.snapshots[0].id];
    }
    original.weakTopics = ["unsupported-tag", AREA_LABELS.communication, input.problem.topics[0]];
    original.limitations = ["original limitation"];
    reply(JSON.stringify(original));
    const result = await evaluateReviewScenario(scenario(input));
    expect(result.status).toBe("checks_failed");
    expect(result.evidenceCorrections).toEqual([]);
    expect(result.reviewObservation.parsed).toEqual(original);
    expect(result.reviewObservation.changes.map((change) => change.path)).toEqual(expect.arrayContaining([
      "/dimensions/0/feedback", "/dimensions/0/evidenceIds", "/weakTopics", "/limitations",
    ]));
    expect(result.reviewObservation.changes.some((change) => change.path.endsWith("/rating"))).toBe(false);
    const coverage = result.reviewObservation.changes.filter((change) => change.path === "/limitations");
    expect(coverage).toHaveLength(2);
    expect(coverage[1].before).toEqual(coverage[0].after);
    expect(result.failures.join(" ")).toContain("not the original model answer");
  });

  it.each([
    ["json_parse", "{broken", undefined],
    ["schema_validation", JSON.stringify({ summary: 123 }), { summary: 123 }],
  ] as const)("preserves the acquired business text on %s failure without inventing a final report", async (stage, text, parsed) => {
    reply(text);
    const result = await evaluateReviewScenario(scenario(fixture()));
    expect(result.status).toBe("assessment_error");
    expect(result.failureStage).toBe(stage);
    expect(result.reviewObservation.outputText).toBe(text);
    expect(result.reviewObservation.parsed).toEqual(parsed);
    expect(result.reviewObservation).not.toHaveProperty("final");
    expect(result).not.toHaveProperty("output");
  });

  it("preserves a rejected unknown evidence reference and its validation stage", async () => {
    const original = content();
    original.dimensions[0].evidenceIds = ["not-provided"];
    reply(JSON.stringify(original));
    const error = await rejected(fixture());
    expect(error.observation.failure?.stage).toBe("evidence_validation");
    expect(error.observation.parsed).toEqual(original);
    expect(error.observation).not.toHaveProperty("final");
    expect(error.observation.changes).toEqual([]);
  });

  it("retains the original and preceding guard changes if a later quote validation rejects the report", async () => {
    const input = fixture();
    input.events = [];
    const original = content(input);
    original.dimensions.forEach((dimension) => { dimension.evidenceIds = [input.snapshots[0].id]; });
    original.englishExamples = [{ original: "invented", improved: "invented too", explanation: "fixture", evidenceId: "missing-transcript" }];
    reply(JSON.stringify(original));
    const error = await rejected(input);
    expect(error.observation.failure?.stage).toBe("evidence_validation");
    expect(error.observation.parsed).toEqual(original);
    expect(error.observation.changes.length).toBeGreaterThan(0);
    expect(error.observation).not.toHaveProperty("final");
  });

  it("distinguishes postprocessing errors and keeps the acquired original", async () => {
    const input = fixture();
    const original = content(input);
    const topics = input.problem.topics;
    let reads = 0;
    Object.defineProperty(input.problem, "topics", { get: () => {
      if (++reads > 1) throw new Error("simulated postprocessing failure");
      return topics;
    } });
    reply(JSON.stringify(original));
    const result = await evaluateReviewScenario(scenario(input));
    expect(result.status).toBe("assessment_error");
    expect(result.failureStage).toBe("postprocessing");
    expect(result.reviewObservation.parsed).toEqual(original);
    expect(result.reviewObservation).not.toHaveProperty("final");
  });

  it("keeps partial business text on incomplete provider responses without claiming successful parsing", async () => {
    reply("{partial", "incomplete");
    const result = await evaluateReviewScenario(scenario(fixture()));
    expect(result.status).toBe("provider_error");
    expect(result.failureStage).toBe("response_status");
    expect(result.reviewObservation.outputText).toBe("{partial");
    expect(result.reviewObservation).not.toHaveProperty("parsed");
    expect(result.reviewObservation).not.toHaveProperty("final");
  });

  it("separates request failures and safe provider codes without copying provider messages", async () => {
    network.mockRejectedValueOnce(new Error("EXCLUDED_PROVIDER_ERROR_DETAIL"));
    const disconnected = await evaluateReviewScenario(scenario(fixture()));
    expect(disconnected.failureStage).toBe("request");
    expect(disconnected.reviewObservation).not.toHaveProperty("outputText");
    expect(JSON.stringify(disconnected)).not.toContain("EXCLUDED_PROVIDER_ERROR_DETAIL");
    network.mockResolvedValueOnce(Response.json({ error: { code: "insufficient_quota", message: "EXCLUDED_PROVIDER_ERROR_DETAIL" } }, { status: 429 }));
    const quota = await evaluateReviewScenario(scenario(fixture()));
    expect(quota.status).toBe("provider_error");
    expect(quota.reviewObservation.failure?.code).toBe("insufficient_quota");
    expect(JSON.stringify(quota)).not.toContain("EXCLUDED_PROVIDER_ERROR_DETAIL");
  });

  it("compares every report field, including fields that current guards leave unchanged", () => {
    const original = content();
    const changed = structuredClone(original);
    changed.summary = "changed";
    changed.dimensions[0].rating = "developing";
    changed.dimensions[0].feedback = "changed";
    changed.dimensions[0].evidenceIds = [];
    changed.improvements = [{ title: "changed", action: "changed", evidenceIds: [] }];
    changed.englishExamples = [{ original: "changed", improved: "changed", explanation: "changed", evidenceId: "e" }];
    changed.weakTopics = ["changed"];
    changed.independence = "changed";
    changed.limitations = ["changed"];
    expect(reviewFieldChanges(original, changed, "postprocessing", "synthetic change").map((change) => change.path)).toEqual([
      "/summary", "/dimensions/0/rating", "/dimensions/0/feedback", "/dimensions/0/evidenceIds", "/improvements", "/englishExamples", "/weakTopics", "/independence", "/limitations",
    ]);
    expect(reviewFieldChanges(original, structuredClone(original), "postprocessing", "unchanged")).toEqual([]);
  });
});

describe("review observation artifacts", () => {
  function folder() {
    const result = mkdtempSync(join(tmpdir(), "interview-observation-"));
    temporaryFolders.push(result);
    return result;
  }

  it("stores originals, finals, changes and failure stages together in a labeled offline bundle", async () => {
    const input = fixture();
    reply(JSON.stringify(content(input)));
    const unchanged = await evaluateReviewScenario(scenario(input));
    const modified = content(input);
    modified.weakTopics = ["unsupported-tag"];
    reply(JSON.stringify(modified));
    const corrected = await evaluateReviewScenario(scenario(input));
    reply("{broken");
    const invalid = await evaluateReviewScenario(scenario(input));
    const report = {
      mode: "mocked-offline",
      humanReview: "UNREVIEWED",
      limitations: ["All transport and usage are synthetic. No model, Java, or voice acceptance was run."],
      results: [unchanged, corrected, invalid].map((result, index) => ({
        id: ["unchanged", "corrected", "json-parse-failure"][index],
        ...result, modelCalled: false, transport: "mock",
      })),
    };
    const requested = process.env.INTERVIEW_EVAL_SAMPLE_DIR;
    const destination = requested ? resolve(requested) : folder();
    if (requested) {
      expect(destination.startsWith(`${resolve("data/evaluations")}${sep}`)).toBe(true);
      mkdirSync(destination, { recursive: true, mode: 0o700 });
    }
    saveEvaluationReport(destination, report);
    const stored = JSON.parse(readFileSync(join(destination, "report.json"), "utf8"));
    expect(stored).toEqual(report);
    expect(stored.results[0].reviewObservation.changes).toEqual([]);
    expect(stored.results[1].reviewObservation.changes[0].path).toBe("/weakTopics");
    expect(stored.results[2].reviewObservation.failure.stage).toBe("json_parse");
    expect(stored.results[2].reviewObservation).not.toHaveProperty("final");
    expect(JSON.stringify(stored)).not.toContain("EXCLUDED_NON_BUSINESS_PAYLOAD");
  });

  it("preserves the last successful file and a colocated recovery artifact on replacement failure", () => {
    const destination = folder();
    const previous = { completed: "previous case" };
    saveEvaluationReport(destination, previous);
    const report = { reviewObservation: { outputText: "original business text", parsed: { summary: "original" }, changes: [] } };
    let error: unknown;
    try {
      saveEvaluationReport(destination, report, { writeFileSync, rmSync, renameSync: vi.fn(() => { throw new Error("simulated rename failure"); }) });
    } catch (caught) { error = caught; }
    expect(error).toBeInstanceOf(EvaluationArtifactWriteError);
    expect((error as EvaluationArtifactWriteError).stage).toBe("artifact_write");
    expect((error as EvaluationArtifactWriteError).report).toEqual(report);
    expect(JSON.parse(readFileSync(join(destination, "report.json"), "utf8"))).toEqual(previous);
    const recovery = JSON.parse(readFileSync(join(destination, "report-write-failure.json"), "utf8"));
    expect(recovery.failure.stage).toBe("artifact_write");
    expect(recovery.report).toEqual(report);
  });

  it("does not claim persistence when the whole destination is unwritable", () => {
    const report = { reviewObservation: { outputText: "original business text", changes: [] } };
    let error: unknown;
    try {
      saveEvaluationReport(folder(), report, { renameSync, rmSync, writeFileSync: vi.fn(() => { throw new Error("simulated full filesystem"); }) });
    } catch (caught) { error = caught; }
    expect(error).toBeInstanceOf(EvaluationArtifactWriteError);
    expect((error as EvaluationArtifactWriteError).recoveryPath).toBeUndefined();
    expect((error as EvaluationArtifactWriteError).report).toEqual(report);
    expect((error as Error).message).toContain("尚未成功持久化");
  });
});
