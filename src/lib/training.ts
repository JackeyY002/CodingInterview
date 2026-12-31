import { AppError, getEvents, getReview, getRuns, getSession, getSnapshots, newId } from "./db";
import { getProblem } from "./problems";
import type { TrainingComparison, TrainingEvidence, TrainingGoal, TrainingGoalRequest } from "./types";

/** Freeze an explicitly selected goal; never infer a dimension, weakness, or mastery. */
export function prepareTrainingGoal(problemId: string, request: TrainingGoalRequest): TrainingGoal {
  const source = getSession(request.kind === "continue" ? request.sessionId : request.sourceSessionId);
  if (source.status !== "ended") throw new AppError("请先结束来源面试，再选择重练目标。", 403);
  const sourceProblem = getProblem(source.problemId);
  if ((sourceProblem.replacementId ?? sourceProblem.id) !== problemId)
    throw new AppError("训练目标需要用于同题重练；普通练习可以另开新场。", 400, "goal_problem_mismatch");
  if (request.kind === "continue") {
    if (!source.trainingGoal || source.trainingGoal.sourceDeletedAt)
      throw new AppError("原目标已不可用，可以普通重练或手动设置新目标。", 409, "goal_unavailable");
    return structuredClone(source.trainingGoal);
  }
  const base: TrainingGoal = {
    id: newId("g"),
    origin: request.kind === "suggestion" ? "review_suggestion" : "user_defined",
    title: "", action: "", createdAt: new Date().toISOString(),
    sourceSessionId: source.id, sourceProblemId: source.problemId,
    sourceReviewCreatedAt: null, sourceHandbookVersion: null, sourceEvidenceIds: [],
  };
  if (request.kind === "manual")
    return { ...base, title: request.title, action: request.action };
  const review = getReview(source.id);
  if (!review || review.createdAt !== request.reviewCreatedAt)
    throw new AppError("来源复盘已变化，请刷新后重新选择建议。", 409, "review_changed");
  const improvement = review.improvements[request.improvementIndex];
  if (!improvement) throw new AppError("这条复盘建议已不存在，请重新选择。", 400);
  const availableIds = new Set([
    ...getEvents(source.id), ...getSnapshots(source.id), ...getRuns(source.id),
  ].map((item) => item.id));
  if (improvement.evidenceIds.some((id) => !availableIds.has(id)))
    throw new AppError("来源建议的部分证据已不存在，请先重新检查复盘。", 409, "source_evidence_missing");
  return {
    ...base, title: improvement.title, action: improvement.action,
    sourceReviewCreatedAt: review.createdAt,
    sourceHandbookVersion: review.handbookVersion ?? null,
    sourceEvidenceIds: [...improvement.evidenceIds],
  };
}

function evidenceFor(sessionId: string): TrainingEvidence {
  return {
    session: getSession(sessionId), events: getEvents(sessionId),
    snapshots: getSnapshots(sessionId), runs: getRuns(sessionId),
  };
}

export function trainingComparison(sessionId: string): TrainingComparison | null {
  const session = getSession(sessionId);
  if (session.status !== "ended") throw new AppError("面试结束后才能查看训练证据对照。", 403);
  const goal = session.trainingGoal;
  if (!goal) return null;
  let baseline: TrainingEvidence | null = null;
  if (goal.sourceSessionId && !goal.sourceDeletedAt) {
    try { baseline = evidenceFor(goal.sourceSessionId); }
    catch (error) {
      if (!(error instanceof AppError) || error.status !== 404) throw error;
    }
  }
  return {
    goal, baselineStatus: baseline ? "available" : "deleted", baseline,
    current: evidenceFor(session.id),
  };
}
