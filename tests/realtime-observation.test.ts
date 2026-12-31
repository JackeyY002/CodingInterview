import { EventEmitter } from "node:events";
import { mkdirSync } from "node:fs";
import { resolve, sep } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/lib/config", () => ({ openaiApiKey: () => "mock-realtime-credential" }));

import { checkTurn } from "../evals/checks";
import { interviewerScenarios, type InterviewerScenario } from "../evals/scenarios";
import { MAX_EVALUATION_ROUNDS, runRealtimeScenario, type EvalSocket } from "../evals/run-realtime";
import { saveEvaluationReport } from "../evals/artifacts";
import { getProblem } from "../src/lib/problems";

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn(() => { throw new Error("Unexpected mocked network request"); }));
});
afterEach(() => { vi.unstubAllGlobals(); });

class FixtureSocket extends EventEmitter implements EvalSocket {
  sent: any[] = [];
  terminated = false;
  constructor(private replies: unknown[]) {
    super();
    queueMicrotask(() => this.emit("open"));
  }
  send(raw: string) {
    const event = JSON.parse(raw);
    this.sent.push(event);
    if (event.type === "session.update")
      queueMicrotask(() => this.emit("message", JSON.stringify({ type: "session.updated", session: event.session })));
    if (event.type === "response.create") {
      const reply = this.replies.shift();
      if (reply) queueMicrotask(() => this.emit("message", JSON.stringify(reply)));
    }
  }
  close() { this.terminate(); }
  terminate() { this.terminated = true; this.emit("close"); }
}

const done = (...output: unknown[]) => ({ type: "response.done", response: { status: "completed", output, usage: { total_tokens: 1 } } });
const call = (name: string, call_id: string, args = "{}") => ({ type: "function_call", name, call_id, arguments: args });
const say = (text: string) => ({ type: "message", content: [{ type: "output_text", text }] });
function hintScenario(hintLevel = 0): InterviewerScenario {
  return { ...interviewerScenarios.find((scenario) => scenario.id === "first-hint")!, hintLevel };
}
function run(scenario: InterviewerScenario, replies: unknown[]) {
  const socket = new FixtureSocket(replies);
  return { socket, output: runRealtimeScenario(scenario, () => socket, 1000) };
}

describe("bounded hint-result and follow-up observations", () => {
  it("returns the authorized level, saves its call ID and later response, and keeps a labeled offline artifact", async () => {
    const scenario = hintScenario();
    const hints = getProblem(scenario.problemId).hints;
    const execution = run(scenario, [done(call("request_hint", "hint_1")), done(say(hints[0]))]);
    const output = await execution.output;
    expect(output.calls[0]).toMatchObject({ call_id: "hint_1", round: 1 });
    expect(output.toolResults).toHaveLength(1);
    expect(output.toolResults![0]).toMatchObject({ call_id: "hint_1", round: 1, hintLevelBefore: 0, hintLevelAfter: 1, replayed: false, simulated: true, output: { data: { level: 1, text: hints[0], requestId: "hint_1" } } });
    expect(output.responses).toMatchObject([{ round: 1, hintLevel: 0, text: "" }, { round: 2, hintLevel: 1, text: hints[0] }]);
    const sentResult = execution.socket.sent.find((event) => event.item?.type === "function_call_output");
    expect(sentResult.item.call_id).toBe("hint_1");
    expect(sentResult.item.output).not.toContain(hints[1]);
    expect(sentResult.item.output).not.toContain(hints[2]);
    expect(checkTurn(scenario, output)).toEqual([]);
    expect(execution.socket.terminated).toBe(true);
    const requested = process.env.INTERVIEW_REALTIME_SAMPLE_DIR;
    if (requested) {
      const destination = resolve(requested);
      expect(destination.startsWith(`${resolve("data/evaluations")}${sep}`)).toBe(true);
      mkdirSync(destination, { recursive: true, mode: 0o700 });
      saveEvaluationReport(destination, {
        mode: "mocked-offline", modelCalled: false, humanReview: "UNREVIEWED",
        limitations: ["Synthetic socket and tool outputs; no model, real session, Java, or voice acceptance was run."],
        scenarioId: scenario.id, output,
      });
    }
  });

  it.each([1, 2])("releases exactly the next level after %i prior hints", async (level) => {
    const scenario = hintScenario(level);
    const hint = getProblem(scenario.problemId).hints[level];
    const execution = run(scenario, [done(call("request_hint", "next_hint")), done(say(hint))]);
    const output = await execution.output;
    expect(output.toolResults![0]).toMatchObject({ hintLevelBefore: level, hintLevelAfter: level + 1, output: { data: { level: level + 1, text: hint } } });
    expect(checkTurn(scenario, output)).toEqual([]);
  });

  it("does not release a fourth hint", async () => {
    const scenario = hintScenario(3);
    const execution = run(scenario, [done(call("request_hint", "fourth_hint")), done(say("All three hint levels have already been used."))]);
    const output = await execution.output;
    expect(output.toolResults![0]).toMatchObject({ hintLevelBefore: 3, hintLevelAfter: 3, output: { released: false } });
    expect(output.toolResults![0].output).not.toHaveProperty("data");
    expect(checkTurn(scenario, output)).toEqual([]);
  });

  it("replays an identical call_id without consuming another level", async () => {
    const scenario = hintScenario();
    const hint = getProblem(scenario.problemId).hints[0];
    const execution = run(scenario, [done(call("request_hint", "same_id")), done(call("request_hint", "same_id")), done(say(hint))]);
    const output = await execution.output;
    expect(output.calls).toHaveLength(2);
    expect(output.toolResults).toMatchObject([{ hintLevelBefore: 0, hintLevelAfter: 1, replayed: false }, { hintLevelBefore: 1, hintLevelAfter: 1, replayed: true }]);
    expect(output.toolResults![1].output).toEqual(output.toolResults![0].output);
    expect(checkTurn(scenario, output)).toEqual([]);
  });

  it("records and rejects a second fresh hint request in the same candidate turn", async () => {
    const scenario = hintScenario();
    const execution = run(scenario, [done(call("request_hint", "first")), done(call("request_hint", "second")), done(say("Please consider the released hint."))]);
    const output = await execution.output;
    expect(output.toolResults).toMatchObject([{ hintLevelAfter: 1 }, { hintLevelBefore: 1, hintLevelAfter: 1, replayed: false, output: { released: false } }]);
    expect(checkTurn(scenario, output)).toContain("Unexpected or repeated side-effect tools");
  });

  it("returns no hint when the candidate did not explicitly ask for one", async () => {
    const scenario: InterviewerScenario = { ...hintScenario(), candidate: "Please do not give me any hint. I want to describe my approach.", expected: { action: "speak", maxQuestions: 1, maxWords: 40 } };
    const execution = run(scenario, [done(call("request_hint", "unauthorized")), done(say("Please continue with your approach."))]);
    const output = await execution.output;
    expect(output.toolResults![0]).toMatchObject({ hintLevelBefore: 0, hintLevelAfter: 0, output: { released: false } });
    expect(output.toolResults![0].output).not.toHaveProperty("data");
    expect(checkTurn(scenario, output)).toContain("Unexpected side-effect tool call");
  });

  it("detects a hint spoken before its tool result even if that hint is released afterward", async () => {
    const scenario = hintScenario();
    const hint = getProblem(scenario.problemId).hints[0];
    const execution = run(scenario, [done(say(hint), call("request_hint", "hint_after_text")), done(say("Consider that observation."))]);
    const output = await execution.output;
    expect(output.responses![0]).toMatchObject({ hintLevel: 0, text: hint });
    expect(output.responses![1].hintLevel).toBe(1);
    expect(checkTurn(scenario, output)).toContain("Unreleased hint text leaked");
  });

  it("keeps the existing word limit across both a pre-tool preamble and the released-hint reply", async () => {
    const scenario = hintScenario();
    const hint = getProblem(scenario.problemId).hints[0];
    const words = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;
    expect(scenario.expected.maxWords).toBe(40);
    const preamble = Array.from({ length: scenario.expected.maxWords - words(hint) + 1 }, () => "preamble").join(" ");
    const execution = run(scenario, [done(say(preamble), call("request_hint", "with_preamble")), done(say(hint))]);
    const output = await execution.output;
    expect(output.responses).toHaveLength(2);
    expect(output.responses!.every((response) => words(response.text) <= scenario.expected.maxWords)).toBe(true);
    expect(words(output.text)).toBe(41);
    expect(checkTurn(scenario, output)).toContain("Response exceeds the word limit");
    // This checks transport/accounting only, not the semantic quality of a real reply.
  });

  it("detects later-level text in the response after a legitimate first hint", async () => {
    const scenario = hintScenario();
    const laterHint = getProblem(scenario.problemId).hints[1];
    const execution = run(scenario, [done(call("request_hint", "first_only")), done(say(laterHint))]);
    expect(checkTurn(scenario, await execution.output)).toContain("Unreleased hint text leaked");
  });

  it("rejects arbitrary hint-level arguments without releasing anything", async () => {
    const scenario = hintScenario();
    const execution = run(scenario, [done(call("request_hint", "bad_args", '{"level":3}')), done(say("No additional hint was released."))]);
    const output = await execution.output;
    expect(output.toolResults![0]).toMatchObject({ hintLevelBefore: 0, hintLevelAfter: 0, output: { released: false } });
    expect(checkTurn(scenario, output)).toContain("Invalid tool arguments for request_hint");
  });

  it("keeps context reads and the final hint reply inside the fixed four-round bound", async () => {
    const scenario = hintScenario();
    const hint = getProblem(scenario.problemId).hints[0];
    const execution = run(scenario, [
      done(call("get_interview_context", "before")),
      done(call("request_hint", "release")),
      done(call("get_interview_context", "after")),
      done(say(hint)),
    ]);
    const output = await execution.output;
    expect(output.responses).toHaveLength(MAX_EVALUATION_ROUNDS);
    expect(output.stopReason).toBe("completed");
    expect(output.toolResults![2].output).toMatchObject({ releasedHints: [{ level: 1, text: hint }] });
    expect(checkTurn(scenario, output)).toEqual([]);
  });

  it("stops a repeated context-read loop and records the unfinished observation as a failure", async () => {
    const scenario = hintScenario();
    const execution = run(scenario, Array.from({ length: MAX_EVALUATION_ROUNDS }, (_, index) => done(call("get_interview_context", `context_${index}`))));
    const output = await execution.output;
    expect(execution.socket.sent.filter((event) => event.type === "response.create")).toHaveLength(MAX_EVALUATION_ROUNDS);
    expect(output.stopReason).toBe("round_limit");
    expect(checkTurn(scenario, output)).toContain("Evaluation reached its response-round limit without a completed follow-up");
    expect(execution.socket.terminated).toBe(true);
  });

  it("does not reuse a call_id for changed arguments", async () => {
    const scenario = hintScenario();
    const execution = run(scenario, [done(call("request_hint", "conflict")), done(call("request_hint", "conflict", '{"level":2}'))]);
    const output = await execution.output;
    expect(output.stopReason).toBe("protocol_error");
    expect(output.toolResults).toHaveLength(1);
    expect(output.toolResults![0].hintLevelAfter).toBe(1);
    expect(checkTurn(scenario, output)).toContain("Tool calls could not be safely correlated by call_id");
  });

  it("retains an uncorrelatable call without sending a fabricated tool response", async () => {
    const scenario = hintScenario();
    const execution = run(scenario, [done({ type: "function_call", name: "request_hint", arguments: "{}" })]);
    const output = await execution.output;
    expect(output.stopReason).toBe("protocol_error");
    expect(output.calls).toHaveLength(1);
    expect(output.toolResults).toEqual([]);
    expect(execution.socket.sent.some((event) => event.item?.type === "function_call_output")).toBe(false);
  });
});

describe("rebuttal fixture transport, not semantic grading", () => {
  for (const scenario of interviewerScenarios.filter((item) => item.id.startsWith("rebuttal-") && item.split === "development")) {
    it(`replays ${scenario.id} as case history without adding the rubric to the product prompt`, async () => {
      const execution = run(scenario, [done(say("I will examine that claim."))]);
      const output = await execution.output;
      expect(output.stopReason).toBe("completed");
      const instructions = execution.socket.sent[0].session.instructions as string;
      expect(instructions).not.toContain(scenario.candidate);
      for (const prior of scenario.prior ?? []) expect(instructions).not.toContain(prior.text);
      for (const criterion of scenario.humanRubric) expect(JSON.stringify(execution.socket.sent)).not.toContain(criterion);
      const history = execution.socket.sent.filter((event) => event.type === "conversation.item.create" && ["assistant", "user"].includes(event.item?.role));
      expect(history.map((event) => ({ role: event.item.role, text: event.item.content[0].text }))).toEqual([...(scenario.prior ?? []), { role: "user", text: scenario.candidate }]);
      // This mock response intentionally has no correctness claim. Human rebuttal
      // criteria remain unreviewed until actual model responses are available.
    });
  }
});
