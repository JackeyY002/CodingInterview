import assert from "node:assert/strict";
import { getProblem, problems } from "../src/lib/problems";
import { runJava, runnerHealth } from "../src/lib/runner";

async function main() {
  const health = await runnerHealth();
  if (!health.ready) throw new Error(health.message);
  let passed = 0;
  for (const problem of problems) {
    const cases = [...problem.examples, ...problem.hiddenTests];
    const results = await runJava(problem, problem.referenceCode, cases);
    const failures = results.filter((result) => result.status !== "passed");
    assert.equal(
      failures.length,
      0,
      `${problem.id}: ${JSON.stringify(failures)}`,
    );
    passed += results.length;
    console.log(`PASS ${problem.id}: ${results.length} cases`);
  }
  const problem = problems[0];
  const alternatives = [
    {
      id: "lc-1",
      index: 0,
      actual: [3, 0],
      code: "class Solution { public int[] twoSum(int[] nums,int target) { return new int[]{3,0}; } }",
    },
    {
      id: "lc-15",
      index: 0,
      actual: [
        [1, 0, -1],
        [2, -2, 0],
        [2, 1, -3],
      ],
      code: "import java.util.*; class Solution { public List<List<Integer>> threeSum(int[] nums) { return List.of(List.of(1,0,-1),List.of(2,-2,0),List.of(2,1,-3)); } }",
    },
    {
      id: "lc-56",
      index: 1,
      actual: [
        [10, 11],
        [4, 5],
        [1, 2],
      ],
      code: "class Solution { public int[][] merge(int[][] intervals) { return new int[][]{{10,11},{4,5},{1,2}}; } }",
    },
  ];
  for (const alternative of alternatives) {
    const task = getProblem(alternative.id);
    const result = (
      await runJava(task, alternative.code, [task.examples[alternative.index]])
    )[0];
    assert.equal(result.status, "passed", JSON.stringify(result));
    assert.deepEqual(
      result.actual,
      alternative.actual,
      "Preserve actual order for the review",
    );
    console.log(`PASS alternate answer order: ${task.id}`);
  }
  const cases = [problem.examples[0]];
  const fixtures = [
    { status: "compile_error", code: "class Solution { broken java }" },
    {
      status: "runtime_error",
      code: 'class Solution { public int[] twoSum(int[] nums,int target) { throw new RuntimeException("intentional"); } }',
    },
    {
      status: "timeout",
      code: "class Solution { public int[] twoSum(int[] nums,int target) { while(true) {} } }",
    },
    {
      status: "output_limit",
      code: "class Solution { public int[] twoSum(int[] nums,int target) { for(int i=0;i<20000;i++)System.out.print('x'); return new int[0]; } }",
    },
    {
      status: "failed",
      code: "class Solution { public int[] twoSum(int[] nums,int target) { return new int[]{9,9}; } }",
    },
  ];
  for (const fixture of fixtures) {
    const results = await runJava(problem, fixture.code, cases);
    assert.equal(results[0].status, fixture.status, JSON.stringify(results));
    console.log(`PASS failure handling: ${fixture.status}`);
  }
  const isolated = `class Solution { public int[] twoSum(int[] nums,int target) throws Exception {
    if (System.getenv("OPENAI_API_KEY") != null) throw new Error("Key leaked");
    if (new java.io.File("/job/.env.local").exists()) throw new Error("Host files exposed");
    boolean networkBlocked=false; try(java.net.Socket s=new java.net.Socket()){s.connect(new java.net.InetSocketAddress("1.1.1.1",443),300);}catch(Exception e){networkBlocked=true;}
    if(!networkBlocked)throw new Error("Network was allowed"); return new int[]{0,3};
  }};
  `;
  const isolation = await runJava(problem, isolated, cases);
  assert.equal(isolation[0].status, "passed", JSON.stringify(isolation));
  console.log(
    `PASS isolation: no API key, host credentials, or outbound network`,
  );
  console.log(
    `Verified ${problems.length} reference solutions, ${passed} cases, ${alternatives.length} alternate answer orders, and ${fixtures.length + 1} runner safety/failure scenarios on Java 21.`,
  );
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
