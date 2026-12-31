"use client";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AudioLines,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Code2,
  Command,
  Headphones,
  History,
  Mic,
  Play,
  RefreshCw,
  Settings2,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { api, type Health, messageOf } from "@/lib/client";
import type {
  Difficulty,
  InterviewSession,
  PublicProblem,
  Review,
} from "@/lib/types";
import { formatTime, STAGES } from "@/lib/interview";
import { Brand, dateLabel, Notice, Spinner, ProblemOrigin } from "./ui";

type HistoryItem = InterviewSession & {
  title: string;
  difficulty: Difficulty;
  review: Review | null;
};
export function Dashboard() {
  const router = useRouter();
  const [tab, setTab] = useState<"practice" | "history" | "problems">(
    "practice",
  );
  const [problems, setProblems] = useState<PublicProblem[]>([]);
  const [sessions, setSessions] = useState<HistoryItem[]>([]);
  const [health, setHealth] = useState<Health | null>(null);
  const [difficulty, setDifficulty] = useState<Difficulty>("medium");
  const [problemId, setProblemId] = useState("");
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");
  const [settings, setSettings] = useState(false);
  const [mic, setMic] = useState<"untested" | "testing" | "ready">("untested");
  const refreshHealth = useCallback(async () => {
    setChecking(true);
    try {
      setHealth(await api<Health>("/health"));
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setChecking(false);
    }
  }, []);
  useEffect(() => {
    void Promise.all([
      api<PublicProblem[]>("/problems"),
      api<HistoryItem[]>("/sessions"),
    ])
      .then(([p, s]) => {
        setProblems(p);
        setSessions(s);
      })
      .catch((e) => setError(messageOf(e)));
    void refreshHealth();
  }, [refreshHealth]);
  async function start(id?: string) {
    setBusy(true);
    setError("");
    try {
      const session = await api<InterviewSession>("/sessions", "POST", {
        difficulty,
        problemId: id || problemId || undefined,
      });
      router.push(`/interview/${session.id}`);
    } catch (e) {
      setError(messageOf(e));
      setBusy(false);
    }
  }
  async function checkMic() {
    setMic("testing");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
      setMic("ready");
    } catch {
      setMic("untested");
      setError(
        "请在浏览器中允许麦克风权限，再次检测即可。你也可以先进入面试室查看题目和编辑器。",
      );
    }
  }
  async function remove(id: string) {
    if (!confirm("删除这场面试及其代码、对话和复盘记录？此操作无法恢复。"))
      return;
    try {
      await api(`/sessions/${id}`, "DELETE");
      setSessions((old) => old.filter((s) => s.id !== id));
      localStorage.removeItem(`roundtable:draft:${id}`);
      localStorage.removeItem(`roundtable:events:${id}`);
    } catch (e) {
      setError(messageOf(e));
    }
  }
  const completed = sessions.filter((s) => s.status === "ended");
  const weakTopics = [
    ...new Set(completed.flatMap((s) => s.review?.weakTopics ?? [])),
  ].slice(0, 6);
  return (
    <div className="dashboard">
      <header className="site-header">
        <Brand />
        <nav className="main-nav" aria-label="主导航">
          <button
            className={tab === "practice" ? "active" : ""}
            onClick={() => setTab("practice")}
          >
            <AudioLines size={17} />
            模拟面试
          </button>
          <button
            className={tab === "history" ? "active" : ""}
            onClick={() => setTab("history")}
          >
            <History size={17} />
            练习记录
            {completed.length > 0 && (
              <span className="count">{completed.length}</span>
            )}
          </button>
          <button
            className={tab === "problems" ? "active" : ""}
            onClick={() => setTab("problems")}
          >
            <BookOpen size={17} />
            精选题库
          </button>
        </nav>
        <button className="workspace-button" onClick={() => setSettings(true)}>
          <span className="local-dot" />
          本地工作空间
          <Settings2 size={16} />
        </button>
      </header>
      <main className="dashboard-main">
        {error && <Notice onClose={() => setError("")}>{error}</Notice>}
        {tab === "practice" && (
          <>
            <section className="hero">
              <div>
                <div className="eyebrow">
                  <span />
                  PRACTICE WITH PRESENCE
                </div>
                <h1>
                  让下一轮面试，
                  <br />
                  <span>更从容一点。</span>
                </h1>
                <p>
                  真实的对话，专注的思考，扎实的代码。
                  <br />和 AI 面试官一起，完成一次完整的 SDE 技术面试。
                </p>
                <div className="hero-tags">
                  <span>
                    <Headphones size={15} />
                    英文实时语音
                  </span>
                  <span>
                    <Code2 size={15} />
                    Java 编程
                  </span>
                  <span>
                    <Sparkles size={15} />
                    中文深度复盘
                  </span>
                </div>
              </div>
              <div className="hero-art" aria-hidden="true">
                <div className="orbit orbit-one" />
                <div className="orbit orbit-two" />
                <div className="hero-orb">
                  <AudioLines size={50} strokeWidth={1.2} />
                </div>
                <span className="art-label art-label-top">THINK OUT LOUD</span>
                <span className="art-label art-label-bottom">
                  <span />
                  ONE CONVERSATION AT A TIME
                </span>
                <span className="floating-code">
                  while (learning) &#123;
                  <br />
                  &nbsp;&nbsp;practice();
                  <br />
                  &#125;
                </span>
              </div>
            </section>
            <section className="start-grid">
              <div className="panel setup-panel">
                <div className="section-heading">
                  <div>
                    <span className="eyebrow">YOUR NEXT SESSION</span>
                    <h2>准备好，开始这一轮</h2>
                  </div>
                  <span className="pill accent">
                    <ShieldCheck size={14} />
                    严格模拟
                  </span>
                </div>
                <div className="setup-fields">
                  <label>
                    题目难度
                    <div className="select-wrap">
                      <select
                        value={difficulty}
                        onChange={(e) => {
                          setDifficulty(e.target.value as Difficulty);
                          setProblemId("");
                        }}
                      >
                        <option value="medium">Medium · 中等</option>
                        <option value="easy">Easy · 简单</option>
                      </select>
                      <ChevronDown size={16} />
                    </div>
                  </label>
                  <label>
                    选择题目
                    <div className="select-wrap">
                      <select
                        value={problemId}
                        onChange={(e) => setProblemId(e.target.value)}
                      >
                        <option value="">随机抽题 · 优先未练过</option>
                        {problems
                          .filter((p) => p.difficulty === difficulty)
                          .map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.source ? `#${p.source.number} ` : ""}
                              {p.title}
                            </option>
                          ))}
                      </select>
                      <ChevronDown size={16} />
                    </div>
                  </label>
                </div>
                <div className="session-facts">
                  <div>
                    <Clock3 size={18} />
                    <strong>45 分钟</strong>
                    <span>完整面试流程</span>
                  </div>
                  <div>
                    <Code2 size={18} />
                    <strong>Java 21</strong>
                    <span>独立运行环境</span>
                  </div>
                  <div>
                    <Mic size={18} />
                    <strong>English</strong>
                    <span>自然语音交流</span>
                  </div>
                </div>
                <div className="setup-bottom">
                  <p>
                    <Check size={15} />
                    代码自动保存<span>·</span>结束后查看完整解法
                  </p>
                  <button
                    className="button primary large"
                    onClick={() => void start()}
                    disabled={busy || !problems.length}
                  >
                    {busy ? (
                      <Spinner label="准备面试室" />
                    ) : (
                      <>
                        <Play size={17} fill="currentColor" />
                        进入面试室
                      </>
                    )}
                  </button>
                </div>
              </div>
              <div className="panel ready-panel">
                <div className="section-heading">
                  <div>
                    <span className="eyebrow">A MOMENT TO PREPARE</span>
                    <h2>面试前的小准备</h2>
                  </div>
                  <Headphones size={23} className="muted" />
                </div>
                <div className="readiness-item">
                  <span className={`check-icon ${mic === "ready" ? "ok" : ""}`}>
                    <Mic size={17} />
                  </span>
                  <div>
                    <strong>麦克风</strong>
                    <p>
                      {mic === "ready"
                        ? "权限已开启，准备好表达思路"
                        : "找一个安静的地方，戴上耳机"}
                    </p>
                  </div>
                  <button
                    className="text-button"
                    onClick={() => void checkMic()}
                    disabled={mic === "testing"}
                  >
                    {mic === "testing"
                      ? "检测中"
                      : mic === "ready"
                        ? "重测"
                        : "检测"}
                  </button>
                </div>
                <div className="readiness-item">
                  <span
                    className={`check-icon ${health?.voiceConfigured ? "ok" : ""}`}
                  >
                    <AudioLines size={17} />
                  </span>
                  <div>
                    <strong>实时面试官</strong>
                    <p>
                      {!health
                        ? "正在检查配置…"
                        : health.voiceConfigured
                          ? "语音服务已配置"
                          : "配置 API Key 后开启语音"}
                    </p>
                  </div>
                  {health?.voiceConfigured ? (
                    <Check size={16} className="accent-text" />
                  ) : (
                    <button
                      className="text-button"
                      onClick={() => setSettings(true)}
                    >
                      设置
                    </button>
                  )}
                </div>
                <div className="readiness-item">
                  <span
                    className={`check-icon ${health?.runner.ready ? "ok" : ""}`}
                  >
                    <Code2 size={17} />
                  </span>
                  <div>
                    <strong>Java 运行环境</strong>
                    <p>
                      {!health
                        ? "正在检查环境…"
                        : health.runner.ready
                          ? "隔离沙箱已就绪"
                          : "启动 Docker 后即可运行代码"}
                    </p>
                  </div>
                  <button
                    className="text-button"
                    disabled={checking}
                    onClick={() => void refreshHealth()}
                    aria-label="重新检测环境"
                  >
                    <RefreshCw size={15} className={checking ? "spin" : ""} />
                  </button>
                </div>
                <div className="prepare-note">
                  <span>ONE SMALL REMINDER</span>
                  <p>
                    先说出你的思路，再开始写代码。
                    <br />
                    思考时安静一会儿，也完全没关系。
                  </p>
                </div>
              </div>
            </section>
            <section className="flow-strip">
              <div>
                <span className="eyebrow">THE INTERVIEW FLOW</span>
                <h3>每一步，都像真实面试</h3>
              </div>
              <div className="flow-stages">
                {STAGES.map((stage) => (
                  <div key={stage.id}>
                    <span className="flow-node" />
                    <strong>{stage.label}</strong>
                    <small>约 {stage.minutes} min</small>
                  </div>
                ))}
              </div>
            </section>
            <section className="recent-section">
              <div className="section-heading">
                <h2>继续你的练习</h2>
                <button
                  className="text-button"
                  onClick={() => setTab("history")}
                >
                  全部记录
                </button>
              </div>
              {sessions.length ? (
                <div className="history-list">
                  {sessions.slice(0, 3).map((session) => (
                    <HistoryRow
                      key={session.id}
                      session={session}
                      remove={remove}
                    />
                  ))}
                </div>
              ) : (
                <div className="empty-history">
                  <History size={23} />
                  <div>
                    <strong>你的第一轮，从这里开始</strong>
                    <p>每一次思考、每一版代码和每一份反馈，都会留在这里。</p>
                  </div>
                  <span className="kbd">
                    <Command size={13} />
                    专注练习
                  </span>
                </div>
              )}
            </section>
          </>
        )}
        {tab === "history" && (
          <>
            <div className="page-heading">
              <span className="eyebrow">YOUR PRACTICE JOURNEY</span>
              <h1>每一轮，都算数。</h1>
              <p>
                已完成 {completed.length} 场面试 · 累计练习{" "}
                {Math.round(
                  completed.reduce((n, s) => n + s.elapsedSeconds, 0) / 60,
                )}{" "}
                分钟
              </p>
            </div>
            {weakTopics.length > 0 && (
              <div className="weak-topics">
                <span>下一步可以专注</span>
                {weakTopics.map((tag) => (
                  <span className="pill" key={tag}>
                    {tag}
                  </span>
                ))}
              </div>
            )}
            <div className="history-list">
              {sessions.length ? (
                sessions.map((session) => (
                  <HistoryRow
                    key={session.id}
                    session={session}
                    remove={remove}
                  />
                ))
              ) : (
                <div className="empty-state">
                  <History size={36} />
                  <h2>还没有练习记录</h2>
                  <p>完成一场面试，回头看看自己的进步。</p>
                  <button
                    className="button primary"
                    onClick={() => setTab("practice")}
                  >
                    开始练习
                  </button>
                </div>
              )}
            </div>
          </>
        )}
        {tab === "problems" && (
          <>
            <div className="page-heading">
              <span className="eyebrow">CURATED FOR YOUR NEXT ROUND</span>
              <h1>认真练好，每一道。</h1>
              <p>
                20 道 LeetCode 精选题 · 5 道简单 / 15 道中等 · 选自官方 Top
                Interview 150 与 LeetCode 75
              </p>
            </div>
            <div className="problem-grid">
              {problems.map((problem) => (
                <article className="panel problem-card" key={problem.id}>
                  <div>
                    <span
                      className={`pill ${problem.difficulty === "easy" ? "accent" : "amber"}`}
                    >
                      {problem.difficulty === "easy" ? "Easy" : "Medium"}
                    </span>
                    {sessions.some(
                      (s) => s.problemId === problem.id && s.status === "ended",
                    ) && <CheckCircle2 size={17} className="accent-text" />}
                  </div>
                  <h3>{problem.title}</h3>
                  <ProblemOrigin source={problem.source} />
                  <p>{problem.description[0]}</p>
                  <button
                    className="button secondary"
                    onClick={() => void start(problem.id)}
                    disabled={busy}
                  >
                    用这道题面试
                  </button>
                </article>
              ))}
            </div>
          </>
        )}
      </main>
      <footer className="site-footer">
        <span>
          roundtable. <span className="muted">一点练习，多一点底气。</span>
        </span>
        <span>
          <ShieldCheck size={14} />
          记录保存在本机 · 默认不保存录音
        </span>
      </footer>
      {settings && (
        <div className="modal-backdrop" onClick={() => setSettings(false)}>
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="settings-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="section-heading">
              <h2 id="settings-title">设置本地练习环境</h2>
              <button
                className="icon-button"
                onClick={() => setSettings(false)}
                aria-label="关闭设置"
              >
                <X size={20} />
              </button>
            </div>
            <p>
              语音和 AI 复盘使用你的 OpenAI API 账户。密钥只保存在本机服务端。
            </p>
            <label>在项目目录复制配置文件</label>
            <pre>cp .env.example .env.local</pre>
            <label>在 .env.local 中填入</label>
            <pre>OPENAI_API_KEY=你的_API_Key</pre>
            <p>
              保存后重新运行 <code>npm run dev</code>。API
              使用按账户计费，面试记录中可以查看已回传的 token 用量。
            </p>
            <label>启动 Docker Desktop，然后准备 Java 环境</label>
            <pre>docker pull eclipse-temurin:21-jdk</pre>
            <div className="settings-status">
              <span
                className={health?.voiceConfigured ? "accent-text" : "muted"}
              >
                语音：{health?.voiceConfigured ? "已配置" : "待配置"}
              </span>
              <span className={health?.runner.ready ? "accent-text" : "muted"}>
                Java：{health?.runner.ready ? "已就绪" : "待准备"}
              </span>
            </div>
            <button
              className="button primary full"
              onClick={() => void refreshHealth()}
              disabled={checking}
            >
              {checking ? <Spinner label="检测中" /> : "重新检测"}
            </button>
          </section>
        </div>
      )}
    </div>
  );
}
function HistoryRow({
  session,
  remove,
}: {
  session: HistoryItem;
  remove: (id: string) => Promise<void>;
}) {
  return (
    <article className="history-row">
      <span className="history-icon">
        {session.status === "ended" ? (
          <CheckCircle2 size={22} />
        ) : (
          <AudioLines size={22} />
        )}
      </span>
      <div className="history-title">
        <Link
          href={`/${session.status === "ended" ? "review" : "interview"}/${session.id}`}
        >
          {session.title}
        </Link>
        <p>
          {dateLabel(session.createdAt)}
          <span>·</span>Java<span>·</span>
          {formatTime(session.elapsedSeconds)}
        </p>
        {session.trainingGoal && <p className="history-training-goal">训练目标：{session.trainingGoal.title}{session.trainingGoal.sourceDeletedAt ? " · 来源已删除" : " · 待验证"}</p>}
      </div>
      <span className="pill">
        {session.status === "ended"
          ? session.review?.status === "complete"
            ? "已复盘"
            : "待复盘"
          : session.status === "ready"
            ? "待开始"
            : "可继续"}
      </span>
      <Link
        className="button secondary"
        href={`/${session.status === "ended" ? "review" : "interview"}/${session.id}`}
      >
        {session.status === "ended" ? "查看复盘" : "继续面试"}
      </Link>
      <button
        className="icon-button danger-hover"
        aria-label={`删除 ${session.title} 的面试记录`}
        onClick={() => void remove(session.id)}
      >
        <Trash2 size={16} />
      </button>
    </article>
  );
}
