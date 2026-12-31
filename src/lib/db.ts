import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { DURATION_SECONDS, laterStage, nextStage } from "./interview";
import type {
  CodeSnapshot,
  EventKind,
  InterviewSession,
  JsonValue,
  Review,
  RunResult,
  SessionEvent,
  SessionStatus,
  TrainingGoal,
} from "./types";

const globalDb = globalThis as typeof globalThis & {
  interviewDatabases?: Map<string, DatabaseSync>;
};
export function db() {
  const path =
    process.env.INTERVIEW_DB_PATH ||
    resolve(process.cwd(), "data/interviews.sqlite");
  globalDb.interviewDatabases ??= new Map();
  let database = globalDb.interviewDatabases.get(path);
  if (!database) {
    mkdirSync(dirname(path), { recursive: true });
    database = new DatabaseSync(path);
    database.exec(`
      PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;
      CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, problem_id TEXT NOT NULL, created_at TEXT NOT NULL, data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS snapshots (id TEXT PRIMARY KEY, session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE, version INTEGER NOT NULL, code TEXT NOT NULL, created_at TEXT NOT NULL, UNIQUE(session_id,version));
      CREATE TABLE IF NOT EXISTS events (id TEXT PRIMARY KEY, session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE, data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS runs (id TEXT PRIMARY KEY, session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE, data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS reviews (session_id TEXT PRIMARY KEY REFERENCES sessions(id) ON DELETE CASCADE, data TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS snapshots_session ON snapshots(session_id,version);
      CREATE INDEX IF NOT EXISTS events_session ON events(session_id);
      CREATE INDEX IF NOT EXISTS runs_session ON runs(session_id);
    `);
    globalDb.interviewDatabases.set(path, database);
  }
  return database;
}
export class AppError extends Error {
  constructor(
    message: string,
    public status = 400,
    public code = "invalid_request",
  ) {
    super(message);
  }
}
const now = () => new Date().toISOString();
export const newId = (prefix: string) => `${prefix}_${randomUUID()}`;
function decode<T>(row: unknown): T | null {
  return row ? (JSON.parse((row as { data: string }).data) as T) : null;
}
function writeSession(session: InterviewSession) {
  session.updatedAt = now();
  db()
    .prepare("UPDATE sessions SET data=? WHERE id=?")
    .run(JSON.stringify(session), session.id);
  return session;
}
export function createSession(
  problemId: string,
  starterCode: string,
  options: { trainingGoal?: TrainingGoal; creationRequest?: { id: string; fingerprint: string } } = {},
): InterviewSession {
  const date = now();
  const session: InterviewSession = {
    id: newId("i"),
    problemId,
    createdAt: date,
    updatedAt: date,
    status: "ready",
    stage: "intro",
    elapsedSeconds: 0,
    hintLevel: 0,
    heartbeatAt: null,
    ...(options.trainingGoal ? { trainingGoal: structuredClone(options.trainingGoal) } : {}),
    ...(options.creationRequest ? { creationRequest: { ...options.creationRequest } } : {}),
  };
  db().exec("BEGIN IMMEDIATE");
  try {
    if (options.creationRequest) {
      const existing = sessionForCreationRequest(options.creationRequest.id, options.creationRequest.fingerprint);
      if (existing) {
        db().exec("COMMIT");
        return existing;
      }
    }
    db()
      .prepare(
        "INSERT INTO sessions(id,problem_id,created_at,data) VALUES(?,?,?,?)",
      )
      .run(session.id, problemId, date, JSON.stringify(session));
    insertSnapshot(session.id, starterCode, 1);
    db().exec("COMMIT");
  } catch (error) {
    db().exec("ROLLBACK");
    throw error;
  }
  return session;
}
export function sessionForCreationRequest(id: string, fingerprint: string) {
  const session = decode<InterviewSession>(db().prepare(
    "SELECT data FROM sessions WHERE json_extract(data, '$.creationRequest.id')=? LIMIT 1",
  ).get(id));
  if (session && session.creationRequest?.fingerprint !== fingerprint)
    throw new AppError("这个创建请求已用于另一份内容，请重新发起。", 409, "request_conflict");
  return session;
}
export function saveSelfAssessment(id: string, text: string) {
  const session = getSession(id);
  if (session.status !== "ended") throw new AppError("请在面试结束后保存自评。", 403);
  session.selfAssessment = { text, savedAt: now(), source: "user" };
  return writeSession(session);
}
/** A 15s lease prevents an abandoned tab or disconnected voice session consuming the clock. */
export function getSession(id: string): InterviewSession {
  const session = decode<InterviewSession>(
    db().prepare("SELECT data FROM sessions WHERE id=?").get(id),
  );
  if (!session) throw new AppError("面试记录不存在。", 404, "not_found");
  if (
    session.status === "active" &&
    session.heartbeatAt &&
    Date.now() - Date.parse(session.heartbeatAt) > 15000
  ) {
    session.elapsedSeconds = Math.min(
      DURATION_SECONDS,
      session.elapsedSeconds + 15,
    );
    session.stage = laterStage(session.stage, session.elapsedSeconds);
    session.status = session.stage === "ended" ? "ended" : "paused";
    session.heartbeatAt = null;
    writeSession(session);
    appendEvent(id, "connection", {
      state: "lease_expired",
      message: "连接中断，计时已暂停。",
    });
  }
  return session;
}
export function listSessions(): InterviewSession[] {
  return (
    db().prepare("SELECT id FROM sessions ORDER BY created_at DESC").all() as {
      id: string;
    }[]
  ).map((row) => getSession(row.id));
}
export function heartbeat(id: string): InterviewSession {
  const session = getSession(id);
  if (session.status !== "active") return session;
  const previousStage = session.stage;
  const delta = session.heartbeatAt
    ? Math.max(
        0,
        Math.min(15, (Date.now() - Date.parse(session.heartbeatAt)) / 1000),
      )
    : 0;
  session.elapsedSeconds = Math.min(
    DURATION_SECONDS,
    session.elapsedSeconds + delta,
  );
  session.stage = laterStage(session.stage, session.elapsedSeconds);
  session.heartbeatAt = now();
  if (session.stage === "ended") {
    session.status = "ended";
    session.heartbeatAt = null;
  }
  writeSession(session);
  if (session.stage !== previousStage)
    appendEvent(id, "stage", { stage: session.stage, reason: "time_budget" });
  return session;
}
export function setStatus(id: string, status: Exclude<SessionStatus, "ready">) {
  let session = getSession(id);
  if (session.status === "ended") {
    if (status === "ended") return session;
    throw new AppError("这场面试已结束，请从复盘页面重新练习。", 409);
  }
  if (session.status === "active") session = heartbeat(id);
  session.status = session.stage === "ended" ? "ended" : status;
  session.heartbeatAt = session.status === "active" ? now() : null;
  if (session.status === "ended") session.stage = "ended";
  writeSession(session);
  appendEvent(id, "connection", { state: session.status });
  return session;
}
export function advanceStage(id: string) {
  const session = getSession(id);
  if (session.status === "ended") return session;
  const next = nextStage(session.stage);
  // A model tool cannot end an interview; only the user or the 45-minute timer can.
  if (next === "ended") return session;
  session.stage = next;
  writeSession(session);
  appendEvent(id, "stage", { stage: next, reason: "discussion_progress" });
  return session;
}
export function appendEvent(
  sessionId: string,
  kind: EventKind,
  data: Record<string, JsonValue>,
  id = newId("e"),
  elapsedSeconds?: number,
): SessionEvent {
  const old = decode<SessionEvent>(
    db().prepare("SELECT data FROM events WHERE id=?").get(id),
  );
  if (old) {
    if (old.sessionId !== sessionId)
      throw new AppError("重复的事件标识。", 409);
    return old;
  }
  const session = getSession(sessionId);
  const event: SessionEvent = {
    id,
    sessionId,
    kind,
    data,
    createdAt: now(),
    elapsedSeconds: Math.max(
      0,
      Math.min(DURATION_SECONDS, elapsedSeconds ?? session.elapsedSeconds),
    ),
  };
  db()
    .prepare("INSERT INTO events(id,session_id,data) VALUES(?,?,?)")
    .run(id, sessionId, JSON.stringify(event));
  return event;
}
export function getEvents(id: string) {
  return db()
    .prepare("SELECT data FROM events WHERE session_id=? ORDER BY rowid")
    .all(id)
    .map((row) => decode<SessionEvent>(row)!)
    .sort((a, b) => a.elapsedSeconds - b.elapsedSeconds);
}
export function releaseHint(id: string, hints: string[], requestId: string) {
  const session = getSession(id);
  if (session.status === "ended")
    throw new AppError("面试已结束，请查看完整解法。", 409);
  const previous = getEvents(id).find(
    (event) => event.kind === "hint" && event.data.requestId === requestId,
  );
  if (previous) return previous;
  if (session.hintLevel >= 3)
    throw new AppError(
      "本题的三级提示已全部使用，完整解法会在复盘时展示。",
      409,
    );
  session.hintLevel++;
  writeSession(session);
  return appendEvent(id, "hint", {
    level: session.hintLevel,
    text: hints[session.hintLevel - 1],
    requestId,
  });
}
function insertSnapshot(
  sessionId: string,
  code: string,
  version: number,
): CodeSnapshot {
  const snapshot: CodeSnapshot = {
    id: newId("s"),
    sessionId,
    version,
    code,
    createdAt: now(),
  };
  db()
    .prepare(
      "INSERT INTO snapshots(id,session_id,version,code,created_at) VALUES(?,?,?,?,?)",
    )
    .run(snapshot.id, sessionId, version, code, snapshot.createdAt);
  return snapshot;
}
function snapshotRow(row: unknown): CodeSnapshot {
  const r = row as {
    id: string;
    session_id: string;
    version: number;
    code: string;
    created_at: string;
  };
  return {
    id: r.id,
    sessionId: r.session_id,
    version: r.version,
    code: r.code,
    createdAt: r.created_at,
  };
}
export function latestSnapshot(id: string) {
  const row = db()
    .prepare(
      "SELECT * FROM snapshots WHERE session_id=? ORDER BY version DESC LIMIT 1",
    )
    .get(id);
  if (!row) throw new AppError("代码快照不存在。", 404);
  return snapshotRow(row);
}
export function getSnapshot(sessionId: string, snapshotId: string) {
  const row = db()
    .prepare("SELECT * FROM snapshots WHERE session_id=? AND id=?")
    .get(sessionId, snapshotId);
  if (!row) throw new AppError("代码版本不存在。", 404);
  return snapshotRow(row);
}
export function getSnapshots(id: string) {
  return db()
    .prepare("SELECT * FROM snapshots WHERE session_id=? ORDER BY version")
    .all(id)
    .map(snapshotRow);
}
export function saveSnapshot(id: string, code: string, baseVersion: number) {
  const session = getSession(id);
  if (session.status === "ended")
    throw new AppError("已结束的面试不能修改代码。", 409);
  const last = latestSnapshot(id);
  if (last.code === code) return last;
  if (last.version !== baseVersion)
    throw new AppError(
      "另一页面已更新代码。请先选择要保留的版本。",
      409,
      "version_conflict",
    );
  return insertSnapshot(id, code, last.version + 1);
}
export function storeRun(run: RunResult) {
  getSession(run.sessionId);
  db()
    .prepare("INSERT INTO runs(id,session_id,data) VALUES(?,?,?)")
    .run(run.id, run.sessionId, JSON.stringify(run));
  return run;
}
export function getRuns(id: string): RunResult[] {
  return db()
    .prepare("SELECT data FROM runs WHERE session_id=? ORDER BY rowid DESC")
    .all(id)
    .map((row) => decode<RunResult>(row)!);
}
export function getReview(id: string) {
  return decode<Review>(
    db().prepare("SELECT data FROM reviews WHERE session_id=?").get(id),
  );
}
export function storeReview(review: Review) {
  db()
    .prepare(
      "INSERT INTO reviews(session_id,data) VALUES(?,?) ON CONFLICT(session_id) DO UPDATE SET data=excluded.data",
    )
    .run(review.sessionId, JSON.stringify(review));
  return review;
}
export function deleteSession(id: string) {
  getSession(id);
  db().exec("BEGIN IMMEDIATE");
  try {
    const linked = db().prepare(
      "SELECT data FROM sessions WHERE json_extract(data, '$.trainingGoal.sourceSessionId')=? AND id<>?",
    ).all(id, id);
    for (const row of linked) {
      const session = decode<InterviewSession>(row)!;
      session.trainingGoal = {
        ...session.trainingGoal!,
        title: "原目标来源已删除",
        action: "原建议和基线证据已清理；本场自己的对话、代码、运行与自评仍然保留。",
        sourceSessionId: null,
        sourceProblemId: null,
        sourceReviewCreatedAt: null,
        sourceHandbookVersion: null,
        sourceEvidenceIds: [],
        sourceDeletedAt: now(),
      };
      writeSession(session);
    }
    db().prepare("DELETE FROM sessions WHERE id=?").run(id);
    db().exec("COMMIT");
  } catch (error) {
    db().exec("ROLLBACK");
    throw error;
  }
}
export function closeDatabases() {
  globalDb.interviewDatabases?.forEach((database) => database.close());
  globalDb.interviewDatabases?.clear();
}
