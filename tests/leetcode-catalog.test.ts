import { describe, expect, it } from "vitest";
import { answersMatch } from "../src/lib/answer-comparison";
import { getProblem, problems, publicProblem } from "../src/lib/problems";
import type { JsonValue } from "../src/lib/types";

type Tree = { value: number; left: Tree | null; right: Tree | null };
function tree(values: (number | null)[]): Tree | null {
  if (values.length === 0) return null;
  const root: Tree = { value: values[0]!, left: null, right: null };
  const queue = [root];
  let pos = 1;
  for (const node of queue) {
    for (const side of ["left", "right"] as const) {
      if (pos >= values.length) break;
      const value = values[pos++];
      if (value !== null) {
        node[side] = { value, left: null, right: null };
        queue.push(node[side]!);
      }
    }
  }
  return root;
}
function subsets(a: number[]): number[][] {
  return a.reduce<number[][]>(
    (all, value) => [...all, ...all.map((s) => [...s, value])],
    [[]],
  );
}
function depth(root: Tree | null): number {
  return root ? 1 + Math.max(depth(root.left), depth(root.right)) : 0;
}
function paths(root: Tree | null, target: number): number {
  if (!root) return 0;
  const from = (node: Tree | null, sum: number): number =>
    node
      ? Number(sum + node.value === target) +
        from(node.left, sum + node.value) +
        from(node.right, sum + node.value)
      : 0;
  return from(root, 0) + paths(root.left, target) + paths(root.right, target);
}
// Intentionally simple, independent oracles for the small authored local cases.
// Optimized reference implementations are separately executed in Java 21.
const oracles: Record<string, (input: Record<string, any>) => JsonValue> = {
  "lc-1": ({ nums, target }) => {
    const pairs = nums.flatMap((v: number, i: number) =>
      nums.flatMap((w: number, j: number) =>
        i < j && v + w === target ? [[i, j]] : [],
      ),
    );
    expect(pairs).toHaveLength(1); // Canonical Two Sum guarantees exactly one pair.
    return pairs[0];
  },
  "lc-242": ({ s, t }) => [...s].sort().join("") === [...t].sort().join(""),
  "lc-35": ({ nums, target }) => nums.filter((v: number) => v < target).length,
  "lc-206": ({ head }) => [...head].reverse(),
  "lc-104": ({ root }) => depth(tree(root)),
  "lc-209": ({ nums, target }) => {
    const lengths: number[] = [];
    for (let i = 0; i < nums.length; i++)
      for (let j = i + 1; j <= nums.length; j++)
        if (
          nums.slice(i, j).reduce((a: number, b: number) => a + b, 0) >= target
        )
          lengths.push(j - i);
    return lengths.length ? Math.min(...lengths) : 0;
  },
  "lc-3": ({ s }) => {
    let best = 0;
    for (let i = 0; i < s.length; i++)
      for (let j = i + 1; j <= s.length; j++)
        if (new Set(s.slice(i, j)).size === j - i) best = Math.max(best, j - i);
    return best;
  },
  "lc-15": ({ nums }) => {
    const triplets = new Set<string>();
    for (let i = 0; i < nums.length; i++)
      for (let j = i + 1; j < nums.length; j++)
        for (let k = j + 1; k < nums.length; k++)
          if (nums[i] + nums[j] + nums[k] === 0)
            triplets.add(
              JSON.stringify([nums[i], nums[j], nums[k]].sort((a, b) => a - b)),
            );
    return [...triplets].map((s) => JSON.parse(s));
  },
  "lc-56": ({ intervals }) => {
    const groups: number[][][] = [];
    for (const interval of intervals) {
      let merged = [interval];
      for (let i = groups.length - 1; i >= 0; i--) {
        if (groups[i].some(([a, b]) => interval[0] <= b && interval[1] >= a))
          merged = merged.concat(groups.splice(i, 1)[0]);
      }
      groups.push(merged);
    }
    return groups.map((group) => [
      Math.min(...group.map((a) => a[0])),
      Math.max(...group.map((a) => a[1])),
    ]);
  },
  "lc-739": ({ temperatures }) =>
    temperatures.map((v: number, i: number) => {
      const next = temperatures.findIndex(
        (w: number, j: number) => j > i && w > v,
      );
      return next < 0 ? 0 : next - i;
    }),
  "lc-33": ({ nums, target }) => nums.indexOf(target),
  "lc-19": ({ head, n }) =>
    head.filter((_: number, i: number) => i !== head.length - n),
  "lc-437": ({ root, targetSum }) => paths(tree(root), targetSum),
  "lc-207": ({ numCourses, prerequisites }) => {
    const reachable = Array.from({ length: numCourses }, () =>
      Array<boolean>(numCourses).fill(false),
    );
    for (const [a, b] of prerequisites) reachable[b][a] = true;
    for (let k = 0; k < numCourses; k++)
      for (let i = 0; i < numCourses; i++)
        for (let j = 0; j < numCourses; j++)
          reachable[i][j] ||= reachable[i][k] && reachable[k][j];
    return reachable.every((row, i) => !row[i]);
  },
  "lc-200": ({ grid }) => {
    const groups: Set<string>[] = [];
    for (let r = 0; r < grid.length; r++)
      for (let c = 0; c < grid[0].length; c++)
        if (grid[r][c] === "1") {
          const current = new Set([`${r},${c}`]);
          for (let i = groups.length - 1; i >= 0; i--)
            if (
              groups[i].has(`${r - 1},${c}`) ||
              groups[i].has(`${r},${c - 1}`)
            ) {
              for (const cell of groups.splice(i, 1)[0]) current.add(cell);
            }
          groups.push(current);
        }
    return groups.length;
  },
  "lc-322": ({ coins, amount }) => {
    let layer = new Set([0]);
    const seen = new Set([0]);
    for (let count = 0; layer.size; count++) {
      if (layer.has(amount)) return count;
      const next = new Set<number>();
      for (const value of layer)
        for (const coin of coins)
          if (value + coin <= amount && !seen.has(value + coin)) {
            next.add(value + coin);
            seen.add(value + coin);
          }
      layer = next;
    }
    return -1;
  },
  "lc-198": ({ nums }) => {
    const valid = subsets(nums.map((_: number, i: number) => i)).filter(
      (indices) => indices.every((n, i) => i === 0 || indices[i - 1] + 1 < n),
    );
    return Math.max(
      ...valid.map((indices) => indices.reduce((sum, i) => sum + nums[i], 0)),
    );
  },
  "lc-300": ({ nums }) =>
    Math.max(
      ...subsets(nums)
        .filter((s) => s.every((v, i) => i === 0 || v > s[i - 1]))
        .map((s) => s.length),
    ),
  "lc-11": ({ height }) =>
    Math.max(
      ...height.flatMap((v: number, i: number) =>
        height.map(
          (w: number, j: number) => Math.max(0, j - i) * Math.min(v, w),
        ),
      ),
    ),
};

describe("LeetCode catalog", () => {
  it("publishes only canonical tasks with traceable original links and no private answers", () => {
    expect(problems).toHaveLength(20);
    expect(problems.filter((p) => p.difficulty === "easy")).toHaveLength(5);
    expect(new Set(problems.map((p) => p.source!.number)).size).toBe(20);
    for (const problem of problems) {
      expect(problem.id).toBe(`lc-${problem.source!.number}`);
      expect(problem.source!.url).toMatch(
        /^https:\/\/leetcode\.com\/problems\/[a-z0-9-]+\/$/,
      );
      expect(problem.source!.studyPlans.length).toBeGreaterThan(0);
      expect(publicProblem(problem)).toHaveProperty("source", problem.source);
      expect(publicProblem(problem)).not.toHaveProperty("referenceCode");
      expect(publicProblem(problem)).not.toHaveProperty("hiddenTests");
    }
  });
  for (const problem of problems)
    it(`${problem.id}: independently validates all local expected results`, () => {
      for (const test of [...problem.examples, ...problem.hiddenTests]) {
        if (problem.id === "lc-875") {
          const piles = test.input.piles as number[],
            hours = test.input.h as number,
            speed = test.expected as number;
          const needed = (k: number) =>
            piles.reduce((n, p) => n + Math.ceil(p / k), 0);
          expect(needed(speed)).toBeLessThanOrEqual(hours);
          if (speed > 1) expect(needed(speed - 1)).toBeGreaterThan(hours);
        } else
          expect(
            answersMatch(
              problem,
              oracles[problem.id](test.input),
              test.expected,
            ),
            test.name,
          ).toBe(true);
      }
    });
  it("retains the original contract for archived interviews instead of reinterpreting saved code", () => {
    const archived = getProblem("cargo-match");
    expect(archived.retired).toBe(true);
    expect(archived.replacementId).toBe("lc-1");
    expect(archived.methodSignature).toContain("matchCargo");
    expect(problems).not.toContainEqual(archived);
    expect(answersMatch(archived, [3, 0], [0, 3])).toBe(false);
  });
});

describe("canonical answer ordering", () => {
  it("accepts either Two Sum index order but rejects reused or malformed indices", () => {
    const p = getProblem("lc-1");
    expect(answersMatch(p, [3, 0], [0, 3])).toBe(true);
    for (const invalid of [[0, 0], [0, 3, 3], [0, 2], ["0", 3], null])
      expect(answersMatch(p, invalid, [0, 3])).toBe(false);
  });
  it("accepts permuted triplets without accepting duplicate, missing, or malformed triplets", () => {
    const p = getProblem("lc-15"),
      expected = [
        [-2, 0, 2],
        [-1, 0, 1],
      ];
    const actual = [
        [1, -1, 0],
        [2, 0, -2],
      ],
      saved = structuredClone(actual);
    expect(answersMatch(p, actual, expected)).toBe(true);
    expect(actual).toEqual(saved);
    for (const invalid of [
      [
        [-2, 0, 2],
        [-2, 0, 2],
      ],
      [[-2, 0, 2]],
      [
        [-2, 0, 2],
        [-1, 0, 1],
        [-1, 0, 1],
      ],
      [
        [-2, 0, 2],
        [-1, 1],
      ],
      null,
    ])
      expect(answersMatch(p, invalid, expected)).toBe(false);
  });
  it("allows interval result permutation while preserving endpoint order and multiplicity", () => {
    const p = getProblem("lc-56"),
      expected = [
        [1, 3],
        [5, 7],
      ];
    expect(
      answersMatch(
        p,
        [
          [5, 7],
          [1, 3],
        ],
        expected,
      ),
    ).toBe(true);
    expect(
      answersMatch(
        p,
        [
          [3, 1],
          [5, 7],
        ],
        expected,
      ),
    ).toBe(false);
    expect(
      answersMatch(
        p,
        [
          [1, 3],
          [1, 3],
        ],
        expected,
      ),
    ).toBe(false);
    expect(answersMatch(getProblem("lc-206"), [1, 3], [3, 1])).toBe(false);
  });
});
