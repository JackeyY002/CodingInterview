import { writeFileSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";
import { immutableCopy } from "../src/lib/review-observation";

export class EvaluationArtifactWriteError extends Error {
  readonly stage = "artifact_write";
  readonly report: unknown;
  constructor(report: unknown, readonly recoveryPath?: string) {
    super(recoveryPath
      ? `评测报告写入失败；业务稿和失败阶段已保留在 ${recoveryPath}`
      : "评测报告写入失败；本次内存结果尚未成功持久化。");
    this.name = "EvaluationArtifactWriteError";
    this.report = immutableCopy(report);
  }
}

/** Atomic replacement preserves the last successful report if a later write fails. */
export function saveEvaluationReport(
  folder: string,
  report: unknown,
  io = { writeFileSync, renameSync, rmSync },
) {
  const pending = join(folder, "report.pending.json");
  try {
    io.writeFileSync(pending, JSON.stringify(report, null, 2), { mode: 0o600 });
    io.renameSync(pending, join(folder, "report.json"));
  } catch {
    const recovery = join(folder, "report-write-failure.json");
    let recoveryPath: string | undefined;
    try {
      io.writeFileSync(recovery, JSON.stringify({
        failure: { stage: "artifact_write", message: "Could not replace report.json." },
        report,
      }, null, 2), { mode: 0o600 });
      recoveryPath = recovery;
    } catch {
      // An unwritable/full filesystem cannot guarantee persistence. Keep the in-memory
      // report on the typed error and never claim that a failed write saved evidence.
    }
    throw new EvaluationArtifactWriteError(report, recoveryPath);
  } finally {
    try { io.rmSync(pending, { force: true }); } catch { /* Report the original failure. */ }
  }
}
