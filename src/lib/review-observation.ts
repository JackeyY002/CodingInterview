/** Business-output diagnostics only. Never retain the provider response envelope. */
export type ReviewFailureStage =
  | "request"
  | "response_status"
  | "json_parse"
  | "schema_validation"
  | "evidence_validation"
  | "postprocessing";

export interface ReviewFieldChange {
  /** JSON pointer; arrays of values are recorded as one complete field. */
  path: string;
  before: unknown;
  after: unknown;
  beforeExists: boolean;
  afterExists: boolean;
  stage: "evidence_validation" | "postprocessing";
  reason: string;
}

export interface ReviewObservation {
  requestStarted: boolean;
  /** Review-only instructions identity; independent from the interviewer prompt. */
  promptVersion?: string;
  promptHash?: string;
  outputTextParts?: string[];
  outputText?: string;
  parsed?: unknown;
  final?: unknown;
  changes: ReviewFieldChange[];
  failure?: { stage: ReviewFailureStage; message: string; code?: string };
}

/** Detach every nested object, then prevent callers and guards from mutating it. */
export function immutableCopy<T>(value: T): T {
  const copy = structuredClone(value);
  const freeze = (item: unknown) => {
    if (item && typeof item === "object") {
      for (const child of Object.values(item)) freeze(child);
      Object.freeze(item);
    }
  };
  freeze(copy);
  return copy;
}

export function reviewFieldChanges(
  before: unknown,
  after: unknown,
  stage: ReviewFieldChange["stage"],
  reason: string,
  path = "",
): ReviewFieldChange[] {
  if (JSON.stringify(before) === JSON.stringify(after)) return [];
  const isRecord = (value: unknown): value is Record<string, unknown> =>
    value !== null && typeof value === "object" && !Array.isArray(value);
  const matchingRows =
    Array.isArray(before) &&
    Array.isArray(after) &&
    before.length === after.length &&
    before.every(isRecord) &&
    after.every(isRecord);
  if ((isRecord(before) && isRecord(after)) || matchingRows) {
    const left = before as Record<string, unknown>;
    const right = after as Record<string, unknown>;
    return [...new Set([...Object.keys(left), ...Object.keys(right)])].flatMap(
      (key) =>
        reviewFieldChanges(
          left[key],
          right[key],
          stage,
          reason,
          `${path}/${key.replace(/~/g, "~0").replace(/\//g, "~1")}`,
        ),
    );
  }
  return [{
    path,
    before: immutableCopy(before ?? null),
    after: immutableCopy(after ?? null),
    beforeExists: before !== undefined,
    afterExists: after !== undefined,
    stage,
    reason,
  }];
}

export class ReviewAssessmentError extends Error {
  readonly observation: ReviewObservation;

  constructor(observation: ReviewObservation) {
    super(observation.failure?.message ?? "复盘评估失败。");
    this.name = "ReviewAssessmentError";
    this.observation = immutableCopy(observation);
  }
}
