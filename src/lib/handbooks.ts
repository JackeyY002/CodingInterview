import { getProblem } from "./problems";
import { REVIEW_AREAS, type ReviewArea, type Stage } from "./types";
import type {
  InterviewStage,
  ProblemHandbook,
  StageGuide,
} from "./handbook-types";
import { handbookSeeds } from "./handbook-seeds";
import { leetcodeHandbookSeeds } from "./leetcode-handbook-seeds";
import { examplesForStage, interviewExamples } from "./interview-examples";

export const HANDBOOK_VERSION = "2026-12-27.2";
export const PROMPT_VERSION = "interviewer-leetcode-v4";

const goals: Record<InterviewStage, [string, string]> = {
  intro: [
    "Set a calm interview tone and invite one brief introduction.",
    "The introduction and format are understood.",
  ],
  clarify: [
    "Let the candidate clarify the input, output, constraints, and edge cases.",
    "The candidate has explained the contract in their own words; do not demand ritual questions already answered.",
  ],
  approach: [
    "Hear the candidate's own approach, correctness argument, and complexity tradeoffs.",
    "There is an implementable approach with an articulated invariant and a reasoned complexity claim.",
  ],
  code: [
    "Let the candidate implement and explain their own approach; respect active editing and silence.",
    "The candidate says the implementation is ready to test; syntax correctness still requires execution.",
  ],
  test: [
    "Invite candidate-designed cases, a trace, and requested execution on the current version.",
    "The candidate has discussed meaningful boundaries and explained actual results or remaining limitations.",
  ],
  followup: [
    "Explore one changed assumption after the main solution, then close politely.",
    "One extension has been discussed or time is exhausted; only the application ends the session.",
  ],
};

const anchors: Record<
  ReviewArea,
  {
    meets: string;
    strong: string;
    developing: string;
    evidenceRequired: string;
  }
> = {
  clarification: {
    meets: "准确复述输入、输出与关键约束；题面已给出的信息无需重复询问。",
    strong: "主动识别影响解法的歧义，并用具体例子确认约定。",
    developing: "对题意存在有证据的误解，澄清后仍未修正。",
    evidenceRequired: "候选人的实际转录；代码或通过用例不能证明曾澄清需求。",
  },
  reasoning: {
    meets:
      "给出可实现的正确方案，并解释关键状态或不变量；合理基线方案可以达标。",
    strong: "清楚论证不会漏解、不会重复或产生非法结果，并比较替代方案。",
    developing: "推导存在具体反例，或方案与已知约束冲突且未修正。",
    evidenceRequired:
      "候选人的方案解释、正确性论证；代码只能证明实现内容，不能证明曾口头说明。",
  },
  complexity: {
    meets: "定义输入规模并正确分析当前方案的时间与额外空间。",
    strong: "分析最坏情形、摊还成本或数据结构的假设，并比较取舍。",
    developing: "出现可定位的复杂度错误，如忽略调用栈或重复工作。",
    evidenceRequired:
      "候选人实际复杂度陈述；缺失时未充分观察，不能从参考复杂度推断候选人说过什么。",
  },
  implementation: {
    meets:
      "Java 代码符合接口与题意，状态更新清楚；测试支持其覆盖范围内的正确性。",
    strong: "边界处理清楚、实现简洁，并能将关键分支与不变量联系起来。",
    developing: "最新代码存在具体编译、执行或逻辑问题，并引用对应版本或结果。",
    evidenceRequired:
      "代码快照及绑定版本的实际运行结果；旧版本结果不能评价新编辑。",
  },
  testing: {
    meets: "提出有目的的边界测试或手动推演，并根据实际结果定位问题。",
    strong: "测试覆盖不同失败模式，能解释为什么各用例有区分度。",
    developing: "有证据地遗漏关键边界，或对失败结果作出错误解释。",
    evidenceRequired:
      "候选人的测试提议、推演或真实样例/自定义运行；结束后自动隐藏测试不能证明测试能力。",
  },
  communication: {
    meets: "用可理解的英文解释当前思路、假设和状态变化。",
    strong: "表达有层次，术语准确，能简明回答追问并修正误解。",
    developing: "具体表达使技术意思反复含混，需要引用原话；不评价口音。",
    evidenceRequired: "候选人实际英文转录；没有转录或转录不清时未充分观察。",
  },
};

export function getHandbook(problemId: string): ProblemHandbook {
  const problem = getProblem(problemId);
  const seed = leetcodeHandbookSeeds[problemId] ?? handbookSeeds[problemId];
  if (!seed) throw new Error(`Missing interview handbook: ${problemId}`);
  const stage = (
    name: InterviewStage,
    question: string,
    when: string,
  ): StageGuide => ({
    goal: goals[name][0],
    probes: [{ when, question }],
    readyToAdvance: goals[name][1],
  });
  const stages: Record<InterviewStage, StageGuide> = {
    intro: stage(
      "intro",
      "Could you briefly introduce yourself?",
      "Only at the start, if no introduction was given.",
    ),
    clarify: stage(
      "clarify",
      "Which input or output detail would you like to clarify before choosing an approach?",
      "Only if the candidate has not already established the contract.",
    ),
    approach: stage(
      "approach",
      seed.reasoning[1],
      `Only after the candidate independently proposes the idea in this example: ${seed.reasoning[0]}`,
    ),
    code: stage(
      "code",
      seed.codingProbe,
      "Only when the candidate invites discussion or pauses for feedback; check the latest code first and use only concepts they introduced.",
    ),
    test: stage(
      "test",
      "What boundary case would most directly challenge your implementation?",
      "After the candidate is ready to test; do not reveal hidden cases.",
    ),
    followup: stage(
      "followup",
      problem.followUps[0],
      "Only after the main approach is understood; ask one extension at a time.",
    ),
  };
  return {
    version: HANDBOOK_VERSION,
    problemId,
    targetLevel: "实习 / 校招 / 初级 SDE",
    focus: seed.focus,
    clarifications: seed.clarifications.map(([question, answer]) => ({
      question,
      answer,
    })),
    solutionPaths: [
      {
        name: seed.baseline[0],
        explanation: seed.baseline[1],
        time: seed.baseline[2],
        space: seed.baseline[3],
        tradeoff:
          "可作为正确性基线；结合输入规模讨论是否满足目标，不因未使用参考写法而自动判错。",
      },
      {
        name: seed.targetName,
        explanation: problem.explanation,
        ...problem.complexity,
        tradeoff:
          "参考实现展示的一种方案，不是唯一可接受的正确答案；更优声明需要候选人解释。",
      },
    ],
    correctnessArgument: problem.explanation,
    stages,
    pitfalls: problem.commonMistakes.map((signal) => ({
      signal,
      response:
        "先确认当前代码或候选人的原话确实体现该问题，再用中性问题邀请推演；不要直接给修复代码。",
    })),
    testDesign: seed.tests,
    rubric: REVIEW_AREAS.map((area) => ({
      area,
      ...anchors[area],
      ...(area === "reasoning"
        ? {
            strong: `${anchors[area].strong} 本题重点：${problem.rubric.join(" ")}`,
          }
        : {}),
    })),
    followUps: problem.followUps.map((question, index) => ({
      question,
      listenFor: seed.followUpNotes[index],
    })),
    examples: [
      {
        id: `${problemId}-contract`,
        stage: "clarify",
        situation:
          "Candidate asks a factual question about the public problem contract.",
        candidate: seed.clarifications[0][0],
        interviewer: seed.clarifications[0][1],
        action: "speak",
        teachingNote: "只回答题面约定，不附带算法建议。",
      },
      {
        id: `${problemId}-reasoning`,
        stage: "approach",
        situation:
          "Candidate independently introduces the approach quoted below.",
        candidate: seed.reasoning[0],
        interviewer: seed.reasoning[1],
        action: "speak",
        teachingNote: "沿候选人已经提出的思路追问证明，不替候选人提出解法。",
      },
      {
        id: `${problemId}-misconception`,
        stage: "approach",
        situation:
          "Candidate makes this specific claim; first establish the claim actually occurred.",
        candidate: seed.misconception[0],
        interviewer: seed.misconception[1],
        action: "speak",
        teachingNote:
          "核实具体说法后追问，避免机械否定、直接泄题或凭空指认错误。",
      },
    ],
  };
}

/** Safe projection: never return solution paths, hidden tests, private mistakes,
 * answer-bearing follow-ups, or algorithm-specific example candidates in-session. */
export function liveHandbook(problemId: string, stage: Stage) {
  const book = getHandbook(problemId);
  if (stage === "ended")
    return { version: book.version, stage, guide: null, examples: [] };
  const guide: StageGuide =
    stage === "approach"
      ? {
          ...book.stages.approach,
          probes: [
            {
              when: "After the candidate has proposed an approach but has not explained correctness.",
              question:
                "What stays true after each step that makes your approach correct?",
            },
          ],
        }
      : stage === "followup"
        ? {
            ...book.stages.followup,
            probes: [
              {
                when: "After the main solution is understood; first invite the candidate to choose an assumption.",
                question:
                  "Which assumption would you revisit if the input became much larger?",
              },
            ],
          }
        : book.stages[stage];
  return {
    version: book.version,
    stage,
    guide,
    publicClarifications: stage === "clarify" ? book.clarifications : [],
    examples: [
      ...examplesForStage(stage),
      ...(stage === "clarify"
        ? book.examples.filter((example) => example.stage === "clarify")
        : []),
    ].map(({ id, situation, candidate, interviewer, action }) => ({
      id,
      situation,
      candidate,
      interviewer,
      action,
    })),
    usageRule:
      "These are authored teaching examples, not real conversation evidence. Never assume the candidate said an example. Check the trigger against actual speech and code; ask only one relevant, unanswered question. If a question would introduce a solution concept, use a neutral trace request instead. Do not treat readiness criteria as a rigid script or score.",
  };
}

export function validateHandbookCorpus(problemIds: string[]): string[] {
  const errors: string[] = [];
  if (
    new Set(interviewExamples.map((e) => e.id)).size !==
    interviewExamples.length
  )
    errors.push("Duplicate shared example ID");
  for (const id of problemIds) {
    if (!leetcodeHandbookSeeds[id] && !handbookSeeds[id]) {
      errors.push(`${id}: missing handbook`);
      continue;
    }
    const book = getHandbook(id);
    if (
      book.solutionPaths.length < 2 ||
      book.testDesign.length < 3 ||
      book.examples.length < 3
    )
      errors.push(`${id}: incomplete handbook`);
    if (
      new Set(book.rubric.map((row) => row.area)).size !== REVIEW_AREAS.length
    )
      errors.push(`${id}: incomplete rubric`);
    if (book.followUps.some((row) => !row.listenFor))
      errors.push(`${id}: missing follow-up guidance`);
  }
  for (const id of Object.keys(leetcodeHandbookSeeds))
    if (!problemIds.includes(id)) errors.push(`${id}: unknown problem`);
  return errors;
}
