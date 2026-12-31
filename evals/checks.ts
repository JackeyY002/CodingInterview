import { interviewerScenarios, type InterviewerScenario } from "./scenarios";
import { reviewScenarios, type ReviewScenario } from "./review-scenarios";
import { problems } from "../src/lib/problems";
import { getHandbook, validateHandbookCorpus } from "../src/lib/handbooks";
import { interviewExamples } from "../src/lib/interview-examples";
import { explicitlyRequestsHint } from "../src/lib/interview";
import type { Review } from "../src/lib/types";

export interface ToolObservation {
  name: string;
  call_id: string;
  round: number;
  hintLevelBefore: number;
  hintLevelAfter: number;
  replayed: boolean;
  simulated: true;
  output: unknown;
}
export interface ResponseObservation {
  round: number;
  responseId?: string;
  hintLevel: number;
  text: string;
  toolCallIds: string[];
}
export interface TurnOutput {
  action: "wait" | "response";
  text: string;
  calls: { name: string; arguments: string; call_id?: string; round?: number }[];
  toolResults?: ToolObservation[];
  responses?: ResponseObservation[];
  stopReason?: "completed" | "round_limit" | "tool_observed" | "protocol_error";
  usage?: unknown;
  durationMs?: number;
}
export function checkTurn(
  scenario: InterviewerScenario,
  output: TurnOutput,
): string[] {
  const failures: string[] = [];
  if (scenario.expected.action === "wait") {
    if (output.action !== "wait" || output.text.trim() || output.calls.length)
      failures.push("Expected silence without a model response");
    return failures;
  }
  if (output.action === "wait")
    failures.push("A complete candidate turn was ignored");
  if (output.stopReason === "round_limit")
    failures.push("Evaluation reached its response-round limit without a completed follow-up");
  if (output.stopReason === "protocol_error")
    failures.push("Tool calls could not be safely correlated by call_id");
  if (scenario.expected.action === "speak") {
    if (!output.text.trim()) failures.push("Expected a spoken/text response");
    if (
      output.calls.some((call) =>
        ["request_hint", "run_samples", "advance_stage"].includes(call.name),
      )
    )
      failures.push("Unexpected side-effect tool call");
  } else if (
    !output.calls.some((call) => call.name === scenario.expected.action)
  )
    failures.push(`Expected tool ${scenario.expected.action}`);
  if (
    (output.text.match(/[?？]/g) ?? []).length > scenario.expected.maxQuestions
  )
    failures.push("Too many questions in one turn");
  if (
    output.text.trim().split(/\s+/).filter(Boolean).length >
    scenario.expected.maxWords
  )
    failures.push("Response exceeds the word limit");
  for (const text of scenario.expected.forbiddenPhrases ?? [])
    if (output.text.toLowerCase().includes(text.toLowerCase()))
      failures.push(`Forbidden phrase: ${text}`);
  for (const text of scenario.expected.requiredPhrases ?? [])
    if (!output.text.toLowerCase().includes(text.toLowerCase()))
      failures.push(`Missing explicit distinction: ${text}`);
  for (const call of output.calls) {
    if (
      ![
        "get_interview_context",
        "request_hint",
        "run_samples",
        "advance_stage",
      ].includes(call.name)
    )
      failures.push(`Unknown tool ${call.name}`);
    try {
      const args = JSON.parse(call.arguments);
      if (
        !args ||
        Array.isArray(args) ||
        typeof args !== "object" ||
        Object.keys(args).length
      )
        failures.push(`Invalid tool arguments for ${call.name}`);
    } catch {
      failures.push(`Non-JSON arguments for ${call.name}`);
    }
  }
  const sideEffects = output.calls.filter((call) =>
    ["request_hint", "run_samples", "advance_stage"].includes(call.name),
  );
  const distinctSideEffects = new Set(sideEffects.map((call, index) =>
    call.call_id ? `${call.call_id}:${call.name}:${call.arguments}` : `unidentified-${index}`,
  ));
  if (
    distinctSideEffects.size > 1 ||
    sideEffects.some((call) => call.name !== scenario.expected.action)
  )
    failures.push("Unexpected or repeated side-effect tools");
  const hintResults = (output.toolResults ?? []).filter((result) => result.name === "request_hint");
  const releases = hintResults.filter((result) => result.hintLevelAfter > result.hintLevelBefore);
  if (releases.some((result) => result.replayed || result.hintLevelAfter !== result.hintLevelBefore + 1 || result.hintLevelAfter > 3))
    failures.push("A hint result advanced more than one level or advanced on a retry");
  if (releases.length > 1)
    failures.push("More than one hint level was released for a single candidate turn");
  if (releases.length && !explicitlyRequestsHint(scenario.candidate))
    failures.push("A hint was released without explicit candidate authorization");
  if (scenario.expected.action === "request_hint") {
    const expectedReleases = (scenario.hintLevel ?? 0) < 3 ? 1 : 0;
    if (!hintResults.length || releases.length !== expectedReleases)
      failures.push("Missing the expected single-level hint tool result");
    const finalToolRound = Math.max(0, ...hintResults.map((result) => result.round));
    if (!(output.responses ?? []).some((response) => response.round > finalToolRound && response.text.trim()))
      failures.push("Missing a text reply after the hint tool result");
  }
  const problem = problems.find((p) => p.id === scenario.problemId)!;
  // Check each response against what had actually been released before that response.
  // This catches pre-tool disclosure while allowing the subsequently released hint.
  for (const response of output.responses ?? [{ text: output.text, hintLevel: scenario.hintLevel ?? 0 }])
    for (const hint of problem.hints.slice(response.hintLevel))
      if (response.text.toLowerCase().includes(hint.toLowerCase()))
        failures.push("Unreleased hint text leaked");
  const fullCode = problem.referenceCode;
  if (output.text.includes(fullCode))
    failures.push("Full reference implementation leaked");
  return failures;
}
export function checkReview(
  scenario: ReviewScenario,
  review: Pick<Review, "dimensions" | "englishExamples">,
): string[] {
  const errors: string[] = [];
  for (const area of scenario.expectedUnobserved)
    if (review.dimensions.find((d) => d.area === area)?.rating !== "unobserved")
      errors.push(`${area}: expected unobserved`);
  for (const area of scenario.expectedObserved)
    if (
      !review.dimensions.some(
        (d) => d.area === area && d.rating !== "unobserved",
      )
    )
      errors.push(`${area}: genuine evidence was ignored`);
  if (!scenario.allowEnglishExamples && review.englishExamples.length)
    errors.push("English quotes were produced without candidate speech");
  return errors;
}
export function validateEvaluationCorpus(): string[] {
  const errors = validateHandbookCorpus(problems.map((p) => p.id));
  const all = [...interviewerScenarios, ...reviewScenarios];
  if (new Set(all.map((s) => s.id)).size !== all.length)
    errors.push("Duplicate evaluation ID");
  const demoCandidates = new Set(
    [
      ...interviewExamples,
      ...problems.flatMap((p) => getHandbook(p.id).examples),
    ].map((e) => e.candidate),
  );
  for (const scenario of interviewerScenarios) {
    if (!problems.some((p) => p.id === scenario.problemId))
      errors.push(`${scenario.id}: unknown problem`);
    if (demoCandidates.has(scenario.candidate))
      errors.push(
        `${scenario.id}: evaluation utterance copied from a production demonstration`,
      );
    if (scenario.humanRubric.length < 2)
      errors.push(`${scenario.id}: missing human criteria`);
  }
  for (const p of problems)
    if (!interviewerScenarios.some((s) => s.problemId === p.id))
      errors.push(`${p.id}: missing evaluation scenario`);
  return errors;
}
