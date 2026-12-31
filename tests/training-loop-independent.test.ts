import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Independent contract checks: fixtures are not model or Java execution evidence.
vi.mock("../src/lib/config", () => ({ openaiApiKey: () => undefined }));
vi.mock("../src/lib/runner", () => ({ runnerHealth: vi.fn(), runJava: vi.fn() }));

import { DELETE, GET, POST } from "../src/app/api/[...path]/route";
import { appendEvent, closeDatabases, createSession, getEvents, getReview, getRuns, getSession, getSnapshots, latestSnapshot, saveSnapshot, setStatus, storeReview, storeRun } from "../src/lib/db";
import { getProblem } from "../src/lib/problems";
import { buildReviewRequest, generateReview } from "../src/lib/review";
import { runJava } from "../src/lib/runner";
import { REVIEW_AREAS, type CaseResult, type InterviewSession, type Review, type RunResult, type TrainingComparison } from "../src/lib/types";

let directory: string;
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), "training-independent-"));
  vi.stubEnv("INTERVIEW_DB_PATH", join(directory, "isolated.sqlite"));
  vi.stubGlobal("fetch", vi.fn(() => { throw new Error("Independent checks cannot call a network service"); }));
  vi.mocked(runJava).mockReset();
});
afterEach(() => {
  closeDatabases();
  rmSync(directory, { recursive: true, force: true });
  expect(vi.mocked(fetch)).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

async function route(path: string, method = "GET", data?: unknown) {
  const request = new Request(`http://127.0.0.1:3000/api/${path}`, {
    method,
    headers: { host: "127.0.0.1:3000", origin: "http://127.0.0.1:3000", "content-type": "application/json" },
    ...(data === undefined ? {} : { body: JSON.stringify(data) }),
  });
  return (method === "GET" ? GET : method === "DELETE" ? DELETE : POST)(request, { params: Promise.resolve({ path: path.split("/") }) });
}

const syntheticResult: CaseResult = {
  name: "SYNTHETIC assertion fixture, not a Java execution",
  input: { nums: [3, 3], target: 6 }, expected: [0, 1], actual: [0, 1],
  status: "passed", stdout: "", stderr: "", durationMs: 1,
};

function sourceFixture() {
  const problem = getProblem("lc-1");
  const session = createSession(problem.id, "// INDEPENDENT_SOURCE_CODE_ONLY");
  const snapshot = latestSnapshot(session.id);
  const event = appendEvent(session.id, "transcript", { role: "user", text: "INDEPENDENT_SOURCE_SPEECH_ONLY" }, undefined, 91);
  const run = storeRun({ id: `${session.id}_fixture`, sessionId: session.id, snapshotId: snapshot.id, version: 1, source: "hidden", status: "complete", createdAt: session.createdAt, results: [syntheticResult] });
  setStatus(session.id, "ended");
  const review: Review = {
    sessionId: session.id, createdAt: "2026-12-31T06:00:00.000Z", status: "complete", model: "synthetic-not-a-model", handbookVersion: "independent-fixture-v1",
    summary: "Synthetic fixture only.", dimensions: REVIEW_AREAS.map((area) => ({ area, rating: "unobserved", feedback: "Fixture only", evidenceIds: [] })),
    improvements: [{ title: "ORIGINAL_RECOMMENDATION", action: "ORIGINAL_ACTION", evidenceIds: [event.id, snapshot.id, run.id] }],
    englishExamples: [], weakTopics: [], independence: "Fixture only", limitations: ["No live model or Java execution"],
  };
  storeReview(review);
  return { problem, session, snapshot, event, run, review };
}

function suggestion(source: ReturnType<typeof sourceFixture>, requestId: string) {
  return { problemId: source.problem.id, requestId, trainingGoal: { kind: "suggestion", sourceSessionId: source.session.id, reviewCreatedAt: source.review.createdAt, improvementIndex: 0 } };
}

async function created(data: unknown) {
  const response = await route("sessions", "POST", data);
  expect(response.status).toBe(201);
  return await response.json() as InterviewSession;
}

describe("independent training-loop counterexamples", () => {
  it("deletes copied manual text across continued goals and does not restore it on an idempotent retry", async () => {
    const source = sourceFixture();
    const originalRequest = { problemId: source.problem.id, requestId: "manual_independent", trainingGoal: { kind: "manual", sourceSessionId: source.session.id, title: "MANUAL_SOURCE_TEXT_TO_DELETE", action: "MANUAL_ACTION_TO_DELETE" } };
    const first = await created(originalRequest);
    setStatus(first.id, "ended");
    const next = await created({ problemId: source.problem.id, requestId: "continue_independent", trainingGoal: { kind: "continue", sessionId: first.id } });
    const ownSnapshot = saveSnapshot(next.id, "// CURRENT_CODE_SURVIVES", 1);
    const ownEvent = appendEvent(next.id, "transcript", { role: "user", text: "CURRENT_SPEECH_SURVIVES" });
    setStatus(next.id, "ended");
    expect((await route(`sessions/${next.id}/self-assessment`, "POST", { text: "CURRENT_SELF_ASSESSMENT_SURVIVES" })).status).toBe(200);
    expect((await route(`sessions/${source.session.id}`, "DELETE")).status).toBe(200);
    closeDatabases();

    for (const id of [first.id, next.id]) {
      const restored = getSession(id);
      expect(restored.trainingGoal?.sourceDeletedAt).toBeTruthy();
      expect(restored.trainingGoal?.sourceSessionId).toBeNull();
      const comparison = await (await route(`sessions/${id}/training`)).json() as TrainingComparison;
      expect(comparison.baseline).toBeNull();
      expect(comparison.baselineStatus).toBe("deleted");
      for (const forbidden of ["MANUAL_SOURCE_TEXT_TO_DELETE", "MANUAL_ACTION_TO_DELETE", source.session.id, source.event.id, source.snapshot.id, source.run.id]) {
        expect(JSON.stringify(comparison)).not.toContain(forbidden);
      }
    }
    const retry = await route("sessions", "POST", originalRequest);
    expect(retry.status).toBe(200);
    expect((await retry.json()).trainingGoal).toEqual(getSession(first.id).trainingGoal);
    expect((await route("sessions", "POST", { problemId: source.problem.id, requestId: "continue_deleted", trainingGoal: { kind: "continue", sessionId: next.id } })).status).toBe(409);
    expect(latestSnapshot(next.id)).toEqual(ownSnapshot);
    expect(getEvents(next.id)).toContainEqual(ownEvent);
    expect(getSession(next.id).selfAssessment?.text).toBe("CURRENT_SELF_ASSESSMENT_SURVIVES");
  });

  it("keeps an existing comparison frozen while a new selection uses the regenerated recommendation", async () => {
    const source = sourceFixture();
    const first = await created(suggestion(source, "original_selection"));
    setStatus(first.id, "ended");
    const regenerated: Review = { ...source.review, createdAt: "2026-12-31T06:01:00.000Z", handbookVersion: "independent-fixture-v2", improvements: [{ title: "REGENERATED_RECOMMENDATION", action: "REGENERATED_ACTION", evidenceIds: [source.run.id] }] };
    storeReview(regenerated);
    closeDatabases();
    const comparison = await (await route(`sessions/${first.id}/training`)).json() as TrainingComparison;
    expect(comparison.goal).toEqual(first.trainingGoal);
    expect(comparison.goal.sourceReviewCreatedAt).toBe(source.review.createdAt);
    expect(comparison.goal.sourceEvidenceIds).toEqual([source.event.id, source.snapshot.id, source.run.id]);
    expect(JSON.stringify(comparison)).not.toContain("REGENERATED_RECOMMENDATION");
    const later = await created(suggestion({ ...source, review: regenerated }, "new_selection"));
    expect(later.trainingGoal?.action).toBe("REGENERATED_ACTION");
    expect(later.trainingGoal?.sourceEvidenceIds).toEqual([source.run.id]);
    expect(getSession(first.id).trainingGoal).toEqual(first.trainingGoal);
  });

  it("rejects evidence that exists only in a different session rather than accepting any valid-looking ID", async () => {
    const source = sourceFixture();
    const other = createSession(source.problem.id, source.problem.starterCode);
    const otherEvent = appendEvent(other.id, "transcript", { role: "user", text: "OTHER_SESSION_ONLY" });
    storeReview({ ...source.review, improvements: [{ ...source.review.improvements[0], evidenceIds: [otherEvent.id] }] });
    const response = await route("sessions", "POST", suggestion(source, "foreign_evidence"));
    expect(response.status).toBe(409);
    expect((await response.json()).code).toBe("source_evidence_missing");
    expect((await (await route("sessions")).json()).length).toBe(2);
  });

  it("rejects source snapshots in a target run and preserves a late v1 result after target v2 was saved", async () => {
    const source = sourceFixture();
    const target = await created(suggestion(source, "late_result_target"));
    const targetV1 = latestSnapshot(target.id);
    expect(targetV1.version).toBe(source.snapshot.version);
    expect((await route(`sessions/${target.id}/run`, "POST", { snapshotId: source.snapshot.id, source: "samples" })).status).toBe(404);
    expect(runJava).not.toHaveBeenCalled();

    let finish!: (results: CaseResult[]) => void;
    vi.mocked(runJava).mockImplementationOnce(() => new Promise<CaseResult[]>((resolve) => { finish = resolve; }));
    const pending = route(`sessions/${target.id}/run`, "POST", { snapshotId: targetV1.id, source: "samples" });
    await vi.waitFor(() => expect(runJava).toHaveBeenCalledTimes(1));
    const targetV2 = saveSnapshot(target.id, "// NEW_CURRENT_CODE_NOT_EXECUTED", 1);
    finish([syntheticResult]);
    const response = await pending;
    expect(response.status).toBe(200);
    const lateRun = await response.json() as RunResult;
    expect(lateRun).toMatchObject({ sessionId: target.id, snapshotId: targetV1.id, version: 1 });
    expect(lateRun.snapshotId).not.toBe(targetV2.id);
    setStatus(target.id, "ended");
    const comparison = await (await route(`sessions/${target.id}/training`)).json() as TrainingComparison;
    expect(comparison.baseline?.runs).toEqual([source.run]);
    expect(comparison.current.runs).toEqual([lateRun]);
    expect(comparison.current.snapshots.at(-1)).toEqual(targetV2);
    const partial = await generateReview(target.id, source.problem);
    expect(partial.dimensions.every((dimension) => dimension.rating === "unobserved")).toBe(true);
    expect(partial.dimensions.flatMap((dimension) => dimension.evidenceIds)).not.toContain(lateRun.id);
  });

  it("does not promote a goal or a mastery claim to evidence when the current attempt has no speech or runs", async () => {
    const source = sourceFixture();
    const target = await created(suggestion(source, "unobserved_target"));
    setStatus(target.id, "ended");
    expect((await route(`sessions/${target.id}/self-assessment`, "POST", { text: "I_HAVE_MASTERED_THIS_WITHOUT_EVIDENCE" })).status).toBe(200);
    const partial = await generateReview(target.id, source.problem);
    expect(partial.status).toBe("partial");
    expect(partial.dimensions.every((dimension) => dimension.rating === "unobserved" && dimension.evidenceIds.length === 0)).toBe(true);
    expect(partial.improvements).toEqual([]);
    expect(partial.weakTopics).toEqual([]);
    expect(JSON.stringify(partial)).not.toContain("I_HAVE_MASTERED_THIS_WITHOUT_EVIDENCE");
    expect(getSession(target.id).trainingGoal).toEqual(target.trainingGoal);
    const modelInput = buildReviewRequest({ session: getSession(target.id), problem: source.problem, events: getEvents(target.id), snapshots: getSnapshots(target.id), runs: getRuns(target.id) }).body.input;
    for (const foreign of [source.event.id, source.run.id, source.snapshot.id, "ORIGINAL_ACTION", "I_HAVE_MASTERED_THIS_WITHOUT_EVIDENCE"]) expect(modelInput).not.toContain(foreign);

    const ordinary = await created({ problemId: source.problem.id });
    setStatus(ordinary.id, "ended");
    expect(getSession(ordinary.id)).not.toHaveProperty("trainingGoal");
    expect(await (await route(`sessions/${ordinary.id}/training`)).json()).toBeNull();
    expect(getReview(ordinary.id)).toBeNull();
    expect(getEvents(ordinary.id).some((event) => event.kind === "transcript")).toBe(false);
    expect(getEvents(ordinary.id).every((event) => event.sessionId === ordinary.id)).toBe(true);
    expect(getRuns(ordinary.id)).toEqual([]);
  });
});
