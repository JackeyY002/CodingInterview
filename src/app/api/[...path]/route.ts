import { z } from "zod";
import { createHash, randomInt } from "node:crypto";
import {
  AppError,
  advanceStage,
  appendEvent,
  createSession,
  deleteSession,
  getEvents,
  getReview,
  getRuns,
  getSession,
  getSnapshot,
  getSnapshots,
  heartbeat,
  latestSnapshot,
  listSessions,
  newId,
  releaseHint,
  saveSnapshot,
  saveSelfAssessment,
  sessionForCreationRequest,
  setStatus,
  storeRun,
} from "@/lib/db";
import { problems, getProblem, publicProblem } from "@/lib/problems";
import { createRealtimeSecret, interviewContext } from "@/lib/interviewer";
import { explicitlyRequestsHint } from "@/lib/interview";
import { generateReview } from "@/lib/review";
import { runJava, runnerHealth } from "@/lib/runner";
import type { JsonValue, RunResult, TestCase } from "@/lib/types";
import { openaiApiKey } from "@/lib/config";
import { getHandbook } from "@/lib/handbooks";
import { OpenAIServiceError } from "@/lib/openai-errors";
import { prepareTrainingGoal, trainingComparison } from "@/lib/training";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const jobs = globalThis as typeof globalThis & {
  interviewRuns?: Map<string, Promise<RunResult>>;
  interviewReviews?: Map<string, Promise<unknown>>;
};

function json(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}
function assertLocalRequest(request: Request) {
  const url = new URL(request.url);
  const host = request.headers.get("host") || url.host;
  const hostname = new URL(`http://${host}`).hostname;
  if (!["localhost", "127.0.0.1", "[::1]"].includes(hostname))
    throw new AppError("仅允许本机访问。", 403);
  const origin = request.headers.get("origin");
  if (
    (origin && origin !== `${url.protocol}//${host}`) ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    throw new AppError("拒绝跨站请求。", 403);
}
async function body(request: Request): Promise<unknown> {
  if (!request.headers.get("content-type")?.includes("application/json"))
    throw new AppError("请求必须使用 JSON。", 415);
  const length = Number(request.headers.get("content-length") || 0);
  if (length > 160000) throw new AppError("请求内容过大。", 413);
  const reader = request.body?.getReader();
  if (!reader) return {};
  let size = 0;
  const chunks: Uint8Array[] = [];
  for (;;) {
    const next = await reader.read();
    if (next.done) break;
    size += next.value.length;
    if (size > 160000) {
      await reader.cancel();
      throw new AppError("请求内容过大。", 413);
    }
    chunks.push(next.value);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new AppError("JSON 格式不正确。");
  }
}
const idSchema = z.string().regex(/^[a-zA-Z0-9_-]{1,200}$/);
const trainingRequestSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("suggestion"), sourceSessionId: idSchema, reviewCreatedAt: z.string().min(1).max(100), improvementIndex: z.number().int().min(0).max(2) }).strict(),
  z.object({ kind: z.literal("continue"), sessionId: idSchema }).strict(),
  z.object({ kind: z.literal("manual"), sourceSessionId: idSchema, title: z.string().trim().min(1).max(160), action: z.string().trim().min(1).max(2000) }).strict(),
]);
const customCaseSchema = z.object({
  name: z.string().max(100),
  input: z.record(z.string(), z.unknown()),
  expected: z.unknown().optional(),
});

async function executeRun(
  sessionId: string,
  snapshotId: string,
  source: RunResult["source"],
  customCases?: TestCase[],
): Promise<RunResult> {
  const session = getSession(sessionId);
  if (source === "hidden" && session.status !== "ended")
    throw new AppError("隐藏测试在面试结束后开放。", 403);
  if (source !== "hidden" && session.status === "ended")
    throw new AppError("面试已结束，可从复盘页面重新练习。", 409);
  const snapshot = getSnapshot(sessionId, snapshotId);
  const problem = getProblem(session.problemId);
  const cases =
    source === "hidden"
      ? problem.hiddenTests
      : source === "custom"
        ? customCases!
        : problem.examples;
  const key = `${sessionId}:${snapshotId}:${source}:${JSON.stringify(cases)}`;
  jobs.interviewRuns ??= new Map();
  const previous = jobs.interviewRuns.get(key);
  if (previous) return previous;
  const task = (async () => {
    const results = await runJava(problem, snapshot.code, cases);
    return storeRun({
      id: newId("r"),
      sessionId,
      snapshotId,
      version: snapshot.version,
      source,
      createdAt: new Date().toISOString(),
      status: results.some((r) => r.status === "unavailable")
        ? "unavailable"
        : "complete",
      results,
    });
  })();
  jobs.interviewRuns.set(key, task);
  try {
    return await task;
  } finally {
    jobs.interviewRuns.delete(key);
  }
}

async function handle(
  request: Request,
  context: { params: Promise<{ path: string[] }> },
) {
  try {
    assertLocalRequest(request);
    const path = (await context.params).path;
    const method = request.method;
    if (path.length === 1 && path[0] === "health" && method === "GET") {
      return json({
        voiceConfigured: Boolean(openaiApiKey()),
        runner: await runnerHealth(),
        models: {
          realtime: process.env.OPENAI_REALTIME_MODEL || "gpt-realtime-2.1",
          review: process.env.OPENAI_REVIEW_MODEL || "gpt-6.3-astra",
        },
      });
    }
    if (path.length === 1 && path[0] === "problems" && method === "GET")
      return json(problems.map(publicProblem));
    if (path[0] !== "sessions") throw new AppError("接口不存在。", 404);
    if (path.length === 1) {
      if (method === "GET")
        return json(
          listSessions().map((session) => ({
            ...session,
            title: getProblem(session.problemId).title,
            difficulty: getProblem(session.problemId).difficulty,
            review: getReview(session.id),
          })),
        );
      if (method === "POST") {
        const input = z
          .object({
            problemId: z.string().optional(),
            difficulty: z.enum(["easy", "medium"]).default("medium"),
            requestId: idSchema.optional(),
            trainingGoal: trainingRequestSchema.optional(),
          })
          .parse(await body(request));
        if (input.trainingGoal && !input.requestId)
          throw new AppError("创建目标练习需要请求编号，便于安全重试。", 400);
        const fingerprint = createHash("sha256").update(JSON.stringify({
          problemId: input.problemId, difficulty: input.difficulty, trainingGoal: input.trainingGoal,
        })).digest("hex");
        if (input.requestId) {
          const existing = sessionForCreationRequest(input.requestId, fingerprint);
          if (existing) return json(existing);
        }
        if (input.trainingGoal && !input.problemId)
          throw new AppError("目标练习需要指定来源题目。", 400);
        let problem = input.problemId
          ? problems.find((p) => p.id === input.problemId)
          : undefined;
        if (input.problemId && !problem)
          throw new AppError("题目不存在。", 404);
        if (!problem) {
          const seen = new Set(
            listSessions().map((session) => session.problemId),
          );
          const pool = problems.filter(
            (p) => p.difficulty === input.difficulty,
          );
          const fresh = pool.filter((p) => !seen.has(p.id));
          const candidates = fresh.length ? fresh : pool;
          problem = candidates[randomInt(candidates.length)];
        }
        const trainingGoal = input.trainingGoal ? prepareTrainingGoal(problem.id, input.trainingGoal) : undefined;
        return json(createSession(problem.id, problem.starterCode, {
          trainingGoal,
          creationRequest: input.requestId ? { id: input.requestId, fingerprint } : undefined,
        }), 201);
      }
    }
    const id = idSchema.parse(path[1]);
    const session = getSession(id);
    const problem = getProblem(session.problemId);
    if (path.length === 2) {
      if (method === "GET")
        return json({
          session,
          problem: publicProblem(problem),
          snapshot: latestSnapshot(id),
          events: getEvents(id),
          runs: getRuns(id).filter(
            (run) => run.source !== "hidden" || session.status === "ended",
          ),
          review: getReview(id),
        });
      if (method === "DELETE") {
        deleteSession(id);
        return json({ deleted: true });
      }
    }
    if (path.length !== 3) throw new AppError("接口不存在。", 404);
    const action = path[2];
    if (action === "self-assessment" && method === "POST") {
      const input = z.object({ text: z.string().trim().max(6000) }).strict().parse(await body(request));
      return json(saveSelfAssessment(id, input.text));
    }
    if (action === "training" && method === "GET") return json(trainingComparison(id));
    if (action === "context" && method === "GET")
      return json(interviewContext(session));
    if (action === "snapshots" && method === "GET")
      return json(getSnapshots(id));
    if (action === "snapshot" && method === "POST") {
      const input = z
        .object({
          code: z.string().max(32768),
          baseVersion: z.number().int().positive(),
        })
        .parse(await body(request));
      return json(saveSnapshot(id, input.code, input.baseVersion));
    }
    if (action === "heartbeat" && method === "POST") return json(heartbeat(id));
    if (action === "status" && method === "POST") {
      const input = z
        .object({ status: z.enum(["active", "paused", "ended"]) })
        .parse(await body(request));
      return json(setStatus(id, input.status));
    }
    if (action === "stage" && method === "POST") return json(advanceStage(id));
    if (action === "events" && method === "POST") {
      const input = z
        .object({
          id: idSchema,
          kind: z.enum([
            "transcript",
            "connection",
            "system",
            "usage",
            "missing_evidence",
            "latency",
          ]),
          elapsedSeconds: z.number().min(0).max(2700),
          data: z.record(z.string(), z.unknown()),
        })
        .parse(await body(request));
      if (input.kind === "transcript")
        z.object({
          role: z.enum(["user", "assistant"]),
          text: z.string().max(20000),
        })
          .passthrough()
          .parse(input.data);
      return json(
        appendEvent(
          id,
          input.kind,
          input.data as Record<string, JsonValue>,
          input.id,
          input.elapsedSeconds,
        ),
      );
    }
    if (action === "hint" && method === "POST") {
      const input = z
        .object({ requestId: idSchema })
        .parse(await body(request));
      return json(releaseHint(id, problem.hints, input.requestId));
    }
    if (action === "run" && method === "POST") {
      const input = z
        .object({
          snapshotId: idSchema,
          source: z.enum(["samples", "custom"]),
          cases: z.array(customCaseSchema).min(1).max(6).optional(),
        })
        .parse(await body(request));
      if (input.source === "custom" && !input.cases)
        throw new AppError("请提供至少一个自定义测试。");
      return json(
        await executeRun(
          id,
          input.snapshotId,
          input.source,
          input.cases as TestCase[] | undefined,
        ),
      );
    }
    if (action === "realtime" && method === "POST") {
      if (session.status === "ended") throw new AppError("面试已结束。", 409);
      if (!openaiApiKey())
        throw new AppError(
          "请在 .env.local 中配置 OPENAI_API_KEY，重启应用后连接面试官。",
          503,
          "missing_api_key",
        );
      try {
        return json(await createRealtimeSecret(session, problem));
      } catch (error) {
        if (error instanceof OpenAIServiceError)
          throw new AppError(error.message, 502, error.code);
        const detail = error instanceof Error ? error.message : "";
        throw new AppError(
          detail === "realtime_401"
            ? "API Key 无效，请检查 .env.local。"
            : detail === "realtime_429"
              ? "语音额度不足或请求过多，请检查 API 账户后重试。"
              : "语音连接未建立，请检查网络和模型访问权限后重试。",
          502,
          "voice_unavailable",
        );
      }
    }
    if (action === "tool" && method === "POST") {
      const input = z
        .object({
          name: z.enum([
            "get_interview_context",
            "request_hint",
            "advance_stage",
            "run_samples",
          ]),
          requestId: idSchema,
        })
        .parse(await body(request));
      if (session.status === "ended") throw new AppError("面试已结束。", 409);
      if (input.name === "get_interview_context")
        return json(interviewContext(session));
      if (input.name === "advance_stage") return json(advanceStage(id));
      if (input.name === "request_hint") {
        const last = [...getEvents(id)]
          .reverse()
          .find((e) => e.kind === "transcript" && e.data.role === "user");
        if (
          !last ||
          !explicitlyRequestsHint(String(last.data.text)) ||
          Date.now() - Date.parse(last.createdAt) > 60000
        )
          return json({
            released: false,
            message:
              "Ask the candidate to explicitly request a hint, or use the hint button. Do not reveal a hint yet.",
          });
        return json(releaseHint(id, problem.hints, input.requestId));
      }
      return json(await executeRun(id, latestSnapshot(id).id, "samples"));
    }
    if (action === "review" && method === "GET") {
      if (session.status !== "ended")
        throw new AppError("面试结束后才能查看解法与评分。", 403);
      return json({
        review: getReview(id),
        handbook: getHandbook(problem.id),
        reference: {
          code: problem.referenceCode,
          explanation: problem.explanation,
          complexity: problem.complexity,
          commonMistakes: problem.commonMistakes,
          followUps: problem.followUps,
          topics: problem.topics,
        },
        snapshots: getSnapshots(id),
      });
    }
    if (action === "review" && method === "POST") {
      if (session.status !== "ended")
        throw new AppError("面试结束后才能生成复盘。", 409);
      const input = z
        .object({ regenerate: z.boolean().default(false) })
        .parse(await body(request));
      const existing = getReview(id);
      if (existing?.status === "complete" && !input.regenerate)
        return json(existing);
      jobs.interviewReviews ??= new Map();
      const running = jobs.interviewReviews.get(id);
      if (running) return json(await running);
      const task = (async () => {
        const snapshot = latestSnapshot(id);
        if (
          !getRuns(id).some(
            (run) =>
              run.source === "hidden" &&
              run.snapshotId === snapshot.id &&
              run.status === "complete",
          )
        )
          await executeRun(id, snapshot.id, "hidden");
        return generateReview(id, problem);
      })();
      jobs.interviewReviews.set(id, task);
      try {
        return json(await task);
      } finally {
        jobs.interviewReviews.delete(id);
      }
    }
    throw new AppError("接口或请求方法不存在。", 404);
  } catch (error) {
    if (error instanceof AppError)
      return json({ error: error.message, code: error.code }, error.status);
    if (error instanceof z.ZodError)
      return json(
        {
          error: "输入格式不正确，请检查字段和长度。",
          code: "validation_error",
        },
        400,
      );
    console.error(
      "Interview API error:",
      error instanceof Error ? error.message : "Unknown error",
    );
    return json(
      {
        error: "操作未完成，已保存的记录不会丢失。请稍后重试。",
        code: "internal_error",
      },
      500,
    );
  }
}
export { handle as GET, handle as POST, handle as DELETE };
