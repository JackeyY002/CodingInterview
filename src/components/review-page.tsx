"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AudioLines,
  BookOpen,
  CheckCircle2,
  Clock3,
  Code2,
  FileCode2,
  Lightbulb,
  RefreshCw,
  Sparkles,
  Target,
  X,
} from "lucide-react";
import { api, messageOf } from "@/lib/client";
import { formatTime } from "@/lib/interview";
import {
  AREA_LABELS,
  type CodeSnapshot,
  type InterviewSession,
  type Rating,
  type Review,
  type SessionDetail,
  type TrainingGoalRequest,
} from "@/lib/types";
import {
  Brand,
  dateLabel,
  LoadingScreen,
  Notice,
  Spinner,
  totalTokens,
  ProblemOrigin,
} from "./ui";
import { caseLabel } from "./interview-room";
import { InterviewHandbook } from "./interview-handbook";
import type { ProblemHandbook } from "@/lib/handbook-types";
import { TrainingComparisonPanel, TrainingGoalCard } from "./training-goal";

interface ReviewBundle {
  handbook: ProblemHandbook;
  review: Review | null;
  reference: {
    code: string;
    explanation: string;
    complexity: { time: string; space: string };
    commonMistakes: string[];
    followUps: string[];
    topics: string[];
  };
  snapshots: CodeSnapshot[];
}
const ratingLabels: Record<Rating, string> = {
  strong: "表现突出",
  meets: "基本达标",
  developing: "继续练习",
  unobserved: "未充分观察",
};
export function ReviewPage({ id }: { id: string }) {
  const router = useRouter();
  const [detail, setDetail] = useState<SessionDetail | null>(null);
  const [bundle, setBundle] = useState<ReviewBundle | null>(null);
  const [comparisonRevision, setComparisonRevision] = useState(0);
  const [error, setError] = useState("");
  const [generating, setGenerating] = useState(false);
  const [restarting, setRestarting] = useState(false);
  const [selfAssessment, setSelfAssessment] = useState("");
  const [savingAssessment, setSavingAssessment] = useState(false);
  const [manualTitle, setManualTitle] = useState("");
  const [manualAction, setManualAction] = useState("");
  const assessmentLoaded = useRef<string | null>(null);
  const creationRequests = useRef(new Map<string, string>());
  const [timeline, setTimeline] = useState<"conversation" | "code" | "runs">(
    "conversation",
  );
  const [selectedSnapshot, setSelectedSnapshot] = useState("");
  const [selectedEvidence, setSelectedEvidence] = useState("");
  const autoStarted = useRef(false);
  const [fatal, setFatal] = useState(false);
  const load = useCallback(async () => {
    const data = await api<SessionDetail>(`/sessions/${id}`);
    if (data.session.status !== "ended") {
      router.replace(`/interview/${id}`);
      return null;
    }
    const review = await api<ReviewBundle>(`/sessions/${id}/review`);
    setDetail(data);
    setBundle(review);
    setComparisonRevision((revision) => revision + 1);
    if (assessmentLoaded.current !== id) {
      setSelfAssessment(data.session.selfAssessment?.text ?? "");
      assessmentLoaded.current = id;
    }
    setSelectedSnapshot((old) => old || data.snapshot.id);
    return review;
  }, [id, router]);
  const generate = useCallback(
    async (regenerate = false) => {
      setGenerating(true);
      setError("");
      try {
        await api(`/sessions/${id}/review`, "POST", { regenerate });
        await load();
      } catch (e) {
        setError(messageOf(e));
      } finally {
        setGenerating(false);
      }
    },
    [id, load],
  );
  useEffect(() => {
    void load()
      .then((data) => {
        if (data && !data.review && !autoStarted.current) {
          autoStarted.current = true;
          void generate();
        }
      })
      .catch((e) => {
        setError(messageOf(e));
        setFatal(true);
      });
  }, [generate, load]);
  async function retry(selectedGoal?: TrainingGoalRequest) {
    setRestarting(true);
    setError("");
    try {
      const trainingGoal = selectedGoal ?? (detail!.session.trainingGoal && !detail!.session.trainingGoal.sourceDeletedAt
        ? { kind: "continue" as const, sessionId: id } : undefined);
      const key = JSON.stringify(trainingGoal ?? "ordinary-retry");
      let requestId = creationRequests.current.get(key);
      if (!requestId) {
        requestId = crypto.randomUUID();
        creationRequests.current.set(key, requestId);
      }
      const session = await api<InterviewSession>("/sessions", "POST", {
        problemId: detail!.problem.replacementId ?? detail!.problem.id,
        difficulty: detail!.problem.difficulty,
        requestId,
        trainingGoal,
      });
      router.push(`/interview/${session.id}`);
    } catch (e) {
      setError(messageOf(e));
      setRestarting(false);
    }
  }
  async function saveAssessment() {
    const submittedText = selfAssessment;
    setSavingAssessment(true);
    setError("");
    try {
      const session = await api<InterviewSession>(`/sessions/${id}/self-assessment`, "POST", { text: submittedText });
      setDetail((old) => old ? { ...old, session } : old);
      setSelfAssessment((draft) => draft === submittedText ? session.selfAssessment?.text ?? "" : draft);
      setComparisonRevision((revision) => revision + 1);
    } catch (failure) { setError(messageOf(failure)); }
    finally { setSavingAssessment(false); }
  }
  function showEvidence(evidenceId: string) {
    setSelectedEvidence(evidenceId);
    if (evidenceId.startsWith("s_")) {
      setTimeline("code");
      setSelectedSnapshot(evidenceId);
    } else if (evidenceId.startsWith("r_")) setTimeline("runs");
    else setTimeline("conversation");
    requestAnimationFrame(() => {
      const target =
        document.getElementById(`evidence-${evidenceId}`) ??
        document.getElementById("evidence-timeline");
      target?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }
  function evidenceLabel(evidenceId: string) {
    const event = detail?.events.find((e) => e.id === evidenceId);
    if (event) return formatTime(event.elapsedSeconds);
    const snapshot = bundle?.snapshots.find((s) => s.id === evidenceId);
    if (snapshot) return `代码 v${snapshot.version}`;
    const run = detail?.runs.find((r) => r.id === evidenceId);
    if (run)
      return `${run.source === "hidden" ? "隐藏测试" : "运行"} · v${run.version}`;
    return "查看证据";
  }
  const evidenceLinks = (ids: string[]) => (
    <div className="evidence-links">
      {ids.map((evidenceId) => (
        <button key={evidenceId} onClick={() => showEvidence(evidenceId)}>
          <Clock3 size={12} />
          {evidenceLabel(evidenceId)}
        </button>
      ))}
    </div>
  );
  if (fatal)
    return (
      <div className="loading-screen">
        <Brand />
        <Notice>{error}</Notice>
        <Link className="button secondary" href="/">
          返回工作空间
        </Link>
      </div>
    );
  if (!detail || !bundle) return <LoadingScreen />;
  const review = bundle.review;
  const hasUnsavedAssessment = selfAssessment !== (detail.session.selfAssessment?.text ?? "");
  const hidden = detail.runs.find(
    (run) => run.source === "hidden" && run.version === detail.snapshot.version,
  );
  const hiddenPassed =
    hidden?.results.filter((result) => result.status === "passed").length ?? 0;
  const snapshot =
    bundle.snapshots.find((s) => s.id === selectedSnapshot) ?? detail.snapshot;
  const conversation = detail.events.filter((e) =>
    ["transcript", "hint", "stage", "missing_evidence"].includes(e.kind),
  );
  const latencies = detail.events
    .filter(
      (e) =>
        e.kind === "latency" &&
        e.data.toolWaitMs === 0 &&
        typeof e.data.turnEndToAudioMs === "number",
    )
    .map((e) => Number(e.data.turnEndToAudioMs))
    .sort((a, b) => a - b);
  const medianLatency = latencies.length
    ? latencies[Math.floor(latencies.length / 2)]
    : null;
  return (
    <div className="review-app">
      <header className="site-header">
        <Brand />
        <Link className="text-button" href="/">
          返回工作空间
        </Link>
        <span className="workspace-button">
          <CheckCircle2 size={16} />
          本场已结束
        </span>
      </header>
      <main className="review-main">
        {error && <Notice onClose={() => setError("")}>{error}</Notice>}
        <div className="review-heading">
          <div>
            <div className="eyebrow">REFLECT. REFINE. REPEAT.</div>
            <h1>每一轮，都有收获。</h1>
            <p>
              {detail.problem.title}
              <span>·</span>
              {dateLabel(detail.session.createdAt)}
              <span>·</span>Java / English
            </p>
            <ProblemOrigin source={detail.problem.source} />
          </div>
          <button
            className="button primary"
            onClick={() => void retry()}
            disabled={restarting}
          >
            {restarting ? (
              <Spinner label="准备中" />
            ) : (
              <>
                <RefreshCw size={17} />
                {detail.session.trainingGoal && !detail.session.trainingGoal.sourceDeletedAt ? "沿着这个目标再练" : detail.problem.retired ? "练习 LeetCode 题" : "再练一次"}
              </>
            )}
          </button>
        </div>
        {detail.session.trainingGoal && <TrainingGoalCard goal={detail.session.trainingGoal} />}
        <section className="panel self-assessment" aria-labelledby="self-assessment-title">
          <h2 id="self-assessment-title">先留下自己的判断</h2>
          <p>可以先写自评，再按需展开参考答案；看过答案后也可以补充纠错记录。这里保存你的想法，不会作为 AI 评分证据。</p>
          <label htmlFor="self-assessment-text">自评 / 纠错记录</label>
          <textarea id="self-assessment-text" value={selfAssessment} onChange={(event) => setSelfAssessment(event.target.value)} maxLength={6000} rows={5} placeholder="哪一步做得好？哪一处还不确定？下次准备用什么证据检查？" />
          <div className="reflection-actions"><button className="button secondary" disabled={savingAssessment} onClick={() => void saveAssessment()}>{savingAssessment ? "保存中…" : "保存自评"}</button>
            <small>用户自评 · 非 AI 评分{hasUnsavedAssessment ? " · 有未保存更改" : ""}{detail.session.selfAssessment ? ` · 上次保存 ${dateLabel(detail.session.selfAssessment.savedAt)}` : ""}</small></div>
        </section>
        <div className="review-metrics">
          <div>
            <Clock3 size={18} />
            <span>本场用时</span>
            <strong>{formatTime(detail.session.elapsedSeconds)}</strong>
          </div>
          <div>
            <CheckCircle2 size={18} />
            <span>最终代码 · 隐藏测试</span>
            <strong>
              {hidden?.status === "complete" ? (
                <>
                  {hiddenPassed}
                  <small> / {hidden.results.length}</small>
                </>
              ) : (
                <small>尚未完成</small>
              )}
            </strong>
          </div>
          <div>
            <Lightbulb size={18} />
            <span>分级提示</span>
            <strong>
              {detail.session.hintLevel}
              <small> / 3</small>
            </strong>
          </div>
          <div>
            <AudioLines size={18} />
            <span>已回传 API 用量</span>
            <strong>
              {totalTokens(detail.events).toLocaleString()}
              <small> tokens</small>
            </strong>
          </div>
        </div>
        {generating && (
          <div className="review-progress">
            <Spinner label="正在检查隐藏用例，并整理有证据的中文复盘…" />
            <p>可以稍后回到这条记录。你的代码和对话已保存在本机。</p>
          </div>
        )}
        <section className="panel review-summary">
          <div className="section-heading">
            <div className="icon-heading">
              <Sparkles size={22} />
              <h2>本场复盘</h2>
            </div>
            <button
              className="button secondary compact"
              disabled={generating}
              onClick={() => void generate(true)}
            >
              <RefreshCw size={14} />
              {review?.status === "complete" ? "重新生成" : "生成完整复盘"}
            </button>
          </div>
          <p>
            {review?.summary ||
              "复盘将结合真实对话、最终代码、运行结果与提示记录生成。"}
          </p>
          {review && (
            <div className="independence">
              <ShieldIcon />
              <span>{review.independence}</span>
            </div>
          )}
          {review?.limitations.length ? (
            <details className="limitations" open={review.status === "partial"}>
              <summary>
                {review.status === "partial"
                  ? "当前是部分复盘，查看待完成事项"
                  : "本次评价的证据范围"}
                <ChevronIcon />
              </summary>
              <ul>
                {review.limitations.map((item, index) => (
                  <li key={index}>{item}</li>
                ))}
              </ul>
            </details>
          ) : null}
        </section>
        {review && (
          <>
            <section className="review-score-section">
              <div className="section-heading">
                <h2>六个维度，找到下一步</h2>
                <span className="subtle-label">每个判断，都可以回到证据</span>
              </div>
              <div className="score-grid">
                {review.dimensions.map((dimension) => (
                  <article
                    className={`panel score-card ${dimension.rating}`}
                    key={dimension.area}
                  >
                    <div>
                      <h3>{AREA_LABELS[dimension.area]}</h3>
                      <span className={`pill rating-${dimension.rating}`}>
                        {ratingLabels[dimension.rating]}
                      </span>
                    </div>
                    <p>{dimension.feedback}</p>
                    {evidenceLinks(dimension.evidenceIds)}
                  </article>
                ))}
              </div>
            </section>
            {review.improvements.length > 0 && (
              <section className="panel improvements">
                <div className="icon-heading">
                  <Target size={21} />
                  <h2>下一轮，重点做好这几件事</h2>
                </div>
                {review.improvements.map((item, index) => (
                  <article key={index}>
                    <span className="improvement-mark">
                      <Check size={16} />
                    </span>
                    <div>
                      <h3>{item.title}</h3>
                      <p>{item.action}</p>
                      {evidenceLinks(item.evidenceIds)}
                      <button className="button secondary compact" disabled={restarting} onClick={() => void retry({ kind: "suggestion", sourceSessionId: id, reviewCreatedAt: review.createdAt, improvementIndex: index })}>把这条建议带进下一场</button>
                    </div>
                  </article>
                ))}
              </section>
            )}
            {review.englishExamples.length > 0 && (
              <section className="panel english-review">
                <div className="icon-heading">
                  <AudioLines size={21} />
                  <h2>让英文表达更清楚</h2>
                </div>
                {review.englishExamples.map((example, index) => (
                  <article key={index}>
                    <div>
                      <span>你的原话</span>
                      <p>“{example.original}”</p>
                    </div>
                    <div>
                      <span>可以这样表达</span>
                      <p>“{example.improved}”</p>
                    </div>
                    <p>{example.explanation}</p>
                    {evidenceLinks([example.evidenceId])}
                  </article>
                ))}
              </section>
            )}
          </>
        )}
        <section className="panel manual-goal" aria-labelledby="manual-goal-title">
          <h2 id="manual-goal-title">也可以自己定一个训练目标</h2>
          <p>没有完整复盘时仍可使用；目标由你提出，不代表模型已确认这是弱点。</p>
          <form onSubmit={(event) => { event.preventDefault(); void retry({ kind: "manual", sourceSessionId: id, title: manualTitle, action: manualAction }); }}>
            <label htmlFor="manual-goal-title-input">目标名称</label><input id="manual-goal-title-input" value={manualTitle} onChange={(event) => setManualTitle(event.target.value)} maxLength={160} placeholder="例如：先说明边界，再开始编码" required />
            <label htmlFor="manual-goal-action">下一场要做的具体动作</label><textarea id="manual-goal-action" value={manualAction} onChange={(event) => setManualAction(event.target.value)} maxLength={2000} rows={3} placeholder="描述一个能在对话、代码或运行结果中回看的动作。" required />
            <button className="button secondary" disabled={restarting || !manualTitle.trim() || !manualAction.trim()}>按我的目标重练</button>
          </form>
        </section>
        {detail.session.trainingGoal && <TrainingComparisonPanel sessionId={id} refreshKey={comparisonRevision} />}
        <details className="panel reference-section answer-disclosure">
          <summary className="icon-heading">
            <BookOpen size={21} />
            <span>按需查看参考解法与延伸</span>
          </summary>
          <div className="reference-grid">
            <div>
              <div className="topic-chips">
                {bundle.reference.topics.map((topic) => (
                  <span className="pill" key={topic}>
                    {topic}
                  </span>
                ))}
              </div>
              <p className="reference-explanation">
                {bundle.reference.explanation}
              </p>
              <div className="complexity">
                <span>
                  时间复杂度<strong>{bundle.reference.complexity.time}</strong>
                </span>
                <span>
                  额外空间<strong>{bundle.reference.complexity.space}</strong>
                </span>
              </div>
              <h3>值得留意</h3>
              <ul>
                {bundle.reference.commonMistakes.map((mistake) => (
                  <li key={mistake}>{mistake}</li>
                ))}
              </ul>
              <h3>延伸追问</h3>
              <ul>
                {bundle.reference.followUps.map((question) => (
                  <li key={question}>{question}</li>
                ))}
              </ul>
            </div>
            <div className="reference-code">
              <div>
                <FileCode2 size={16} />
                参考实现 · Java 21
              </div>
              <pre>{bundle.reference.code}</pre>
            </div>
          </div>
        </details>
        <details className="panel answer-disclosure handbook-disclosure"><summary>按需查看本题面试手册（含方案与示范对话）</summary><InterviewHandbook handbook={bundle.handbook} /></details>
        <section className="panel evidence-section" id="evidence-timeline">
          <div className="section-heading">
            <div className="icon-heading">
              <Clock3 size={21} />
              <h2>回到现场</h2>
            </div>
            <div className="tab-group">
              <button
                className={timeline === "conversation" ? "active" : ""}
                onClick={() => setTimeline("conversation")}
              >
                对话记录
              </button>
              <button
                className={timeline === "code" ? "active" : ""}
                onClick={() => setTimeline("code")}
              >
                代码版本
              </button>
              <button
                className={timeline === "runs" ? "active" : ""}
                onClick={() => setTimeline("runs")}
              >
                运行记录
              </button>
            </div>
          </div>
          {timeline === "conversation" && (
            <div className="transcript-timeline">
              {conversation.length ? (
                conversation.map((event) => (
                  <article
                    id={`evidence-${event.id}`}
                    key={event.id}
                    className={
                      selectedEvidence === event.id ? "selected-evidence" : ""
                    }
                  >
                    <time>{formatTime(event.elapsedSeconds)}</time>
                    <div>
                      <span className="transcript-speaker">
                        {event.kind === "transcript"
                          ? event.data.role === "user"
                            ? "YOU"
                            : "ALEX · 生成转录"
                          : event.kind === "hint"
                            ? `HINT ${event.data.level}`
                            : event.kind === "stage"
                              ? "阶段变化"
                              : "记录缺口"}
                      </span>
                      <p>
                        {String(
                          event.data.text ??
                            event.data.stage ??
                            event.data.reason ??
                            "",
                        )}
                      </p>
                      {event.data.role === "assistant" &&
                        detail.events.some(
                          (e) =>
                            e.data.interruptedResponseId ===
                            event.data.responseId,
                        ) && (
                          <small className="muted">
                            这轮发言被打断，生成转录可能包含未播放的部分。
                          </small>
                        )}
                    </div>
                  </article>
                ))
              ) : (
                <div className="inline-empty">
                  <AudioLines size={25} />
                  <p>本场没有保存对话，因此相关维度不能据此评分。</p>
                </div>
              )}
            </div>
          )}
          {timeline === "code" && (
            <div className="snapshot-view">
              <label>
                保存的代码版本
                <select
                  value={snapshot.id}
                  onChange={(event) => setSelectedSnapshot(event.target.value)}
                >
                  {bundle.snapshots.map((item) => (
                    <option key={item.id} value={item.id}>
                      v{item.version} · {dateLabel(item.createdAt)}
                    </option>
                  ))}
                </select>
              </label>
              <pre
                id={`evidence-${snapshot.id}`}
                className={
                  selectedEvidence === snapshot.id ? "selected-evidence" : ""
                }
              >
                {snapshot.code}
              </pre>
            </div>
          )}
          {timeline === "runs" && (
            <div className="review-runs">
              {detail.runs.length ? (
                detail.runs.map((run) => (
                  <article
                    id={`evidence-${run.id}`}
                    className={
                      selectedEvidence === run.id ? "selected-evidence" : ""
                    }
                    key={run.id}
                  >
                    <div>
                      <strong>
                        {run.source === "hidden"
                          ? "隐藏测试"
                          : run.source === "custom"
                            ? "自定义测试"
                            : "可见样例"}{" "}
                        · v{run.version}
                      </strong>
                      <span>{dateLabel(run.createdAt)}</span>
                    </div>
                    {run.results.map((result, index) => (
                      <details key={index}>
                        <summary>
                          <span
                            className={
                              result.status === "passed"
                                ? "accent-text"
                                : "error-text"
                            }
                          >
                            {result.status === "passed" ? (
                              <CheckCircle2 size={15} />
                            ) : (
                              <X size={15} />
                            )}
                          </span>
                          {result.name}
                          <span className="run-case-status">
                            {caseLabel(result.status)}
                          </span>
                        </summary>
                        <pre>
                          输入：{JSON.stringify(result.input)}
                          {"\n"}预期：{JSON.stringify(result.expected)}
                          {"\n"}实际：{JSON.stringify(result.actual)}
                          {result.stdout ? `\nstdout: ${result.stdout}` : ""}
                          {result.stderr ? `\n${result.stderr}` : ""}
                        </pre>
                      </details>
                    ))}
                  </article>
                ))
              ) : (
                <p className="muted">本场尚无运行记录。</p>
              )}
            </div>
          )}
        </section>
        <p className="review-footnote">
          {medianLatency !== null
            ? `无工具等待的语音响应中位数：${(medianLatency / 1000).toFixed(2)} 秒（${latencies.length} 次观测）。`
            : "本场没有足够的语音响应计时数据。"}{" "}
          评分用于练习反馈；证据不足的维度会明确保留。
        </p>
      </main>
      <footer className="site-footer">
        <Brand compact />
        <span>把反馈带进下一轮。</span>
      </footer>
    </div>
  );
}
function ShieldIcon() {
  return <CheckCircle2 size={17} />;
}
function ChevronIcon() {
  return <Code2 size={14} />;
}
function Check({ size }: { size: number }) {
  return <CheckCircle2 size={size} />;
}
