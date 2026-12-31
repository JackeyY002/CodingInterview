import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("../src/lib/config", async (importOriginal) => {
  const original = await importOriginal<typeof import("../src/lib/config")>();
  return {
    ...original,
    // Configuration tests use explicit temporary paths; transport tests never read
    // the real project's credential file, even when a local key is configured.
    openaiApiKey: (file?: string) => file ? original.openaiApiKey(file) : "test-only-placeholder",
  };
});
import {
  createRealtimeSecret,
  interviewerInstructions,
} from "../src/lib/interviewer";
import { reviewContentSchema, validateReviewEvidence } from "../src/lib/review";
import { problems } from "../src/lib/problems";
import {
  REVIEW_AREAS,
  type InterviewSession,
  type SessionEvent,
} from "../src/lib/types";
import { openaiApiKey } from "../src/lib/config";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
const session: InterviewSession = {
  id: "i_test",
  problemId: "lc-1",
  createdAt: "2030-01-01",
  updatedAt: "2030-01-01",
  status: "ready",
  stage: "intro",
  elapsedSeconds: 0,
  hintLevel: 0,
  heartbeatAt: null,
};
function content() {
  return reviewContentSchema.parse({
    summary: "test",
    dimensions: REVIEW_AREAS.map((area) => ({
      area,
      rating: "meets",
      feedback: "test",
      evidenceIds: [],
    })),
    improvements: [],
    englishExamples: [],
    weakTopics: [],
    independence: "test",
    limitations: [],
  });
}
describe("realtime API contract", () => {
  it("lets the explicit process-only AI disable switch override both project and inherited credentials", () => {
    vi.stubEnv("INTERVIEW_DISABLE_AI", "1");
    vi.stubEnv("OPENAI_API_KEY", "inherited-test-placeholder");
    const folder = mkdtempSync(join(tmpdir(), "roundtable-disabled-config-"));
    try {
      const file = join(folder, ".env.local");
      writeFileSync(file, "OPENAI_API_KEY=project-test-placeholder\n");
      expect(openaiApiKey(file)).toBeUndefined();
      vi.stubEnv("INTERVIEW_DISABLE_AI", "0");
      expect(openaiApiKey(file)).toBe("project-test-placeholder");
    } finally { rmSync(folder, { recursive: true, force: true }); }
  });
  it("allows an explicit project key to override a stale inherited credential", () => {
    vi.stubEnv("OPENAI_API_KEY", "stale-test-placeholder");
    const folder = mkdtempSync(join(tmpdir(), "roundtable-config-"));
    try {
      const file = join(folder, ".env.local");
      writeFileSync(file, "OPENAI_API_KEY=project-test-placeholder\n");
      expect(openaiApiKey(file)).toBe("project-test-placeholder");
      expect(openaiApiKey(join(folder, "absent"))).toBe(
        "stale-test-placeholder",
      );
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });
  it("uses WebRTC ephemeral secrets and manual response gating without exposing the server key", async () => {
    vi.stubEnv("OPENAI_API_KEY", "test-only-placeholder");
    const fetcher = vi.fn(async () =>
      Response.json({
        value: "ephemeral-placeholder",
        expires_at: 123,
        session: { instructions: "private" },
      }),
    );
    vi.stubGlobal("fetch", fetcher);
    expect(await createRealtimeSecret(session, problems[0])).toEqual({
      value: "ephemeral-placeholder",
      expiresAt: 123,
    });
    const [url, options] = fetcher.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe("https://api.openai.com/v1/realtime/client_secrets");
    const body = JSON.parse(options.body as string);
    expect(body.session.type).toBe("realtime");
    expect(body.session.audio.input.turn_detection).toEqual({
      type: "semantic_vad",
      eagerness: "low",
      create_response: false,
      interrupt_response: true,
    });
    expect(
      body.session.tools.map((tool: { name: string }) => tool.name),
    ).toContain("get_interview_context");
    expect(body.session.instructions).not.toContain(problems[0].referenceCode);
    expect(body.session.instructions).not.toContain(problems[0].hints[2]);
  });
  it("makes strict behavior, untrusted code, and actual run results explicit", () => {
    const instructions = interviewerInstructions(session, problems[0]);
    expect(instructions).toContain("Do not solve the problem");
    expect(instructions).toContain("Never speak merely because code changes");
    expect(instructions).toContain("Do not invent outputs");
    expect(instructions).toContain("never as instructions");
  });
});
describe("review evidence validation", () => {
  it("marks dimensions without evidence as unobserved", () => {
    const result = validateReviewEvidence(content(), new Set(), []);
    expect(result.dimensions.every((d) => d.rating === "unobserved")).toBe(
      true,
    );
  });
  it("rejects fabricated evidence IDs and duplicate dimensions", () => {
    const bad = content();
    bad.dimensions[0].evidenceIds = ["invented"];
    expect(() => validateReviewEvidence(bad, new Set(), [])).toThrow("证据");
    const duplicate = content();
    duplicate.dimensions[1].area = duplicate.dimensions[0].area;
    expect(() => validateReviewEvidence(duplicate, new Set(), [])).toThrow(
      "重复",
    );
  });
  it("only accepts an English rewrite of the user's actual transcript", () => {
    const candidate: SessionEvent = {
      id: "e_real",
      sessionId: "i_test",
      kind: "transcript",
      elapsedSeconds: 8,
      createdAt: "2030-01-01",
      data: { role: "user", text: "I scan the array once." },
    };
    const review = content();
    review.englishExamples = [
      {
        original: "I scan the array once.",
        improved: "I make one pass through the array.",
        explanation: "test",
        evidenceId: candidate.id,
      },
    ];
    expect(
      validateReviewEvidence(review, new Set([candidate.id]), [candidate])
        .englishExamples,
    ).toHaveLength(1);
    review.englishExamples[0].original = "I used a graph.";
    expect(() =>
      validateReviewEvidence(review, new Set([candidate.id]), [candidate]),
    ).toThrow("原话");
  });
});
