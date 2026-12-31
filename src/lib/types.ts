export type JsonValue =
  | null
  | boolean
  | number
  | string
  | JsonValue[]
  | { [key: string]: JsonValue };
export type Difficulty = "easy" | "medium";
export interface TestCase {
  name: string;
  input: Record<string, JsonValue>;
  expected?: JsonValue;
}
export type StudyPlan = "Top Interview 150" | "LeetCode 75";
export interface ProblemSource {
  platform: "LeetCode";
  number: number;
  url: string;
  studyPlans: StudyPlan[];
  verifiedAt: string;
}
export interface Problem {
  id: string;
  title: string;
  difficulty: Difficulty;
  topics: string[];
  description: string[];
  constraints: string[];
  methodSignature: string;
  starterCode: string;
  examples: TestCase[];
  hiddenTests: TestCase[];
  /** Trusted Java expression. Harness locals: Solution s; Map<String,Object> in.
   * Helpers: ints(Object), matrix(Object), charsMatrix(Object), integer(Object), text(Object),
   * linked(Object), tree(Object). Results support arrays, collections, ListNode and TreeNode. */
  invocation: string;
  referenceCode: string;
  hints: [string, string, string];
  followUps: string[];
  commonMistakes: string[];
  explanation: string;
  complexity: { time: string; space: string };
  rubric: string[];
  source?: ProblemSource;
  comparison?:
    | "unordered-indices"
    | "unordered-triplets"
    | "unordered-intervals";
  retired?: boolean;
  replacementId?: string;
}
export type PublicProblem = Pick<
  Problem,
  | "id"
  | "title"
  | "difficulty"
  | "description"
  | "constraints"
  | "methodSignature"
  | "starterCode"
  | "examples"
  | "source"
  | "retired"
  | "replacementId"
>;
export type Stage =
  | "intro"
  | "clarify"
  | "approach"
  | "code"
  | "test"
  | "followup"
  | "ended";
export type SessionStatus = "ready" | "active" | "paused" | "ended";
export interface TrainingGoal {
  id: string;
  origin: "review_suggestion" | "user_defined";
  title: string;
  action: string;
  createdAt: string;
  sourceSessionId: string | null;
  sourceProblemId: string | null;
  sourceReviewCreatedAt: string | null;
  sourceHandbookVersion: string | null;
  sourceEvidenceIds: string[];
  sourceDeletedAt?: string;
}
export type TrainingGoalRequest =
  | { kind: "suggestion"; sourceSessionId: string; reviewCreatedAt: string; improvementIndex: number }
  | { kind: "continue"; sessionId: string }
  | { kind: "manual"; sourceSessionId: string; title: string; action: string };
export interface SelfAssessment {
  text: string;
  savedAt: string;
  source: "user";
}
export interface InterviewSession {
  id: string;
  problemId: string;
  createdAt: string;
  updatedAt: string;
  status: SessionStatus;
  stage: Stage;
  elapsedSeconds: number;
  hintLevel: number;
  heartbeatAt: string | null;
  trainingGoal?: TrainingGoal;
  selfAssessment?: SelfAssessment;
  creationRequest?: { id: string; fingerprint: string };
}
export interface CodeSnapshot {
  id: string;
  sessionId: string;
  version: number;
  code: string;
  createdAt: string;
}
export type EventKind =
  | "transcript"
  | "hint"
  | "stage"
  | "connection"
  | "system"
  | "usage"
  | "missing_evidence"
  | "latency";
export interface SessionEvent {
  id: string;
  sessionId: string;
  kind: EventKind;
  elapsedSeconds: number;
  createdAt: string;
  data: Record<string, JsonValue>;
}
export type CaseStatus =
  | "passed"
  | "failed"
  | "executed"
  | "compile_error"
  | "runtime_error"
  | "timeout"
  | "output_limit"
  | "unavailable";
export interface CaseResult {
  name: string;
  input: Record<string, JsonValue>;
  expected?: JsonValue;
  actual?: JsonValue;
  status: CaseStatus;
  stdout: string;
  stderr: string;
  durationMs: number;
}
export interface RunResult {
  id: string;
  sessionId: string;
  snapshotId: string;
  version: number;
  source: "samples" | "custom" | "hidden";
  createdAt: string;
  status: "complete" | "unavailable";
  results: CaseResult[];
}
export const REVIEW_AREAS = [
  "clarification",
  "reasoning",
  "complexity",
  "implementation",
  "testing",
  "communication",
] as const;
export type ReviewArea = (typeof REVIEW_AREAS)[number];
export const AREA_LABELS: Record<ReviewArea, string> = {
  clarification: "需求澄清",
  reasoning: "思路与正确性",
  complexity: "复杂度分析",
  implementation: "Java 实现",
  testing: "测试与调试",
  communication: "英文技术表达",
};
export type Rating = "strong" | "meets" | "developing" | "unobserved";
export interface ReviewDimension {
  area: ReviewArea;
  rating: Rating;
  feedback: string;
  evidenceIds: string[];
}
export interface Review {
  handbookVersion?: string;
  sessionId: string;
  createdAt: string;
  status: "complete" | "partial";
  summary: string;
  dimensions: ReviewDimension[];
  improvements: { title: string; action: string; evidenceIds: string[] }[];
  englishExamples: {
    original: string;
    improved: string;
    explanation: string;
    evidenceId: string;
  }[];
  weakTopics: string[];
  independence: string;
  limitations: string[];
  model: string | null;
}
export interface SessionDetail {
  session: InterviewSession;
  problem: PublicProblem;
  snapshot: CodeSnapshot;
  events: SessionEvent[];
  runs: RunResult[];
  review: Review | null;
}
export interface TrainingEvidence {
  session: InterviewSession;
  events: SessionEvent[];
  snapshots: CodeSnapshot[];
  runs: RunResult[];
}
export interface TrainingComparison {
  goal: TrainingGoal;
  baselineStatus: "available" | "deleted";
  baseline: TrainingEvidence | null;
  current: TrainingEvidence;
}
