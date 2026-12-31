import { spawn, execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, writeFile, chmod, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { answersMatch } from "./answer-comparison";
import { javaHarness, LIST_NODE, TREE_NODE } from "./java-harness";
import type { CaseResult, Problem, TestCase } from "./types";
const exec = promisify(execFile);
const imageName = () =>
  process.env.JAVA_RUNNER_IMAGE || "eclipse-temurin:21-jdk";
const runnerGlobal = globalThis as typeof globalThis & {
  javaQueue?: Promise<unknown>;
};

export async function runnerHealth() {
  try {
    const { stdout } = await exec(
      "docker",
      ["info", "--format", "{{.ServerVersion}}"],
      { timeout: 4000, maxBuffer: 4096 },
    );
    try {
      await exec(
        "docker",
        ["image", "inspect", imageName(), "--format", "{{.Id}}"],
        { timeout: 4000, maxBuffer: 4096 },
      );
    } catch {
      return {
        ready: false,
        version: stdout.trim(),
        message: `请先运行 docker pull ${imageName()}，准备 Java 21 环境。`,
      };
    }
    return {
      ready: true,
      version: stdout.trim(),
      message: "Java 21 沙箱已就绪",
    };
  } catch {
    return {
      ready: false,
      version: null,
      message: "请启动 Docker Desktop，等待其运行后重新检测。",
    };
  }
}
export function runJava(
  problem: Problem,
  code: string,
  tests: TestCase[],
): Promise<CaseResult[]> {
  const work = (runnerGlobal.javaQueue ?? Promise.resolve()).then(() =>
    execute(problem, code, tests),
  );
  runnerGlobal.javaQueue = work.catch(() => undefined);
  return work;
}
function result(
  test: TestCase,
  status: CaseResult["status"],
  stderr: string,
): CaseResult {
  return { ...test, status, stderr, stdout: "", durationMs: 0 };
}
async function execute(
  problem: Problem,
  code: string,
  tests: TestCase[],
): Promise<CaseResult[]> {
  if (!tests.length || tests.length > 20)
    throw new Error("A run must contain 1–20 test cases.");
  const health = await runnerHealth();
  if (!health.ready)
    return tests.map((t) => result(t, "unavailable", health.message));
  const folder = await mkdtemp(join(tmpdir(), "roundtable-java-"));
  const job = `roundtable-${randomUUID()}`;
  const marker = `__RT_${randomUUID().replaceAll("-", "")}__`;
  try {
    await chmod(folder, 0o755);
    const script = `#!/bin/sh
mkdir -p /tmp/classes
timeout -s KILL 15s javac -J-Xmx256m -encoding UTF-8 -d /tmp/classes /job/*.java > /tmp/compile.log 2>&1
compiled=$?
if [ "$compiled" -ne 0 ]; then
  printf '\\n${marker}COMPILE:%s\\n' "$compiled"
  head -c 16384 /tmp/compile.log
  exit 41
fi
for case_id in ${tests.map((_, i) => i).join(" ")}; do
  printf '\\n${marker}CASE:%s\\n' "$case_id"
  timeout -s KILL 3s java -Xms16m -Xmx192m -Xss512k -XX:ActiveProcessorCount=1 -cp /tmp/classes Main < /job/input-$case_id.json
  printf '\\n${marker}EXIT:%s\\n' "$?"
done
`;
    await Promise.all([
      writeFile(join(folder, "Solution.java"), code),
      writeFile(join(folder, "Main.java"), javaHarness(problem, marker)),
      writeFile(join(folder, "ListNode.java"), LIST_NODE),
      writeFile(join(folder, "TreeNode.java"), TREE_NODE),
      writeFile(join(folder, "run.sh"), script),
      ...tests.map((test, i) =>
        writeFile(join(folder, `input-${i}.json`), JSON.stringify(test.input)),
      ),
    ]);
    const args = [
      "run",
      "--rm",
      "--pull=never",
      "--name",
      job,
      "--network=none",
      "--memory=512m",
      "--memory-swap=512m",
      "--cpus=1",
      "--pids-limit=96",
      "--read-only",
      "--cap-drop=ALL",
      "--security-opt=no-new-privileges",
      "--user=1000:1000",
      "--tmpfs=/tmp:rw,nosuid,nodev,size=128m,mode=1777",
      "--mount",
      `type=bind,source=${folder},target=/job,readonly`,
      imageName(),
      "/bin/sh",
      "/job/run.sh",
    ];
    const output = await new Promise<{
      stdout: string;
      stderr: string;
      killed: "timeout" | "output_limit" | null;
      exit: number | null;
    }>((resolve) => {
      const child = spawn("docker", args, {
        stdio: ["ignore", "pipe", "pipe"],
      });
      let stdout = "",
        stderr = "",
        bytes = 0,
        killed: "timeout" | "output_limit" | null = null;
      const kill = (why: "timeout" | "output_limit") => {
        if (killed) return;
        killed = why;
        child.kill("SIGKILL");
        void exec("docker", ["rm", "-f", job], { timeout: 5000 }).catch(
          () => undefined,
        );
      };
      const timer = setTimeout(
        () => kill("timeout"),
        20000 + tests.length * 3500,
      );
      const chunk = (data: Buffer, isError: boolean) => {
        bytes += data.length;
        if (bytes > 160 * 1024) return kill("output_limit");
        if (isError) stderr += data.toString();
        else stdout += data.toString();
      };
      child.stdout.on("data", (data) => chunk(data, false));
      child.stderr.on("data", (data) => chunk(data, true));
      child.on("error", (error) => {
        stderr += error.message;
      });
      child.on("close", (exit) => {
        clearTimeout(timer);
        resolve({ stdout, stderr, killed, exit });
      });
    });
    if (output.killed)
      return tests.map((t) =>
        result(
          t,
          output.killed!,
          output.killed === "timeout"
            ? "运行超时，容器已终止。"
            : "输出超过限制，容器已终止。",
        ),
      );
    const compileIndex = output.stdout.indexOf(`${marker}COMPILE:`);
    if (compileIndex >= 0) {
      const compile = output.stdout.slice(compileIndex).split("\n");
      const timedOut = /COMPILE:(124|137)/.test(compile[0]);
      return tests.map((t) =>
        result(
          t,
          timedOut ? "timeout" : "compile_error",
          compile.slice(1).join("\n").trim() || "Java 编译超时。",
        ),
      );
    }
    if (output.exit !== 0 && !output.stdout.includes(`${marker}CASE:`))
      return tests.map((t) =>
        result(
          t,
          "unavailable",
          output.stderr.slice(0, 2000) || "Java 执行环境未能启动。",
        ),
      );
    return tests.map((test, index) => {
      const section =
        output.stdout
          .split(`${marker}CASE:${index}\n`)[1]
          ?.split(`${marker}CASE:`)[0] ?? "";
      const line = section
        .split("\n")
        .find((line) => line.startsWith(`${marker}RESULT`));
      if (line) {
        try {
          const parsed = JSON.parse(
            line.slice(`${marker}RESULT`.length),
          ) as Partial<CaseResult>;
          let status: CaseResult["status"] =
            parsed.status === "output_limit"
              ? "output_limit"
              : parsed.status === "runtime_error"
                ? "runtime_error"
                : "executed";
          if (status === "executed" && Object.hasOwn(test, "expected"))
            status = answersMatch(problem, parsed.actual, test.expected)
              ? "passed"
              : "failed";
          return {
            ...test,
            actual: parsed.actual,
            status,
            stdout: String(parsed.stdout ?? "").slice(0, 8192),
            stderr: String(parsed.stderr ?? ""),
            durationMs: Number(parsed.durationMs ?? 0),
          };
        } catch {
          return result(test, "runtime_error", "Java 返回的数据无法解析。");
        }
      }
      const exit = Number(
        section.match(new RegExp(`${marker}EXIT:(\\d+)`))?.[1],
      );
      if (exit === 124 || exit === 137)
        return result(test, "timeout", "单个测试超过 3 秒，进程已终止。");
      return result(
        test,
        "runtime_error",
        output.stderr.slice(0, 2000) ||
          `Java 进程提前退出（${Number.isFinite(exit) ? exit : "无输出"}）。`,
      );
    });
  } finally {
    await exec("docker", ["rm", "-f", job], { timeout: 5000 }).catch(
      () => undefined,
    );
    await rm(folder, { recursive: true, force: true });
  }
}
