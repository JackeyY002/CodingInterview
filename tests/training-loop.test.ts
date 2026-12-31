import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/lib/config", () => ({ openaiApiKey: () => undefined }));
vi.mock("../src/lib/runner", () => ({ runnerHealth: vi.fn(), runJava: vi.fn() }));

import { DELETE, GET, POST } from "../src/app/api/[...path]/route";
import { appendEvent, closeDatabases, createSession, getEvents, getReview, getRuns, getSession, getSnapshots, latestSnapshot, saveSnapshot, setStatus, storeReview, storeRun } from "../src/lib/db";
import { buildReviewRequest } from "../src/lib/review";
import { interviewerInstructions } from "../src/lib/interviewer";
import { getProblem } from "../src/lib/problems";
import { REVIEW_AREAS, type InterviewSession, type Review, type TrainingComparison } from "../src/lib/types";

let directory: string;
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), "training-loop-"));
  vi.stubEnv("INTERVIEW_DB_PATH", join(directory, "isolated.sqlite"));
  vi.stubGlobal("fetch", vi.fn(() => { throw new Error("Unexpected offline network request"); }));
});
afterEach(() => {
  closeDatabases();
  rmSync(directory, { recursive: true, force: true });
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function request(path: string, method = "GET", data?: unknown, origin = "http://127.0.0.1:3000") {
  const input = new Request(`http://127.0.0.1:3000/api/${path}`, {
    method,
    headers: { host: "127.0.0.1:3000", ...(data === undefined ? {} : { "content-type": "application/json", origin }) },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  return (method === "GET" ? GET : method === "DELETE" ? DELETE : POST)(input, { params: Promise.resolve({ path: path.split("/") }) });
}

function baseline() {
  const problem = getProblem("lc-1");
  const session = createSession(problem.id, "// SOURCE_CODE_FIXTURE_ONLY\n" + problem.starterCode);
  const snapshot = latestSnapshot(session.id);
  const event = appendEvent(session.id, "transcript", { role: "user", text: "SOURCE_TRANSCRIPT_FIXTURE_ONLY: I will check that the two indices differ." }, undefined, 35);
  const run = storeRun({
    id: `${session.id}_r_source`, sessionId: session.id, snapshotId: snapshot.id, version: snapshot.version,
    source: "samples", createdAt: session.createdAt, status: "complete",
    results: [{ name: "synthetic-only", input: { nums: [2, 7], target: 9 }, expected: [0, 1], actual: [0, 0], status: "failed", stdout: "", stderr: "", durationMs: 1 }],
  });
  setStatus(session.id, "ended");
  const review: Review = {
    sessionId: session.id, createdAt: "2026-12-31T06:00:00.000Z", status: "complete", model: "synthetic-fixture-not-a-model", handbookVersion: "fixture-handbook-v1",
    summary: "SYNTHETIC TEST DATA; not a real interview assessment.",
    dimensions: REVIEW_AREAS.map((area) => ({ area, rating: "unobserved", feedback: "合成测试资料。", evidenceIds: [] })),
    improvements: [{ title: "SOURCE_GOAL_TITLE_FIXTURE", action: "SOURCE_GOAL_ACTION_FIXTURE: explain distinct indices before implementation.", evidenceIds: [event.id, snapshot.id, run.id] }],
    englishExamples: [], weakTopics: [], independence: "synthetic fixture", limitations: ["No real model or Java execution."],
  };
  storeReview(review);
  return { session, snapshot, event, run, review, problem };
}

function selection(source: ReturnType<typeof baseline>, requestId = "create_target_one") {
  return { problemId: source.problem.id, requestId, trainingGoal: { kind: "suggestion", sourceSessionId: source.session.id, reviewCreatedAt: source.review.createdAt, improvementIndex: 0 } };
}
async function createTarget(source: ReturnType<typeof baseline>, requestId?: string) {
  const response = await request("sessions", "POST", selection(source, requestId));
  expect(response.status).toBe(201);
  return await response.json() as InterviewSession;
}

describe("persistent feedback-to-practice loop", () => {
  it("freezes source feedback, review time, handbook and evidence IDs in a new same-problem session", async () => {
    const source = baseline();
    const target = await createTarget(source);
    expect(target.id).not.toBe(source.session.id);
    expect(target.trainingGoal).toMatchObject({
      origin: "review_suggestion", title: source.review.improvements[0].title, action: source.review.improvements[0].action,
      sourceSessionId: source.session.id, sourceProblemId: source.problem.id,
      sourceReviewCreatedAt: source.review.createdAt, sourceHandbookVersion: source.review.handbookVersion,
      sourceEvidenceIds: source.review.improvements[0].evidenceIds,
    });
    expect(target.trainingGoal).not.toHaveProperty("area");
    expect(target.trainingGoal).not.toHaveProperty("mastered");
    expect(latestSnapshot(target.id).code).toBe(source.problem.starterCode);
    expect(getEvents(target.id)).toEqual([]);
    expect(getRuns(target.id)).toEqual([]);
    closeDatabases();
    expect(getSession(target.id).trainingGoal).toEqual(target.trainingGoal);
    const detail = await (await request(`sessions/${target.id}`)).json();
    expect(detail.session.trainingGoal).toEqual(target.trainingGoal);
    const history = await (await request("sessions")).json() as InterviewSession[];
    expect(history.find((session) => session.id === target.id)?.trainingGoal).toEqual(target.trainingGoal);
  });

  it("deduplicates a repeated POST, including a retry after the source report changes", async () => {
    const source = baseline();
    const body = selection(source);
    const target = await createTarget(source);
    storeReview({ ...source.review, createdAt: "2026-12-31T06:01:00.000Z", improvements: [{ title: "new suggestion", action: "different action", evidenceIds: [] }] });
    closeDatabases();
    const retry = await request("sessions", "POST", body);
    expect(retry.status).toBe(200);
    expect((await retry.json()).id).toBe(target.id);
    expect((await (await request("sessions")).json()).length).toBe(2);
    expect(getSession(target.id).trainingGoal?.title).toBe(source.review.improvements[0].title);
  });

  it("rejects a reused request ID with changed content and stale suggestion indices", async () => {
    const source = baseline();
    const body = selection(source);
    await createTarget(source);
    const conflict = await request("sessions", "POST", { ...body, trainingGoal: { ...body.trainingGoal, improvementIndex: 1 } });
    expect(conflict.status).toBe(409);
    expect((await conflict.json()).code).toBe("request_conflict");
    storeReview({ ...source.review, createdAt: "2026-12-31T06:02:00.000Z", improvements: [{ title: "new", action: "new", evidenceIds: [] }] });
    const stale = await request("sessions", "POST", { ...body, requestId: "new_request_stale_review" });
    expect(stale.status).toBe(409);
    expect((await stale.json()).code).toBe("review_changed");
  });

  it("does not attach the current goal to ordinary practice", async () => {
    const source = baseline();
    await createTarget(source);
    const ordinary = await request("sessions", "POST", { problemId: source.problem.id });
    expect(ordinary.status).toBe(201);
    expect(await ordinary.json()).not.toHaveProperty("trainingGoal");
  });

  it("requires a stable request ID, the same problem, and an ended source session", async () => {
    const source = baseline();
    const body = selection(source);
    expect((await request("sessions", "POST", { ...body, requestId: undefined })).status).toBe(400);
    expect((await request("sessions", "POST", { ...body, problemId: "lc-242" })).status).toBe(400);
    const active = createSession(source.problem.id, source.problem.starterCode);
    expect((await request("sessions", "POST", { ...body, requestId: "active_source", trainingGoal: { ...body.trainingGoal, sourceSessionId: active.id } })).status).toBe(403);
  });

  it("does not accept client-supplied replacement feedback or nonexistent source evidence", async () => {
    const source = baseline();
    const body = selection(source);
    expect((await request("sessions", "POST", { ...body, trainingGoal: { ...body.trainingGoal, action: "client-forged claim" } })).status).toBe(400);
    storeReview({ ...source.review, improvements: [{ ...source.review.improvements[0], evidenceIds: ["invented_evidence"] }] });
    const response = await request("sessions", "POST", body);
    expect(response.status).toBe(409);
    expect((await response.json()).code).toBe("source_evidence_missing");
  });

  it("continues the frozen goal without requiring a new report or moving its baseline", async () => {
    const source = baseline();
    const target = await createTarget(source);
    setStatus(target.id, "ended");
    expect(getReview(target.id)).toBeNull();
    const next = await request("sessions", "POST", { problemId: source.problem.id, requestId: "continue_target", trainingGoal: { kind: "continue", sessionId: target.id } });
    expect(next.status).toBe(201);
    expect((await next.json()).trainingGoal).toEqual(target.trainingGoal);
  });

  it("supports a clearly user-defined goal even when no AI report exists", async () => {
    const problem = getProblem("lc-1");
    const source = createSession(problem.id, problem.starterCode);
    setStatus(source.id, "ended");
    const response = await request("sessions", "POST", { problemId: problem.id, requestId: "manual_goal", trainingGoal: { kind: "manual", sourceSessionId: source.id, title: "Explain before coding", action: "Name one boundary case before implementing." } });
    expect(response.status).toBe(201);
    const target = await response.json() as InterviewSession;
    expect(target.trainingGoal).toMatchObject({ origin: "user_defined", sourceReviewCreatedAt: null, sourceHandbookVersion: null, sourceEvidenceIds: [] });
    expect(target.trainingGoal).not.toHaveProperty("rating");
  });

  it("persists self-assessment as user text without changing the report or declaring mastery", async () => {
    const source = baseline();
    const target = await createTarget(source);
    expect((await request(`sessions/${target.id}/self-assessment`, "POST", { text: "Too early" })).status).toBe(403);
    setStatus(target.id, "ended");
    const response = await request(`sessions/${target.id}/self-assessment`, "POST", { text: "  USER_SELF_ASSESSMENT_ONLY: I need another independent attempt.  " });
    expect(response.status).toBe(200);
    closeDatabases();
    const restored = getSession(target.id);
    expect(restored.selfAssessment).toMatchObject({ text: "USER_SELF_ASSESSMENT_ONLY: I need another independent attempt.", source: "user" });
    expect(restored.trainingGoal).toEqual(target.trainingGoal);
    expect(getReview(target.id)).toBeNull();
    expect(restored).not.toHaveProperty("mastered");
    expect((await request(`sessions/${target.id}/self-assessment`, "POST", { text: "", rating: "strong" })).status).toBe(400);
  });

  it("returns distinct source/current transcripts, snapshots and bound runs for comparison", async () => {
    const source = baseline();
    const target = await createTarget(source);
    expect((await request(`sessions/${target.id}/training`)).status).toBe(403);
    const currentEvent = appendEvent(target.id, "transcript", { role: "user", text: "CURRENT_TRANSCRIPT_FIXTURE_ONLY" }, undefined, 80);
    const currentSnapshot = saveSnapshot(target.id, "// CURRENT_CODE_FIXTURE_ONLY", 1);
    const currentRun = storeRun({ ...source.run, id: `${target.id}_r_current`, sessionId: target.id, snapshotId: currentSnapshot.id, version: currentSnapshot.version });
    setStatus(target.id, "ended");
    const comparison = await (await request(`sessions/${target.id}/training`)).json() as TrainingComparison;
    expect(comparison.baselineStatus).toBe("available");
    expect(comparison.baseline?.session.id).toBe(source.session.id);
    expect(comparison.baseline?.events.some((event) => event.id === source.event.id && event.elapsedSeconds === 35)).toBe(true);
    expect(comparison.current.session.id).toBe(target.id);
    expect(comparison.current.events).toContainEqual(currentEvent);
    expect(comparison.current.snapshots).toContainEqual(currentSnapshot);
    expect(comparison.current.runs).toContainEqual(currentRun);
    expect(comparison.current.runs.some((run) => run.snapshotId === source.snapshot.id)).toBe(false);
    expect(comparison).not.toHaveProperty("mastered");
  });

  it("cleans copied source feedback after deletion while keeping new-session evidence and self-assessment", async () => {
    const source = baseline();
    const target = await createTarget(source);
    const currentEvent = appendEvent(target.id, "transcript", { role: "user", text: "CURRENT_DATA_REMAINS" });
    const currentSnapshot = saveSnapshot(target.id, "CURRENT_CODE_REMAINS", 1);
    setStatus(target.id, "ended");
    await request(`sessions/${target.id}/self-assessment`, "POST", { text: "CURRENT_SELF_ASSESSMENT_REMAINS" });
    expect((await request(`sessions/${source.session.id}`, "DELETE")).status).toBe(200);
    closeDatabases();
    const restored = getSession(target.id);
    expect(restored.trainingGoal).toMatchObject({ sourceSessionId: null, sourceProblemId: null, sourceReviewCreatedAt: null, sourceHandbookVersion: null, sourceEvidenceIds: [] });
    expect(restored.trainingGoal?.sourceDeletedAt).toBeTruthy();
    expect(JSON.stringify(restored)).not.toContain(source.review.improvements[0].title);
    expect(JSON.stringify(restored)).not.toContain(source.review.improvements[0].action);
    expect(getEvents(target.id)).toContainEqual(currentEvent);
    expect(latestSnapshot(target.id)).toEqual(currentSnapshot);
    expect(restored.selfAssessment?.text).toBe("CURRENT_SELF_ASSESSMENT_REMAINS");
    const comparison = await (await request(`sessions/${target.id}/training`)).json() as TrainingComparison;
    expect(comparison.baseline).toBeNull();
    expect(comparison.baselineStatus).toBe("deleted");
    expect(JSON.stringify(comparison)).not.toContain("SOURCE_TRANSCRIPT_FIXTURE_ONLY");
    expect(JSON.stringify(comparison)).not.toContain("SOURCE_CODE_FIXTURE_ONLY");
    expect(getReview(source.session.id)).toBeNull();
    expect(getRuns(source.session.id)).toEqual([]);
  });

  it("keeps goals, creation metadata and self-assessments out of both model-facing instructions and review evidence", async () => {
    const source = baseline();
    const target = await createTarget(source);
    setStatus(target.id, "ended");
    await request(`sessions/${target.id}/self-assessment`, "POST", { text: "USER_PRIVATE_SELF_ASSESSMENT_SENTINEL" });
    const session = getSession(target.id);
    const prepared = buildReviewRequest({ session, problem: source.problem, events: getEvents(target.id), snapshots: getSnapshots(target.id), runs: getRuns(target.id) });
    const payload = JSON.parse(prepared.body.input);
    expect(payload.session).not.toHaveProperty("trainingGoal");
    expect(payload.session).not.toHaveProperty("selfAssessment");
    expect(payload.session).not.toHaveProperty("creationRequest");
    expect(prepared.body.input).not.toContain(source.review.improvements[0].action);
    expect(prepared.body.input).not.toContain("USER_PRIVATE_SELF_ASSESSMENT_SENTINEL");
    expect(prepared.body.input).not.toContain(source.event.id);
    const prompt = interviewerInstructions(session, source.problem);
    expect(prompt).not.toContain(source.review.improvements[0].action);
    expect(prompt).not.toContain("USER_PRIVATE_SELF_ASSESSMENT_SENTINEL");
  });

  it("preserves active-session answer restrictions and same-origin mutation checks", async () => {
    const source = baseline();
    const target = await createTarget(source);
    expect((await request(`sessions/${target.id}/review`)).status).toBe(403);
    expect((await request(`sessions/${target.id}/training`)).status).toBe(403);
    const active = await (await request(`sessions/${target.id}`)).json();
    expect(active.problem).not.toHaveProperty("referenceCode");
    expect(active.problem).not.toHaveProperty("handbook");
    expect((await request("sessions", "POST", selection(source, "cross_site"), "https://other.example")).status).toBe(403);
  });
});
