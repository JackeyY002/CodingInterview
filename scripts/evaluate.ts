import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { parseEnv } from "node:util";
import { createHash } from "node:crypto";
import { interviewerScenarios } from "../evals/scenarios";
import { reviewScenarios } from "../evals/review-scenarios";
import {
  checkTurn,
  validateEvaluationCorpus,
} from "../evals/checks";
import { runRealtimeScenario, scenarioSession } from "../evals/run-realtime";
import { buildReviewRequest } from "../src/lib/review";
import { evaluateReviewScenario } from "../evals/review-result";
import { saveEvaluationReport } from "../evals/artifacts";
import type { ReviewFailureStage, ReviewObservation } from "../src/lib/review-observation";
import { interviewerInstructions } from "../src/lib/interviewer";
import { getProblem, problems } from "../src/lib/problems";
import { HANDBOOK_VERSION, PROMPT_VERSION } from "../src/lib/handbooks";
import { OpenAIServiceError } from "../src/lib/openai-errors";

interface Result {
  id: string;
  suite: string;
  split: string;
  status: "not_run" | "checks_passed" | "checks_failed" | "provider_error" | "assessment_error";
  modelCalled: boolean;
  failures: string[];
  humanReview: {
    status: "pending";
    criteria: string[];
    verdict: "";
    notes: "";
  };
  output?: unknown;
  usage?: unknown;
  durationMs?: number;
  promptHash?: string;
  evidenceCorrections?: unknown[];
  reviewObservation?: ReviewObservation;
  failureStage?: ReviewFailureStage;
}
const hash = (value: unknown) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");

async function main() {
  const args = process.argv.slice(2);
  const value = (key: string) => {
    const index = args.indexOf(key);
    if (index < 0) return undefined;
    if (!args[index + 1] || args[index + 1].startsWith("--"))
      throw new Error(`${key} requires a value`);
    return args[index + 1];
  };
  const live = args.includes("--live"),
    suite = value("--suite") ?? "all",
    split = value("--split") ?? "all",
    id = value("--id");
  const limit = Number(value("--limit") ?? (live ? "5" : "1000"));
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--live") continue;
    if (
      ["--suite", "--split", "--id", "--limit", "--baseline"].includes(args[i])
    ) {
      i++;
      continue;
    }
    throw new Error(`Unknown argument: ${args[i]}`);
  }
  if (
    !["all", "interviewer", "review"].includes(suite) ||
    !["all", "development", "holdout"].includes(split) ||
    !Number.isInteger(limit) ||
    limit < 1
  )
    throw new Error("Invalid suite, split, or limit");
  // Fixture validation needs neither credentials nor the local credentials file.
  if (live) {
    try {
      const config = parseEnv(readFileSync(resolve(".env.local"), "utf8"));
      for (const name of ["OPENAI_REALTIME_MODEL", "OPENAI_TRANSCRIPTION_MODEL", "OPENAI_REVIEW_MODEL"])
        if (config[name]?.trim()) process.env[name] = config[name].trim();
    } catch { /* Environment variables also work. */ }
  }
  const errors = validateEvaluationCorpus();
  if (errors.length) throw new Error(errors.join("\n"));
  const selected = [
    ...interviewerScenarios.map((s) => ({ suite: "interviewer", scenario: s })),
    ...reviewScenarios.map((s) => ({ suite: "review", scenario: s })),
  ]
    .filter(
      (row) =>
        (suite === "all" || row.suite === suite) &&
        (split === "all" || row.scenario.split === split) &&
        (!id || row.scenario.id === id),
    )
    .slice(0, limit);
  if (!selected.length) throw new Error("No scenarios matched");
  const runId = new Date().toISOString().replace(/[:.]/g, "-");
  const folder = resolve("data/evaluations", runId);
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  const results: Result[] = [];
  const report = {
    runId,
    mode: live ? "live" : "fixture-validation",
    modelConfigSource: live ? "local-file-or-environment" : "environment-or-defaults; local file not read",
    handbookVersion: HANDBOOK_VERSION,
    promptVersion: PROMPT_VERSION,
    models: {
      interviewer: process.env.OPENAI_REALTIME_MODEL || "gpt-realtime-2.1",
      review: process.env.OPENAI_REVIEW_MODEL || "gpt-6.3-astra",
    },
    corpusHash: hash({ interviewerScenarios, reviewScenarios }),
    limitations: [
      "Automated checks are guardrails, not a certificate of interview quality.",
      "Realtime evaluation uses text turns; it does not measure microphone, VAD, barge-in, WebRTC, or audio latency.",
      "Review run records are labeled synthetic fixtures, not new Java executions or real candidate interviews.",
      "Human review remains pending until a reviewer assesses each generated response.",
    ],
    results,
  };
  const save = () => saveEvaluationReport(folder, report);
  let stopped = false;
  for (const row of selected) {
    const scenario = row.scenario;
    const result: Result = {
      id: scenario.id,
      suite: row.suite,
      split: scenario.split,
      status: "not_run",
      modelCalled: false,
      failures: [],
      humanReview: {
        status: "pending",
        criteria: scenario.humanRubric,
        verdict: "",
        notes: "",
      },
    };
    results.push(result);
    if (live && !stopped) {
      try {
        const start = Date.now();
        if (row.suite === "interviewer") {
          const fixture = interviewerScenarios.find(
            (s) => s.id === scenario.id,
          )!;
          result.promptHash = hash(
            interviewerInstructions(
              scenarioSession(fixture),
              getProblem(fixture.problemId),
            ),
          );
          const output = await runRealtimeScenario(fixture);
          result.modelCalled = output.action !== "wait";
          result.output = output;
          result.usage = output.usage;
          result.failures = checkTurn(fixture, output);
        } else {
          const fixture = reviewScenarios.find((s) => s.id === scenario.id)!;
          result.promptHash = hash(buildReviewRequest(fixture.input).body);
          Object.assign(result, await evaluateReviewScenario(fixture));
          if (result.status === "provider_error" || result.status === "assessment_error") {
            stopped = true;
            process.exitCode = result.status === "provider_error" ? 2 : 1;
          }
        }
        result.durationMs = Date.now() - start;
        if (!stopped)
          result.status = result.failures.length ? "checks_failed" : "checks_passed";
      } catch (error) {
        result.modelCalled = true;
        result.status = "provider_error";
        result.failures = [
          error instanceof OpenAIServiceError
            ? `${error.code}: ${error.message}`
            : error instanceof Error
              ? error.message
              : "Evaluation request failed",
        ];
        // Stop after an API failure. Never turn a quota outage into repeated calls.
        stopped = true;
        process.exitCode = 2;
      }
      console.log(`${result.id}: ${result.status}`);
    }
    save();
  }
  const baselinePath = value("--baseline");
  if (baselinePath) {
    const baseline = JSON.parse(
      readFileSync(resolve(baselinePath), "utf8"),
    ) as { corpusHash?: string; results: Result[] };
    writeFileSync(
      join(folder, "comparison.json"),
      JSON.stringify(
        {
          sameCorpus: baseline.corpusHash === report.corpusHash,
          rows: results.map((result) => ({
            id: result.id,
            before:
              baseline.results.find((r) => r.id === result.id)?.status ??
              "absent",
            after: result.status,
          })),
          note: "Compare paired cases and human judgments; a rule pass alone does not establish better interview quality.",
        },
        null,
        2,
      ),
      { mode: 0o600 },
    );
  }
  const markdown = [
    `# Interview quality review · ${runId}`,
    `Mode: ${report.mode}`,
    `Handbook: ${HANDBOOK_VERSION}; prompt: ${PROMPT_VERSION}`,
    "These are authored evaluation fixtures, not candidate interviews. Record a human verdict only after reading the actual output.",
  ];
  for (const result of results) {
    markdown.push(
      `\n## ${result.id}`,
      `Suite: ${result.suite}; split: ${result.split}; automated status: ${result.status}`,
      `Model called: ${result.modelCalled}`,
      `\nHuman verdict: UNREVIEWED\n\nReviewer: ______  Notes: ______`,
      ...result.humanReview.criteria.map((c) => `- [ ] ${c}`),
      `\nActual output:\n\n\`\`\`json\n${JSON.stringify(result.output ?? null, null, 2)}\n\`\`\``,
    );
    if (result.reviewObservation)
      markdown.push(
        `\nBusiness output observation (original, final, changes, failure stage):\n\n\`\`\`json\n${JSON.stringify(result.reviewObservation, null, 2)}\n\`\`\``,
      );
    if (result.failures.length)
      markdown.push(
        "\nAutomatic findings:",
        ...result.failures.map((f) => `- ${f}`),
      );
    if (result.evidenceCorrections?.length)
      markdown.push(
        `\nEvidence guard corrections:\n\n\`\`\`json\n${JSON.stringify(result.evidenceCorrections, null, 2)}\n\`\`\``,
      );
  }
  writeFileSync(join(folder, "human-review.md"), markdown.join("\n\n"), {
    mode: 0o600,
  });
  const counts = {
    problems: problems.length,
    interviewerScenarios: interviewerScenarios.length,
    reviewScenarios: reviewScenarios.length,
    selected: results.length,
    checksPassed: results.filter((r) => r.status === "checks_passed").length,
    checksFailed: results.filter((r) => r.status === "checks_failed").length,
    providerErrors: results.filter((r) => r.status === "provider_error").length,
    assessmentErrors: results.filter((r) => r.status === "assessment_error").length,
    notRun: results.filter((r) => r.status === "not_run").length,
  };
  console.log(
    JSON.stringify({
      mode: report.mode,
      ...counts,
      report: join(folder, "report.json"),
      humanReview: join(folder, "human-review.md"),
    }),
  );
  if (!live)
    console.log(
      "Fixture validation only. No API calls were made and model quality was not assessed.",
    );
  if (results.some((r) => r.status === "checks_failed") && !process.exitCode)
    process.exitCode = 1;
}
main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Evaluation failed");
  process.exitCode = 1;
});
