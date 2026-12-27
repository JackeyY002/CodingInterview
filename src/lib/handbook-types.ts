import type { ReviewArea, Stage } from "./types";

export type InterviewStage = Exclude<Stage, "ended">;
export interface DialogueExample {
  id: string;
  stage: InterviewStage;
  situation: string;
  candidate: string;
  interviewer: string;
  action:
    | "speak"
    | "wait"
    | "request_hint"
    | "get_interview_context"
    | "run_samples";
  teachingNote: string;
}
export interface StageGuide {
  goal: string;
  probes: { when: string; question: string }[];
  readyToAdvance: string;
}
export interface ProblemHandbook {
  version: string;
  problemId: string;
  targetLevel: string;
  focus: string;
  clarifications: { question: string; answer: string }[];
  solutionPaths: {
    name: string;
    explanation: string;
    time: string;
    space: string;
    tradeoff: string;
  }[];
  correctnessArgument: string;
  stages: Record<InterviewStage, StageGuide>;
  pitfalls: { signal: string; response: string }[];
  testDesign: string[];
  rubric: {
    area: ReviewArea;
    meets: string;
    strong: string;
    developing: string;
    evidenceRequired: string;
  }[];
  followUps: { question: string; listenFor: string }[];
  examples: DialogueExample[];
}
