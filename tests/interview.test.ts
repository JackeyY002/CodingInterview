import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  advanceStage,
  appendEvent,
  closeDatabases,
  createSession,
  deleteSession,
  getEvents,
  getSession,
  heartbeat,
  latestSnapshot,
  releaseHint,
  saveSnapshot,
  setStatus,
} from "../src/lib/db";
import {
  explicitlyRequestsHint,
  laterStage,
  shouldRespondToTurn,
  timedStage,
} from "../src/lib/interview";
import { problems, publicProblem } from "../src/lib/problems";

let folder: string;
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "roundtable-test-"));
  process.env.INTERVIEW_DB_PATH = join(folder, "test.sqlite");
});
afterEach(() => {
  closeDatabases();
  rmSync(folder, { recursive: true, force: true });
  delete process.env.INTERVIEW_DB_PATH;
  vi.useRealTimers();
});

describe("interview clock and persistence", () => {
  it("persists exact code versions and rejects stale writes without overwriting drafts", () => {
    const session = createSession(problems[0].id, "original");
    const first = latestSnapshot(session.id);
    const second = saveSnapshot(
      session.id,
      "candidate solution",
      first.version,
    );
    expect(second.version).toBe(2);
    expect(saveSnapshot(session.id, "candidate solution", 1).id).toBe(
      second.id,
    );
    expect(() => saveSnapshot(session.id, "stale tab", 1)).toThrow("另一页面");
    expect(latestSnapshot(session.id).code).toBe("candidate solution");
    setStatus(session.id, "ended");
    expect(() => saveSnapshot(session.id, "late update", 2)).toThrow("已结束");
  });
  it("pauses abandoned connections after a 15-second lease", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2030-01-01T00:00:00Z"));
    const session = createSession(problems[0].id, "code");
    setStatus(session.id, "active");
    vi.advanceTimersByTime(5000);
    expect(heartbeat(session.id).elapsedSeconds).toBe(5);
    vi.advanceTimersByTime(120000);
    expect(getSession(session.id)).toMatchObject({
      status: "paused",
      elapsedSeconds: 20,
      heartbeatAt: null,
    });
    vi.advanceTimersByTime(120000);
    expect(getSession(session.id).elapsedSeconds).toBe(20);
    setStatus(session.id, "active");
    vi.advanceTimersByTime(5000);
    expect(heartbeat(session.id).elapsedSeconds).toBe(25);
  });
  it("finishes exactly at 45 minutes of connected time and never regresses a stage", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2030-01-01T00:00:00Z"));
    const session = createSession(problems[0].id, "code");
    setStatus(session.id, "active");
    advanceStage(session.id);
    advanceStage(session.id);
    advanceStage(session.id);
    vi.advanceTimersByTime(5000);
    expect(heartbeat(session.id).stage).toBe("code");
    for (let second = 5; second < 2700; second += 5) {
      vi.advanceTimersByTime(5000);
      heartbeat(session.id);
    }
    expect(getSession(session.id)).toMatchObject({
      status: "ended",
      stage: "ended",
      elapsedSeconds: 2700,
    });
    expect(() => setStatus(session.id, "active")).toThrow("已结束");
    expect(setStatus(session.id, "ended").elapsedSeconds).toBe(2700);
  });
  it("does not let model stage progression end the session", () => {
    const session = createSession(problems[0].id, "code");
    for (let i = 0; i < 10; i++) advanceStage(session.id);
    expect(getSession(session.id).stage).toBe("followup");
    expect(getSession(session.id).status).not.toBe("ended");
  });
  it("deduplicates transcript retries and hint tool retries", () => {
    const session = createSession(problems[0].id, "code");
    const first = appendEvent(
      session.id,
      "transcript",
      { role: "user", text: "Can I have a hint?" },
      "e_retry",
      3,
    );
    expect(
      appendEvent(session.id, "transcript", { text: "changed" }, "e_retry", 9),
    ).toEqual(first);
    const hint = releaseHint(session.id, problems[0].hints, "same_tool_call");
    expect(
      releaseHint(session.id, problems[0].hints, "same_tool_call"),
    ).toEqual(hint);
    expect(getSession(session.id).hintLevel).toBe(1);
    releaseHint(session.id, problems[0].hints, "second");
    releaseHint(session.id, problems[0].hints, "third");
    expect(() => releaseHint(session.id, problems[0].hints, "fourth")).toThrow(
      "三级提示",
    );
    expect(getEvents(session.id).filter((e) => e.kind === "hint")).toHaveLength(
      3,
    );
    deleteSession(session.id);
    expect(() => getSession(session.id)).toThrow("不存在");
    expect(getEvents(session.id)).toEqual([]);
  });
});
describe("turn taking and original problem assets", () => {
  it.each([
    "Let me think for a moment.",
    "I'm thinking out loud.",
    "Give me a little time to check this.",
    "Hmm...",
  ])("waits rather than interrupting: %s", (text) =>
    expect(shouldRespondToTurn(text)).toBe(false),
  );
  it.each([
    "Can you repeat the constraints?",
    "I am ready to code.",
    "I would use a map. What do you think?",
    "The scan takes O(n) time.",
    "Okay.",
  ])("responds to an actual completed turn: %s", (text) =>
    expect(shouldRespondToTurn(text)).toBe(true),
  );
  it("only recognizes explicit assistance requests", () => {
    expect(explicitlyRequestsHint("I don't need a hint.")).toBe(false);
    expect(explicitlyRequestsHint("I am stuck. Could you help me?")).toBe(true);
    expect(explicitlyRequestsHint("Let's use a map.")).toBe(false);
    expect(timedStage(480)).toBe("approach");
    expect(laterStage("code", 10)).toBe("code");
  });
  it("has 20 complete original exercises and keeps private teaching material out of public payloads", () => {
    expect(problems).toHaveLength(20);
    expect(problems.filter((p) => p.difficulty === "easy")).toHaveLength(5);
    expect(new Set(problems.map((p) => p.id)).size).toBe(20);
    for (const problem of problems) {
      expect(problem.hiddenTests.length).toBeGreaterThanOrEqual(5);
      expect(problem.examples).toHaveLength(2);
      expect(problem.hints).toHaveLength(3);
      for (const test of [...problem.examples, ...problem.hiddenTests])
        expect(Object.hasOwn(test, "expected")).toBe(true);
      const safe = publicProblem(problem);
      for (const key of [
        "topics",
        "hints",
        "hiddenTests",
        "referenceCode",
        "invocation",
        "rubric",
        "complexity",
      ])
        expect(safe).not.toHaveProperty(key);
    }
  });
});
