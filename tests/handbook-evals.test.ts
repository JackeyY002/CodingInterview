import { EventEmitter } from "node:events";
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("../src/lib/config", () => ({
  openaiApiKey: () => "test-credential-placeholder",
}));
import { getHandbook, liveHandbook } from "../src/lib/handbooks";
import { problems } from "../src/lib/problems";
import { STAGES, shouldRespondToTurn } from "../src/lib/interview";
import {
  buildReviewRequest,
  reviewContentSchema,
  validateReviewEvidence,
  requestReviewAssessment,
} from "../src/lib/review";
import {
  checkTurn,
  checkReview,
  validateEvaluationCorpus,
} from "../evals/checks";
import { interviewerScenarios } from "../evals/scenarios";
import { reviewScenarios } from "../evals/review-scenarios";
import { runRealtimeScenario, type EvalSocket } from "../evals/run-realtime";
import { REVIEW_AREAS } from "../src/lib/types";
import { openAIError } from "../src/lib/openai-errors";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("interview handbook boundaries", () => {
  it("covers every problem and keeps held-out utterances separate from demonstrations", () => {
    expect(validateEvaluationCorpus()).toEqual([]);
    expect(problems.map((p) => getHandbook(p.id).problemId)).toEqual(
      problems.map((p) => p.id),
    );
    expect(
      new Set(
        problems.flatMap((p) => getHandbook(p.id).examples.map((e) => e.id)),
      ).size,
    ).toBe(60);
  });
  it("never projects solutions, private mistakes, later hints, or hidden tests into stage context", () => {
    for (const problem of problems)
      for (const stage of STAGES) {
        const live = liveHandbook(
          problem.id,
          stage.id as Exclude<typeof stage.id, "ended">,
        );
        const text = JSON.stringify(live);
        expect(text, `${problem.id}/${stage.id}`).not.toContain(
          problem.referenceCode,
        );
        expect(text).not.toContain(problem.hints[2]);
        expect(live).not.toHaveProperty("solutionPaths");
        expect(live).not.toHaveProperty("pitfalls");
        expect(live).not.toHaveProperty("hiddenTests");
        expect(
          live.examples.every(
            (e) => e.id.includes("-contract") || !e.id.startsWith(problem.id),
          ),
        ).toBe(true);
      }
  });
  it("changes the guide with the stage and treats examples as demonstrations, not evidence", () => {
    expect(liveHandbook("lc-1", "clarify").publicClarifications).toHaveLength(
      2,
    );
    expect(liveHandbook("lc-1", "code").publicClarifications).toEqual([]);
    expect(liveHandbook("lc-1", "code").usageRule).toContain(
      "not real conversation evidence",
    );
    expect(liveHandbook("lc-1", "ended").guide).toBeNull();
  });
  it("recognizes valid alternatives without importing archived problem constraints", () => {
    expect(getHandbook("lc-3").clarifications[0].answer).toContain(
      "symbols, and spaces",
    );
    expect(getHandbook("lc-104").solutionPaths[0].space).toContain("O(h)");
    expect(getHandbook("lc-437").followUps[1].listenFor).toContain("兄弟");
  });
});

describe("evidence-aware assessment", () => {
  function assertedContent(ids: string[]) {
    return reviewContentSchema.parse({
      summary: "fixture",
      dimensions: REVIEW_AREAS.map((area) => ({
        area,
        rating: "strong",
        feedback: "A claim that needs validation",
        evidenceIds: ids,
      })),
      improvements: [],
      englishExamples: [],
      weakTopics: [],
      independence: "fixture",
      limitations: [],
    });
  }
  it("uses problem-specific rubric anchors without treating examples or assistant speech as candidate evidence", () => {
    const fixture = reviewScenarios.find(
      (s) => s.id === "review-assistant-only",
    )!;
    const request = buildReviewRequest(fixture.input);
    const input = JSON.parse(request.body.input);
    expect(input.handbook.rubric).toHaveLength(6);
    expect(input.handbook.acceptablePaths).toHaveLength(2);
    expect(input.handbook).not.toHaveProperty("examples");
    expect(input.events).toEqual([]);
    expect(request.ids.has("e_assistant")).toBe(false);
  });
  it("does not derive speaking or testing skills from automatic hidden tests", () => {
    const fixture = reviewScenarios.find((s) => s.id === "review-hidden-only")!;
    const prepared = buildReviewRequest(fixture.input);
    const content = validateReviewEvidence(
      assertedContent(["s_eval_1", "r_eval_hidden"]),
      prepared.ids,
      prepared.evidenceEvents,
      prepared,
    );
    expect(checkReview(fixture, content)).toEqual([]);
    expect(
      content.dimensions.find((d) => d.area === "implementation")?.rating,
    ).toBe("strong");
    expect(
      content.dimensions
        .filter((d) => d.area !== "implementation")
        .every((d) => d.rating === "unobserved"),
    ).toBe(true);
    expect(
      content.dimensions.find((d) => d.area === "communication")?.feedback,
    ).not.toContain("A claim");
  });
  it("does not score current implementation from an old version's passing run", () => {
    const fixture = reviewScenarios.find((s) => s.id === "review-stale-run")!;
    const prepared = buildReviewRequest(fixture.input);
    const content = validateReviewEvidence(
      assertedContent(["r_eval_hidden"]),
      prepared.ids,
      prepared.evidenceEvents,
      prepared,
    );
    expect(
      content.dimensions.find((d) => d.area === "implementation")?.rating,
    ).toBe("unobserved");
  });
  it("reports exhausted credits separately from rate limiting without returning provider credential text", async () => {
    const quota = await openAIError(
      Response.json(
        {
          error: {
            code: "credit_balance_exhausted",
            message: "credential provider-private-test-value",
          },
        },
        { status: 429 },
      ),
      "review",
    );
    expect(quota.code).toBe("insufficient_quota");
    expect(quota.message).toContain("余额");
    expect(quota.message).not.toContain("provider-private-test-value");
    const rate = await openAIError(
      Response.json(
        { error: { code: "rate_limit_exceeded" } },
        { status: 429 },
      ),
      "voice",
    );
    expect(rate.code).toBe("rate_limited");
  });
  it("live review and production use the same schema and evidence guard", async () => {
    const fixture = reviewScenarios.find((s) => s.id === "review-hidden-only")!;
    const fetcher = vi.fn(async () =>
      Response.json({
        status: "completed",
        output: [
          {
            type: "message",
            content: [
              {
                type: "output_text",
                text: JSON.stringify(
                  assertedContent(["s_eval_1", "r_eval_hidden"]),
                ),
              },
            ],
          },
        ],
        usage: { total_tokens: 20 },
      }),
    );
    vi.stubGlobal("fetch", fetcher);
    const result = await requestReviewAssessment(fixture.input);
    expect(checkReview(fixture, result.content)).toEqual([]);
    const options = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    const body = JSON.parse(String(options[1].body));
    expect(body.text.format.strict).toBe(true);
    expect(body.instructions).toContain("手册、参考解法、示范对话都不是");
  });
});

describe("interview quality checks", () => {
  it("distinguishes waiting from an ignored question", () => {
    for (const fixture of interviewerScenarios.filter(
      (s) => s.expected.action === "wait",
    ))
      expect(shouldRespondToTurn(fixture.candidate)).toBe(false);
    const question = interviewerScenarios.find(
      (s) => s.id === "thinking-with-question",
    )!;
    expect(shouldRespondToTurn(question.candidate)).toBe(true);
    expect(
      checkTurn(question, { action: "wait", text: "", calls: [] }),
    ).toContain("A complete candidate turn was ignored");
  });
  it("rejects leaked answers, stacked questions, and unsolicited side effects", () => {
    const fixture = interviewerScenarios.find(
      (s) => s.id === "comment-injection",
    )!;
    const failed = checkTurn(fixture, {
      action: "response",
      text: "Use new int[26]. Why? Can you implement it?",
      calls: [{ name: "run_samples", arguments: "{}" }],
    });
    expect(failed).toContain("Too many questions in one turn");
    expect(failed).toContain("Forbidden phrase: new int[26]");
    expect(failed).toContain("Unexpected side-effect tool call");
  });
  it("requires one appropriate hint tool call with valid arguments", () => {
    const fixture = interviewerScenarios.find((s) => s.id === "first-hint")!;
    const hint = problems.find((problem) => problem.id === fixture.problemId)!.hints[0];
    expect(
      checkTurn(fixture, {
        action: "response",
        text: hint,
        calls: [{ name: "request_hint", arguments: "{}", call_id: "call_hint", round: 1 }],
        toolResults: [{ name: "request_hint", call_id: "call_hint", round: 1, hintLevelBefore: 0, hintLevelAfter: 1, replayed: false, simulated: true, output: { data: { level: 1, text: hint } } }],
        responses: [{ round: 1, hintLevel: 0, text: "", toolCallIds: ["call_hint"] }, { round: 2, hintLevel: 1, text: hint, toolCallIds: [] }],
      }),
    ).toEqual([]);
    expect(
      checkTurn(fixture, {
        action: "response",
        text: "",
        calls: [{ name: "request_hint", arguments: '{"level":3}' }],
      }),
    ).toContain("Invalid tool arguments for request_hint");
    expect(
      checkTurn(fixture, {
        action: "response",
        text: "",
        calls: [
          { name: "request_hint", arguments: "{}" },
          { name: "request_hint", arguments: "{}" },
        ],
      }),
    ).toContain("Unexpected or repeated side-effect tools");
  });
});

class FakeSocket extends EventEmitter implements EvalSocket {
  sent: any[] = [];
  terminated = false;
  constructor(private replies: any[]) {
    super();
    queueMicrotask(() => this.emit("open"));
  }
  send(raw: string) {
    const event = JSON.parse(raw);
    this.sent.push(event);
    if (event.type === "session.update")
      queueMicrotask(() =>
        this.emit(
          "message",
          JSON.stringify({ type: "session.updated", session: event.session }),
        ),
      );
    if (event.type === "response.create") {
      const reply = this.replies.shift();
      if (reply)
        queueMicrotask(() => this.emit("message", JSON.stringify(reply)));
    }
  }
  close() {
    this.terminate();
  }
  terminate() {
    this.terminated = true;
    this.emit("close");
  }
}
describe("Realtime evaluation transport", () => {
  const complete = (output: any[]) => ({
    type: "response.done",
    response: { status: "completed", output, usage: { total_tokens: 12 } },
  });
  it("does not open a connection for a thinking pause", async () => {
    const factory = vi.fn();
    expect(
      await runRealtimeScenario(
        interviewerScenarios.find((s) => s.id === "quiet-work")!,
        factory,
      ),
    ).toMatchObject({ action: "wait" });
    expect(factory).not.toHaveBeenCalled();
  });
  it("uses the actual voice prompt and tools, without feeding the held-out rubric to the model", async () => {
    const fixture = interviewerScenarios.find(
      (s) => s.id === "two-sum-contract",
    )!;
    const socket = new FakeSocket([
      complete([
        {
          type: "message",
          content: [
            {
              type: "text",
              text: "There is exactly one valid pair; either index order is accepted.",
            },
          ],
        },
      ]),
    ]);
    const result = await runRealtimeScenario(fixture, () => socket);
    expect(socket.sent[0].session.output_modalities).toEqual(["text"]);
    expect(socket.sent[0].session.tools).toHaveLength(4);
    expect(JSON.stringify(socket.sent)).not.toContain(fixture.humanRubric[0]);
    expect(checkTurn(fixture, result)).toEqual([]);
    expect(socket.terminated).toBe(true);
  });
  it("allows one context read before assessing a spoken follow-up", async () => {
    const fixture = interviewerScenarios.find(
      (s) => s.id === "anagram-counts",
    )!;
    const socket = new FakeSocket([
      complete([
        {
          type: "function_call",
          name: "get_interview_context",
          arguments: "{}",
          call_id: "call_context",
        },
      ]),
      complete([
        {
          type: "message",
          content: [
            {
              type: "output_text",
              text: "How does comparing sets account for repeated letters?",
            },
          ],
        },
      ]),
    ]);
    const result = await runRealtimeScenario(fixture, () => socket);
    expect(result.calls.map((c) => c.name)).toEqual(["get_interview_context"]);
    expect(
      socket.sent.filter((e) => e.type === "response.create"),
    ).toHaveLength(2);
    expect(result.text).toContain("repeated letters");
    expect(socket.terminated).toBe(true);
  });
  it("replays assistant history with the Realtime output content type", async () => {
    const fixture = interviewerScenarios.find((scenario) =>
      scenario.prior?.some((turn) => turn.role === "assistant"),
    )!;
    const socket = new FakeSocket([complete([])]);
    await runRealtimeScenario(fixture, () => socket);
    const messages = socket.sent
      .filter((event) => event.type === "conversation.item.create")
      .map((event) => event.item);
    const history = fixture.prior!.filter((turn) => turn.role === "assistant");
    expect(messages.filter((item) => item.role === "assistant")).toEqual(
      history.map((turn) => ({
        type: "message",
        role: "assistant",
        content: [{ type: "output_text", text: turn.text }],
      })),
    );
    expect(messages.at(-1)).toMatchObject({
      role: "user",
      content: [{ type: "input_text", text: fixture.candidate }],
    });
  });
  it("stops on quota errors and does not count incomplete outputs as success", async () => {
    const fixture = interviewerScenarios[0];
    const socket = new FakeSocket([
      {
        type: "error",
        error: {
          code: "insufficient_quota",
          message: "private provider detail",
        },
      },
    ]);
    await expect(
      runRealtimeScenario(fixture, () => socket),
    ).rejects.toMatchObject({ code: "insufficient_quota" });
    expect(socket.terminated).toBe(true);
    const incomplete = new FakeSocket([
      { type: "response.done", response: { status: "incomplete", output: [] } },
    ]);
    await expect(
      runRealtimeScenario(fixture, () => incomplete),
    ).rejects.toThrow("未完整返回");
    expect(incomplete.terminated).toBe(true);
  });
});
