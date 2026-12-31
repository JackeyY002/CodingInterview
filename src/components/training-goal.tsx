"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Target } from "lucide-react";
import { api, messageOf } from "@/lib/client";
import { formatTime } from "@/lib/interview";
import type { TrainingComparison, TrainingEvidence, TrainingGoal } from "@/lib/types";
import { dateLabel, Notice, Spinner } from "./ui";

export function TrainingGoalCard({ goal, compact = false }: { goal: TrainingGoal; compact?: boolean }) {
  return <section className={`training-goal ${compact ? "compact-goal" : ""}`} aria-label="本场训练目标">
    <div className="icon-heading"><Target size={18} /><strong>本场训练目标</strong></div>
    <h3>{goal.title}</h3>
    <p>{goal.action}</p>
    <small>{goal.sourceDeletedAt ? "来源已删除 · 不可进行前后比较" : goal.origin === "review_suggestion" ? "从复盘建议选择 · 待验证的练习目标" : "用户自定目标 · 非 AI 评分"}</small>
    {!compact && goal.sourceSessionId && <div className="goal-origin">
      <Link href={`/review/${goal.sourceSessionId}`}>查看来源面试</Link>
      {goal.sourceReviewCreatedAt && <span>选自 {dateLabel(goal.sourceReviewCreatedAt)} 的复盘</span>}
      {goal.sourceHandbookVersion && <span>手册 {goal.sourceHandbookVersion}</span>}
      {goal.origin === "review_suggestion" && !goal.sourceEvidenceIds.length && <span>源建议未关联证据，不代表已确诊弱点。</span>}
    </div>}
  </section>;
}

export function TrainingComparisonPanel({ sessionId, refreshKey }: { sessionId: string; refreshKey: number }) {
  const [comparison, setComparison] = useState<TrainingComparison | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    void api<TrainingComparison | null>(`/sessions/${sessionId}/training`, "GET", undefined, controller.signal)
      .then((data) => { if (!controller.signal.aborted) setComparison(data); })
      .catch((failure) => { if (!controller.signal.aborted) setError(messageOf(failure)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [sessionId, refreshKey]);
  if (loading) return <section className="panel"><Spinner label="正在读取前后练习证据…" /></section>;
  if (error) return <Notice>{error}</Notice>;
  if (!comparison) return null;
  return <section className="panel training-comparison" aria-labelledby="training-comparison-title">
    <div className="icon-heading"><Target size={21} /><h2 id="training-comparison-title">围绕目标，查看前后证据</h2></div>
    <p>{comparison.goal.title}：{comparison.goal.action}</p>
    <p className="muted">两场资料各自保留来源。练习次数、自评或一次测试通过，都不代表已经掌握；缺少记录时保留未观察。</p>
    <div className="training-evidence-grid">
      {comparison.baseline ? <EvidenceColumn label="来源场次 · 冻结基线" evidence={comparison.baseline} highlighted={comparison.goal.sourceEvidenceIds} /> : <section className="training-evidence-column">
        <h3>来源证据已删除</h3><p>原反馈和证据链接已清理，无法比较前后变化。本场自己的资料仍可查看。</p>
      </section>}
      <EvidenceColumn label="本次重练" evidence={comparison.current} highlighted={[]} />
    </div>
  </section>;
}

function EvidenceColumn({ label, evidence, highlighted }: { label: string; evidence: TrainingEvidence; highlighted: string[] }) {
  const conversation = evidence.events.filter((event) => ["transcript", "hint", "missing_evidence"].includes(event.kind));
  const latest = evidence.snapshots.at(-1);
  return <section className="training-evidence-column">
    <h3>{label}</h3>
    <p>{dateLabel(evidence.session.createdAt)} · {formatTime(evidence.session.elapsedSeconds)}</p>
    <small>会话 <code>{evidence.session.id}</code></small>
    <Link className="text-button" href={`/review/${evidence.session.id}`}>打开这场完整记录</Link>
    <details><summary>对话与记录缺口 · {conversation.length} 条</summary>
      {!conversation.some((event) => event.kind === "transcript" && event.data.role === "user") && <p className="muted">没有候选人转录，口头表现未充分观察。</p>}
      {conversation.map((event) => <article key={event.id} className={highlighted.includes(event.id) ? "goal-evidence-highlight" : ""}>
        <strong>{formatTime(event.elapsedSeconds)} · {event.kind === "transcript" ? event.data.role === "user" ? "候选人" : "面试官生成转录" : event.kind === "hint" ? `提示 ${event.data.level}` : "记录缺口"}</strong>
        <p>{String(event.data.text ?? event.data.reason ?? "")}</p>
        <small>{event.id}{highlighted.includes(event.id) ? " · 目标引用" : ""}</small>
      </article>)}
    </details>
    <details><summary>代码版本 · {evidence.snapshots.length} 份</summary>
      {evidence.snapshots.map((snapshot) => <details key={snapshot.id} className={highlighted.includes(snapshot.id) ? "goal-evidence-highlight" : ""}>
        <summary>v{snapshot.version} · {dateLabel(snapshot.createdAt)}{highlighted.includes(snapshot.id) ? " · 目标引用" : ""}</summary>
        <small>快照 {snapshot.id} · 会话 {snapshot.sessionId}</small><pre>{snapshot.code}</pre>
      </details>)}
    </details>
    <details><summary>运行记录 · {evidence.runs.length} 次</summary>
      {!evidence.runs.length && <p className="muted">没有运行结果，不能据此确认实现是否通过。</p>}
      {evidence.runs.map((run) => <details key={run.id} className={highlighted.includes(run.id) ? "goal-evidence-highlight" : ""}>
        <summary>v{run.version} · {run.source === "hidden" ? "隐藏测试" : run.source === "custom" ? "自定义用例" : "样例"} · {run.status}{highlighted.includes(run.id) ? " · 目标引用" : ""}</summary>
        <small>运行 {run.id}<br />快照 {run.snapshotId} · 会话 {run.sessionId}</small>
        {latest && (run.snapshotId !== latest.id || run.version !== latest.version) && <p className="muted">这是旧代码版本的运行，不能证明最终代码通过。</p>}
        {!run.results.length && <p>没有用例结果。</p>}
        {run.results.map((result, index) => <article key={index}>
          <strong>{result.name} · {result.status}</strong>
          <pre>输入：{JSON.stringify(result.input)}{"\n"}预期：{Object.prototype.hasOwnProperty.call(result, "expected") ? JSON.stringify(result.expected) : "未提供，不能作为比较通过证据"}{"\n"}实际：{JSON.stringify(result.actual)}{result.stdout ? `\nstdout: ${result.stdout}` : ""}{result.stderr ? `\n${result.stderr}` : ""}</pre>
        </article>)}
      </details>)}
    </details>
    {evidence.session.selfAssessment && <details><summary>用户自评 / 纠错记录 · 非 AI 评分</summary><p>{evidence.session.selfAssessment.text || "未填写内容。"}</p><small>{dateLabel(evidence.session.selfAssessment.savedAt)}</small></details>}
  </section>;
}
