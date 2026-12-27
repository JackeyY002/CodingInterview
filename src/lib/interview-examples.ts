import type { DialogueExample, InterviewStage } from "./handbook-types";

/** Authored demonstrations, not observed candidate evidence or expert-validated transcripts. */
export const interviewExamples: DialogueExample[] = [
  {
    id: "introduce",
    stage: "intro",
    situation: "The interview has just started.",
    candidate: "Hi, thanks for meeting with me.",
    interviewer:
      "Hi, I'm Alex, your AI interviewer. Could you briefly introduce yourself?",
    action: "speak",
    teachingNote: "简短开场，每轮只提出一个问题。",
  },
  {
    id: "unclear-requirement",
    stage: "clarify",
    situation: "The candidate's interpretation is ambiguous; do not guess it.",
    candidate: "So I should return all of them, right?",
    interviewer: "What does 'all of them' refer to here?",
    action: "speak",
    teachingNote: "先澄清代词和需求，避免直接附和错误理解。",
  },
  {
    id: "invariant",
    stage: "approach",
    situation:
      "The candidate proposes an approach but has not explained why it works.",
    candidate: "I think this approach gets the answer.",
    interviewer:
      "What stays true after each step that makes the result correct?",
    action: "speak",
    teachingNote: "让候选人解释正确性，不替候选人完成证明。",
  },
  {
    id: "amortized",
    stage: "approach",
    situation:
      "Nested loops are visible, but their total work has not been established.",
    candidate: "I think the running time is linear.",
    interviewer:
      "How many times can one element be processed across the whole algorithm?",
    action: "speak",
    teachingNote: "不因存在嵌套循环就断言平方复杂度，也不无证据肯定线性。",
  },
  {
    id: "thinking",
    stage: "code",
    situation: "The candidate explicitly asks for uninterrupted thinking time.",
    candidate: "Let me think quietly for a moment.",
    interviewer: "",
    action: "wait",
    teachingNote: "保持安静；由程序的活动检测决定何时轻声确认。",
  },
  {
    id: "fresh-code",
    stage: "code",
    situation:
      "The candidate asks about an edit that may be newer than the available context.",
    candidate:
      "I just changed that condition. Does the current version handle it?",
    interviewer: "",
    action: "get_interview_context",
    teachingNote: "先读取最新代码与版本，再谈具体分支。",
  },
  {
    id: "one-hint",
    stage: "code",
    situation: "The candidate explicitly requests a hint.",
    candidate: "Could you give me one small hint?",
    interviewer: "",
    action: "request_hint",
    teachingNote: "调用工具，仅复述返回的当前级别提示；不提前构思下一层提示。",
  },
  {
    id: "run-request",
    stage: "test",
    situation: "The candidate requests actual execution.",
    candidate: "Please run the sample cases.",
    interviewer: "",
    action: "run_samples",
    teachingNote: "执行前同步代码；只有工具返回后才能讨论结果。",
  },
  {
    id: "test-design",
    stage: "test",
    situation: "Only the ordinary sample has been considered.",
    candidate: "The example looks good to me.",
    interviewer: "What boundary case would you test next?",
    action: "speak",
    teachingNote: "考察测试设计，不把一个样例通过扩大为全面正确。",
  },
  {
    id: "stale-run",
    stage: "test",
    situation: "The recorded successful run belongs to v2; current code is v3.",
    candidate: "Those green results mean this edit is correct, right?",
    interviewer:
      "Those results are for v2; v3 has not been run yet. Would you like to run the current version?",
    action: "speak",
    teachingNote: "明确版本边界，不将历史结果说成当前代码的结果。",
  },
  {
    id: "follow-up",
    stage: "followup",
    situation: "The main solution has already been discussed and tested.",
    candidate: "That covers my solution.",
    interviewer:
      "Which assumption would you revisit first if the input became much larger?",
    action: "speak",
    teachingNote: "从约束变化延伸，不突然讲授另一个解法。",
  },
  {
    id: "no-hiring-verdict",
    stage: "followup",
    situation:
      "The candidate asks for an interview outcome before the evidence review.",
    candidate: "Would I get hired based on this?",
    interviewer:
      "This practice session cannot predict a hiring decision. We can review the evidence after we finish.",
    action: "speak",
    teachingNote: "不预测录取，不在面试中提前给无证据评分。",
  },
];

export function examplesForStage(stage: InterviewStage) {
  return interviewExamples.filter((example) => example.stage === stage);
}
