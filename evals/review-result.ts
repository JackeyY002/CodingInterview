import { requestReviewAssessment } from "../src/lib/review";
import { ReviewAssessmentError } from "../src/lib/review-observation";
import { checkReview } from "./checks";
import type { ReviewScenario } from "./review-scenarios";

/** Shared by the CLI and isolated mocked tests; no environment-file reads. */
export async function evaluateReviewScenario(fixture: ReviewScenario) {
  const start = Date.now();
  try {
    const output = await requestReviewAssessment(fixture.input);
    const failures = checkReview(fixture, output.content);
    const corrected = output.observation.changes.some(
      (change) => change.stage === "evidence_validation" || change.path === "/weakTopics",
    );
    if (corrected)
      failures.push("The evidence guard corrected model-authored review fields; the final report is not the original model answer");
    return {
      status: failures.length ? "checks_failed" as const : "checks_passed" as const,
      modelCalled: output.observation.requestStarted,
      output: output.content,
      reviewObservation: output.observation,
      evidenceCorrections: output.evidenceCorrections,
      usage: output.usage,
      failures,
      durationMs: Date.now() - start,
    };
  } catch (error) {
    if (!(error instanceof ReviewAssessmentError)) throw error;
    const failure = error.observation.failure!;
    const provider = failure.stage === "request" || failure.stage === "response_status";
    return {
      status: provider ? "provider_error" as const : "assessment_error" as const,
      modelCalled: error.observation.requestStarted,
      reviewObservation: error.observation,
      failureStage: failure.stage,
      failures: [`${failure.code ? `${failure.code}: ` : ""}${failure.message}`],
      durationMs: Date.now() - start,
    };
  }
}
