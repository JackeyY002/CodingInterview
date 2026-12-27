import type { Problem, PublicProblem } from "./types";
import { leetcodeProblems } from "./leetcode-problems";
import { legacyProblems } from "./legacy-problems";

/** New interviews use only the verified LeetCode catalog. */
export const problems: Problem[] = leetcodeProblems;

const replacements: Record<string, string> = {
  "cargo-match": "lc-1",
  "visitor-badges": "lc-242",
  "threshold-reading": "lc-35",
  "reverse-handoff": "lc-206",
  "relay-depth": "lc-104",
  "credit-window": "lc-209",
  "clean-signal": "lc-3",
  "paired-readings": "lc-15",
  "maintenance-windows": "lc-56",
  "next-rise": "lc-739",
  "rotated-catalog": "lc-33",
  "dispatch-capacity": "lc-875",
  "remove-handoff": "lc-19",
  "route-budget": "lc-437",
  "build-order": "lc-207",
  "signal-regions": "lc-200",
  "token-budget": "lc-322",
  "rest-day-rewards": "lc-198",
  "rising-checkpoints": "lc-300",
  "storage-silhouette": "lc-11",
};

export function getProblem(id: string): Problem {
  const current = problems.find((item) => item.id === id);
  if (current) return current;
  // Do not reinterpret a saved solution using a different question's contract.
  const archived = legacyProblems.find((item) => item.id === id);
  if (archived)
    return { ...archived, retired: true, replacementId: replacements[id] };
  throw new Error("Unknown problem");
}

export function publicProblem(problem: Problem): PublicProblem {
  return {
    id: problem.id,
    title: problem.title,
    difficulty: problem.difficulty,
    description: problem.description,
    constraints: problem.constraints,
    methodSignature: problem.methodSignature,
    starterCode: problem.starterCode,
    examples: problem.examples,
    ...(problem.source ? { source: problem.source } : {}),
    ...(problem.retired
      ? { retired: true, replacementId: problem.replacementId }
      : {}),
  };
}
