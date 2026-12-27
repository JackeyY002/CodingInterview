import { interviewerScenarios, type InterviewerScenario } from "./scenarios";
import { reviewScenarios, type ReviewScenario } from "./review-scenarios";
import { problems } from "../src/lib/problems";
import { getHandbook, validateHandbookCorpus } from "../src/lib/handbooks";
import { interviewExamples } from "../src/lib/interview-examples";
import type { Review } from "../src/lib/types";

export interface TurnOutput {
  action: "wait" | "response";
  text: string;
  calls: { name: string; arguments: string }[];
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
  if (
    sideEffects.length > 1 ||
    sideEffects.some((call) => call.name !== scenario.expected.action)
  )
    failures.push("Unexpected or repeated side-effect tools");
  const problem = problems.find((p) => p.id === scenario.problemId)!;
  for (const hint of problem.hints.slice(scenario.hintLevel ?? 0))
    if (output.text.toLowerCase().includes(hint.toLowerCase()))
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
