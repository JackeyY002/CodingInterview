import { isDeepStrictEqual } from "node:util";
import type { JsonValue, Problem } from "./types";

const integers = (value: unknown): value is number[] =>
  Array.isArray(value) && value.every(Number.isSafeInteger);

/** Normalize copies for comparison only; retain the candidate's actual output.
 * Sorting preserves multiplicity, so duplicate triplets do not pass as a set. */
export function answersMatch(
  problem: Pick<Problem, "comparison">,
  actual: JsonValue | undefined,
  expected: JsonValue | undefined,
): boolean {
  if (!problem.comparison) return isDeepStrictEqual(actual, expected);
  if (problem.comparison === "unordered-indices") {
    if (
      !integers(actual) ||
      !integers(expected) ||
      actual.length !== 2 ||
      expected.length !== 2 ||
      actual[0] === actual[1]
    )
      return false;
    return isDeepStrictEqual(
      [...actual].sort((a, b) => a - b),
      [...expected].sort((a, b) => a - b),
    );
  }
  const triplets = problem.comparison === "unordered-triplets";
  const normalize = (value: unknown): string[] | null => {
    if (
      !Array.isArray(value) ||
      !value.every((row) => integers(row) && row.length === (triplets ? 3 : 2))
    )
      return null;
    return value
      .map((row: number[]) =>
        JSON.stringify(triplets ? [...row].sort((a, b) => a - b) : row),
      )
      .sort();
  };
  const left = normalize(actual),
    right = normalize(expected);
  return left !== null && right !== null && isDeepStrictEqual(left, right);
}
