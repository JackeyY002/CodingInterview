import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  closeDatabases,
  getEvents,
  latestSnapshot,
  createSession,
} from "../src/lib/db";
import { getProblem } from "../src/lib/problems";
import type {
  SessionDetail,
  InterviewSession,
  TestCase,
} from "../src/lib/types";
vi.mock("../src/lib/config", () => ({
  openaiApiKey: () => process.env.OPENAI_API_KEY,
}));
vi.mock("../src/lib/runner", () => ({
  runnerHealth: vi.fn(async () => ({
    ready: true,
    version: "test",
    message: "test",
  })),
  runJava: vi.fn(async (_problem: unknown, _code: string, cases: TestCase[]) =>
    cases.map((test) => ({
      ...test,
      status: "passed",
      actual: test.expected,
      stdout: "",
      stderr: "",
      durationMs: 1,
    })),
  ),
}));
import { GET, POST, DELETE } from "../src/app/api/[...path]/route";
import { runJava } from "../src/lib/runner";
let folder: string;
let priorKey: string | undefined;
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "roundtable-api-"));
  process.env.INTERVIEW_DB_PATH = join(folder, "test.sqlite");
  priorKey = process.env.OPENAI_API_KEY;
  delete process.env.OPENAI_API_KEY;
});
afterEach(() => {
  closeDatabases();
  rmSync(folder, { recursive: true, force: true });
  delete process.env.INTERVIEW_DB_PATH;
  if (priorKey) process.env.OPENAI_API_KEY = priorKey;
  else delete process.env.OPENAI_API_KEY;
  vi.restoreAllMocks();
});
async function request(
  path: string,
  method = "GET",
  body?: unknown,
  headers: Record<string, string> = {},
) {
  const req = new Request(`http://127.0.0.1:3000/api/${path}`, {
    method,
    headers: {
      host: "127.0.0.1:3000",
      ...(body !== undefined
        ? {
            "content-type": "application/json",
            origin: "http://127.0.0.1:3000",
          }
        : {}),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return (method === "GET" ? GET : method === "DELETE" ? DELETE : POST)(req, {
    params: Promise.resolve({ path: path.split("/") }),
  });
}
async function create() {
  return (await (
    await request("sessions", "POST", { problemId: "lc-1" })
  ).json()) as InterviewSession;
}

describe("local application API", () => {
  it("offers LeetCode tasks while keeping archived sessions on their saved contract", async () => {
    const catalog = await (await request("problems")).json();
    expect(catalog).toHaveLength(20);
    expect(catalog.every((p: { id: string }) => p.id.startsWith("lc-"))).toBe(
      true,
    );
    expect(catalog[0].source.number).toBe(1);
    expect(catalog[0]).not.toHaveProperty("hints");
    const original = getProblem("cargo-match");
    const archived = createSession(original.id, original.starterCode);
    const detail = await (await request(`sessions/${archived.id}`)).json();
    expect(detail.problem).toMatchObject({
      id: original.id,
      retired: true,
      replacementId: "lc-1",
    });
    expect(detail.snapshot.code).toBe(original.starterCode);
    expect(
      (await request("sessions", "POST", { problemId: original.id })).status,
    ).toBe(404);
    const retry = await (
      await request("sessions", "POST", {
        problemId: detail.problem.replacementId,
      })
    ).json();
    expect(retry.problemId).toBe("lc-1");
    expect(latestSnapshot(retry.id).code).toContain("twoSum");
    expect(latestSnapshot(archived.id).code).toContain("matchCargo");
  });
  it("blocks cross-site and hostile-host requests before any mutation", async () => {
    expect(
      (
        await request(
          "sessions",
          "POST",
          {},
          { origin: "https://evil.example" },
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await request(
          "sessions",
          "POST",
          {},
          { host: "evil.example", origin: "http://evil.example" },
        )
      ).status,
    ).toBe(403);
    expect(
      (await request("sessions", "POST", {}, { "content-type": "text/plain" }))
        .status,
    ).toBe(415);
    expect(await (await request("sessions")).json()).toEqual([]);
  });
  it("keeps solutions and hidden tests unavailable until the session ends", async () => {
    const session = await create();
    const data = (await (
      await request(`sessions/${session.id}`)
    ).json()) as SessionDetail;
    expect(data.problem).not.toHaveProperty("referenceCode");
    expect(data.problem).not.toHaveProperty("handbook");
    expect(data.runs).toEqual([]);
    expect((await request(`sessions/${session.id}/review`)).status).toBe(403);
    expect(
      (
        await request(`sessions/${session.id}/run`, "POST", {
          snapshotId: data.snapshot.id,
          source: "hidden",
        })
      ).status,
    ).toBe(400);
    await request(`sessions/${session.id}/status`, "POST", { status: "ended" });
    const review = await (
      await request(`sessions/${session.id}/review`)
    ).json();
    expect(review.reference.code).toContain("class Solution");
    expect(review.handbook.problemId).toBe("lc-1");
    expect(review.handbook.examples).toHaveLength(3);
    expect(review.handbook.rubric).toHaveLength(6);
  });
  it("binds execution to an immutable snapshot and distinguishes old test results", async () => {
    const session = await create();
    const first = latestSnapshot(session.id);
    await request(`sessions/${session.id}/snapshot`, "POST", {
      code: "new code",
      baseVersion: 1,
    });
    const run = await (
      await request(`sessions/${session.id}/run`, "POST", {
        snapshotId: first.id,
        source: "samples",
      })
    ).json();
    expect(run.version).toBe(1);
    expect(run.snapshotId).toBe(first.id);
    const context = await (
      await request(`sessions/${session.id}/context`)
    ).json();
    expect(context.code.version).toBe(2);
    expect(context.interviewerGuide.stage).toBe(context.stage);
    expect(context.interviewerGuide).not.toHaveProperty("solutionPaths");
    expect(context.recentRuns[0].isCurrentVersion).toBe(false);
    const conflict = await request(`sessions/${session.id}/snapshot`, "POST", {
      code: "stale",
      baseVersion: 1,
    });
    expect(conflict.status).toBe(409);
    expect((await conflict.json()).code).toBe("version_conflict");
  });
  it("keeps a late v1 result bound to v1 after v2 is saved during execution", async () => {
    const session = await create();
    const first = latestSnapshot(session.id);
    const started = Promise.withResolvers<void>();
    const finish = Promise.withResolvers<void>();
    vi.mocked(runJava).mockImplementationOnce(async (_problem, code, cases) => {
      expect(code).toBe(first.code);
      started.resolve();
      await finish.promise;
      return cases.map((test) => ({ ...test, status: "passed" as const, actual: test.expected, stdout: "", stderr: "", durationMs: 1 }));
    });
    const pending = request(`sessions/${session.id}/run`, "POST", { snapshotId: first.id, source: "samples" });
    await started.promise;
    const saved = await request(`sessions/${session.id}/snapshot`, "POST", { code: `${first.code}\n// v2 saved while v1 is running`, baseVersion: first.version });
    finish.resolve();
    const run = await (await pending).json();
    expect(saved.status).toBe(200);
    expect(run.snapshotId).toBe(first.id);
    expect(run.version).toBe(first.version);
    const context = await (await request(`sessions/${session.id}/context`)).json();
    expect(context.code.version).toBe(2);
    expect(context.recentRuns[0]).toMatchObject({ id: run.id, version: 1, isCurrentVersion: false });
    const detail = await (await request(`sessions/${session.id}`)).json();
    expect(detail.snapshot.id).not.toBe(run.snapshotId);
    expect(detail.runs[0].snapshotId).toBe(first.id);
  });
  it("requires explicit help for model-requested hints and keeps retries idempotent", async () => {
    const session = await create();
    const tool = () =>
      request(`sessions/${session.id}/tool`, "POST", {
        name: "request_hint",
        requestId: "call_test",
      });
    expect((await (await tool()).json()).released).toBe(false);
    await request(`sessions/${session.id}/events`, "POST", {
      id: "e_help",
      kind: "transcript",
      elapsedSeconds: 1,
      data: { role: "user", text: "Can I have a hint?" },
    });
    expect((await (await tool()).json()).data.level).toBe(1);
    expect((await (await tool()).json()).data.level).toBe(1);
    expect(getEvents(session.id).filter((e) => e.kind === "hint")).toHaveLength(
      1,
    );
  });
  it("reports missing voice credentials explicitly and generates only an honest partial review", async () => {
    const session = await create();
    const voice = await request(`sessions/${session.id}/realtime`, "POST", {});
    expect(voice.status).toBe(503);
    expect((await voice.json()).code).toBe("missing_api_key");
    await request(`sessions/${session.id}/status`, "POST", { status: "ended" });
    const review = await (
      await request(`sessions/${session.id}/review`, "POST", {})
    ).json();
    expect(review.status).toBe("partial");
    expect(
      review.dimensions.find(
        (d: { area: string }) => d.area === "communication",
      ).rating,
    ).toBe("unobserved");
    expect(review.englishExamples).toEqual([]);
    expect(review.limitations.join(" ")).toContain("OPENAI_API_KEY");
  });
  it("deletes the complete local record", async () => {
    const session = await create();
    expect((await request(`sessions/${session.id}`, "DELETE")).status).toBe(
      200,
    );
    expect((await request(`sessions/${session.id}`)).status).toBe(404);
  });
});
