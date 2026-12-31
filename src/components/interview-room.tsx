"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import {
  AudioLines,
  Check,
  CheckCircle2,
  ChevronDown,
  Circle,
  Clock3,
  Code2,
  FileCode2,
  FlaskConical,
  Lightbulb,
  Maximize2,
  Mic,
  MicOff,
  Pause,
  Play,
  Send,
  ShieldCheck,
  Square,
  Subtitles,
  Volume2,
  WifiOff,
  X,
} from "lucide-react";
import { api, ApiError, type Health, messageOf } from "@/lib/client";
import { DURATION_SECONDS, formatTime, STAGES } from "@/lib/interview";
import type {
  CodeSnapshot,
  InterviewSession,
  RunResult,
  SessionDetail,
  SessionEvent,
  TestCase,
} from "@/lib/types";
import { useVoice } from "@/hooks/use-voice";
import { Brand, LoadingScreen, Notice, Spinner, ProblemOrigin } from "./ui";
import { TrainingGoalCard } from "./training-goal";
const CodeEditor = dynamic(
  () => import("./code-editor").then((module) => module.CodeEditor),
  {
    ssr: false,
    loading: () => (
      <div className="editor-loading">
        <Spinner label="准备编辑器…" />
      </div>
    ),
  },
);
type Draft = { code: string; baseVersion: number; updatedAt: string };

export function InterviewRoom({ id }: { id: string }) {
  const router = useRouter();
  const [detail, setDetail] = useState<SessionDetail | null>(null);
  const [health, setHealth] = useState<Health | null>(null);
  const [code, setCode] = useState("");
  const codeRef = useRef("");
  const snapshotRef = useRef<CodeSnapshot | null>(null);
  const sessionRef = useRef<InterviewSession | null>(null);
  const clockBase = useRef({ seconds: 0, at: Date.now(), active: false });
  const elapsedRef = useRef(0);
  const [elapsed, setElapsed] = useState(0);
  const [saveState, setSaveState] = useState<"saved" | "saving" | "local">(
    "saved",
  );
  const saving = useRef<Promise<CodeSnapshot> | null>(null);
  const [error, setError] = useState("");
  const [fatal, setFatal] = useState(false);
  const [conflict, setConflict] = useState<Draft | null>(null);
  const conflictRef = useRef(false);
  const [running, setRunning] = useState(false);
  const [testTab, setTestTab] = useState<"samples" | "custom" | "results">(
    "samples",
  );
  const [customText, setCustomText] = useState("");
  const [selectedCase, setSelectedCase] = useState(0);
  const [subtitles, setSubtitles] = useState(true);
  const [textInput, setTextInput] = useState("");
  const [ending, setEnding] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [hintBusy, setHintBusy] = useState(false);
  const [focusCode, setFocusCode] = useState(false);
  const finishing = useRef(false);
  const previousStage = useRef("");
  const draftKey = `roundtable:draft:${id}`;

  const applySession = useCallback((session: InterviewSession) => {
    sessionRef.current = session;
    clockBase.current = {
      seconds: session.elapsedSeconds,
      at: Date.now(),
      active: session.status === "active",
    };
    elapsedRef.current = session.elapsedSeconds;
    setElapsed(session.elapsedSeconds);
    setDetail((old) => (old ? { ...old, session } : old));
  }, []);
  const applyEvent = useCallback((event: SessionEvent) => {
    setDetail((old) =>
      old
        ? {
            ...old,
            events: [
              ...old.events.filter((e) => e.id !== event.id),
              event,
            ].sort((a, b) => a.elapsedSeconds - b.elapsedSeconds),
            session:
              event.kind === "hint"
                ? {
                    ...old.session,
                    hintLevel: Math.max(
                      old.session.hintLevel,
                      Number(event.data.level),
                    ),
                  }
                : old.session,
          }
        : old,
    );
  }, []);
  const applyRun = useCallback((run: RunResult) => {
    setDetail((old) =>
      old
        ? { ...old, runs: [run, ...old.runs.filter((r) => r.id !== run.id)] }
        : old,
    );
    setTestTab("results");
    setSelectedCase(0);
  }, []);
  const preserveDraft = useCallback(() => {
    try {
      localStorage.setItem(
        draftKey,
        JSON.stringify({
          code: codeRef.current,
          baseVersion: snapshotRef.current?.version ?? 1,
          updatedAt: new Date().toISOString(),
        }),
      );
    } catch {
      setError("本地草稿空间不足，请先复制代码备份，再释放浏览器存储空间。");
    }
  }, [draftKey]);
  const flushCode = useCallback(
    async function flush(): Promise<CodeSnapshot> {
      if (conflictRef.current) throw new Error("请先选择要恢复的代码版本。");
      if (!snapshotRef.current) throw new Error("面试尚未加载完成。");
      if (saving.current) {
        await saving.current;
        return flush();
      }
      if (codeRef.current === snapshotRef.current.code)
        return snapshotRef.current;
      const content = codeRef.current;
      setSaveState("saving");
      const task = api<CodeSnapshot>(`/sessions/${id}/snapshot`, "POST", {
        code: content,
        baseVersion: snapshotRef.current.version,
      });
      saving.current = task;
      let saved: CodeSnapshot;
      try {
        const snapshot = await task;
        saved = snapshot;
        snapshotRef.current = snapshot;
        setDetail((old) => (old ? { ...old, snapshot } : old));
        if (codeRef.current === content) {
          localStorage.removeItem(draftKey);
          setSaveState("saved");
        } else preserveDraft();
      } catch (e) {
        setSaveState("local");
        preserveDraft();
        if (e instanceof ApiError && e.code === "version_conflict") {
          const latest = await api<SessionDetail>(`/sessions/${id}`);
          snapshotRef.current = latest.snapshot;
          conflictRef.current = true;
          setConflict({
            code: codeRef.current,
            baseVersion: latest.snapshot.version,
            updatedAt: new Date().toISOString(),
          });
        }
        throw e;
      } finally {
        saving.current = null;
      }
      if (saved.code !== codeRef.current) return flush();
      return saved;
    },
    [draftKey, id, preserveDraft],
  );

  const voice = useVoice({
    sessionId: id,
    elapsed: () => elapsedRef.current,
    save: flushCode,
    onSession: applySession,
    onEvent: applyEvent,
    onRun: applyRun,
    onError: setError,
  });
  useEffect(() => {
    let mounted = true;
    void api<SessionDetail>(`/sessions/${id}`)
      .then(async (data) => {
        if (!mounted) return;
        if (data.session.status === "ended") {
          router.replace(`/review/${id}`);
          return;
        }
        if (data.session.status === "active")
          data.session = await api<InterviewSession>(
            `/sessions/${id}/status`,
            "POST",
            { status: "paused" },
          );
        if (!mounted) return;
        setDetail(data);
        snapshotRef.current = data.snapshot;
        applySession(data.session);
        previousStage.current = data.session.stage;
        let initial = data.snapshot.code;
        try {
          const draft = JSON.parse(
            localStorage.getItem(draftKey) || "null",
          ) as Draft | null;
          if (
            draft &&
            typeof draft.code === "string" &&
            draft.code !== data.snapshot.code
          ) {
            if (draft.baseVersion === data.snapshot.version) {
              initial = draft.code;
              setSaveState("local");
            } else {
              conflictRef.current = true;
              setConflict(draft);
            }
          }
        } catch {
          /* A malformed draft never overwrites a saved snapshot. */
        }
        codeRef.current = initial;
        setCode(initial);
        setCustomText(
          JSON.stringify(
            [
              {
                name: "My test",
                input: data.problem.examples[0].input,
                expected: data.problem.examples[0].expected,
              },
            ],
            null,
            2,
          ),
        );
      })
      .catch((e) => {
        if (mounted) {
          setError(messageOf(e));
          setFatal(true);
        }
      });
    void api<Health>("/health")
      .then((data) => {
        if (mounted) setHealth(data);
      })
      .catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, [applySession, draftKey, id, router]);
  useEffect(() => {
    if (
      !snapshotRef.current ||
      code === snapshotRef.current.code ||
      conflictRef.current
    )
      return;
    const timer = setTimeout(() => {
      void flushCode()
        .then(() => {
          if (voice.isConnected) return voice.syncContext();
        })
        .catch((e) => setError(messageOf(e)));
    }, 700);
    return () => clearTimeout(timer);
  }, [code, flushCode, voice.isConnected, voice.syncContext]);
  useEffect(() => {
    const clock = setInterval(() => {
      const base = clockBase.current;
      const value = Math.min(
        DURATION_SECONDS,
        base.seconds +
          (base.active ? Math.max(0, (Date.now() - base.at) / 1000) : 0),
      );
      elapsedRef.current = value;
      setElapsed(value);
    }, 250);
    const heartbeat = setInterval(() => {
      if (sessionRef.current?.status !== "active") return;
      void flushCode()
        .then(() =>
          api<InterviewSession>(`/sessions/${id}/heartbeat`, "POST", {}),
        )
        .then(applySession)
        .catch(() => {
          /* Draft persists; connection lease provides a pause. */
        });
    }, 5000);
    const leave = (event: BeforeUnloadEvent) => {
      if (codeRef.current !== snapshotRef.current?.code) {
        preserveDraft();
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", leave);
    return () => {
      clearInterval(clock);
      clearInterval(heartbeat);
      window.removeEventListener("beforeunload", leave);
    };
  }, [applySession, flushCode, id, preserveDraft]);
  useEffect(() => {
    const stage = detail?.session.stage;
    if (!stage || stage === previousStage.current || stage === "ended") return;
    previousStage.current = stage;
    if (voice.isConnected)
      void voice.requestResponse(
        `The application advanced the interview to ${stage}. Briefly transition when the candidate finishes speaking. Remaining time is ${formatTime(2700 - elapsedRef.current)}. Do not reveal a solution.`,
      );
  }, [detail?.session.stage, voice.isConnected, voice.requestResponse]);
  useEffect(() => {
    if (detail?.session.status === "ended" && !finishing.current)
      void finish(true);
    // Finish follows the authoritative server clock.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail?.session.status]);

  function editCode(value: string) {
    codeRef.current = value;
    setCode(value);
    setSaveState("local");
    preserveDraft();
    voice.noteActivity();
  }
  async function run() {
    setRunning(true);
    setError("");
    try {
      const custom = testTab === "custom";
      let cases: TestCase[] | undefined;
      if (custom) {
        try {
          cases = JSON.parse(customText);
        } catch {
          throw new Error("自定义测试需要是 JSON 数组，请检查引号和逗号。");
        }
      }
      const snapshot = await flushCode();
      const result = await api<RunResult>(`/sessions/${id}/run`, "POST", {
        snapshotId: snapshot.id,
        source: custom ? "custom" : "samples",
        cases,
      });
      applyRun(result);
      if (voice.isConnected) await voice.syncContext();
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setRunning(false);
    }
  }
  async function hint() {
    setHintBusy(true);
    try {
      await flushCode();
      const event = await api<SessionEvent>(`/sessions/${id}/hint`, "POST", {
        requestId: crypto.randomUUID(),
      });
      applyEvent(event);
      if (voice.isConnected)
        await voice.requestResponse(
          `The candidate explicitly requested a hint using the button. The server released level ${event.data.level}: ${event.data.text}. Say this hint briefly, without adding further steps. Do not call request_hint again for this request.`,
        );
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setHintBusy(false);
    }
  }
  async function advance() {
    try {
      await flushCode();
      applySession(
        await api<InterviewSession>(`/sessions/${id}/stage`, "POST", {}),
      );
    } catch (e) {
      setError(messageOf(e));
    }
  }
  async function finish(alreadyEnded = false) {
    if (finishing.current) return;
    finishing.current = true;
    setEnding(true);
    setConfirmEnd(false);
    try {
      if (!alreadyEnded) await flushCode();
      await voice.flushEvents();
      await voice.disconnect();
      await api(`/sessions/${id}/status`, "POST", { status: "ended" });
      if (codeRef.current === snapshotRef.current?.code)
        localStorage.removeItem(draftKey);
      router.push(`/review/${id}`);
    } catch (e) {
      setError(messageOf(e));
      finishing.current = false;
      setEnding(false);
    }
  }
  function resolveConflict(useLocal: boolean) {
    if (!snapshotRef.current) return;
    const restored = useLocal ? conflict!.code : snapshotRef.current.code;
    conflictRef.current = false;
    setConflict(null);
    codeRef.current = restored;
    setCode(restored);
    if (useLocal) {
      preserveDraft();
      void flushCode().catch((e) => setError(messageOf(e)));
    } else {
      localStorage.removeItem(draftKey);
      setSaveState("saved");
    }
  }
  if (fatal)
    return (
      <div className="loading-screen">
        <Brand />
        <Notice>{error}</Notice>
        <button className="button secondary" onClick={() => router.push("/")}>
          返回工作空间
        </button>
      </div>
    );
  if (!detail) return <LoadingScreen />;
  const { session, problem, runs, events } = detail;
  const lastRun = runs.find((run) => run.source !== "hidden");
  const result = lastRun?.results[selectedCase];
  const currentStage = STAGES.findIndex((stage) => stage.id === session.stage);
  const hints = events.filter((event) => event.kind === "hint");
  const transcripts = events
    .filter((event) => event.kind === "transcript")
    .slice(-5);
  const voiceLabel = {
    offline: "等待连接",
    connecting: "正在连接",
    listening: "正在聆听",
    thinking: "思考中",
    speaking: "Alex 正在说话",
    error: "连接已中断",
  }[voice.state];
  return (
    <div className={`interview-app ${focusCode ? "focus-code" : ""}`}>
      <header className="room-header">
        <Brand compact />
        <div className="room-session-name">
          <span className="small-dot" />
          MOCK INTERVIEW
          <span className="divider" />
          Java · English
        </div>
        <div
          className={`timer ${DURATION_SECONDS - elapsed < 300 ? "urgent" : ""}`}
        >
          <Clock3 size={16} />
          {formatTime(DURATION_SECONDS - elapsed)}
          <span>/ 45:00</span>
        </div>
        <button
          className="button secondary compact"
          onClick={() => setConfirmEnd(true)}
          disabled={ending}
        >
          {ending ? (
            <Spinner label="保存中" />
          ) : (
            <>
              <Square size={13} />
              结束面试
            </>
          )}
        </button>
      </header>
      {error && (
        <div className="room-notice">
          <Notice onClose={() => setError("")}>{error}</Notice>
        </div>
      )}
      <div className="stage-bar">
        {STAGES.map((stage, index) => (
          <div
            key={stage.id}
            className={
              index === currentStage
                ? "current"
                : index < currentStage
                  ? "done"
                  : ""
            }
          >
            {index < currentStage ? (
              <CheckCircle2 size={15} />
            ) : (
              <Circle size={12} />
            )}
            <span>{stage.label}</span>
            {index === currentStage && <small>IN PROGRESS</small>}
          </div>
        ))}
        <button
          className="text-button"
          onClick={() => void advance()}
          disabled={session.stage === "followup" || ending}
        >
          下一阶段
        </button>
      </div>
      <main className="room-grid">
        <section className="problem-pane">
          <div className="pane-heading">
            <span>
              <BookIcon />
              题目
            </span>
            <span className="subtle-label">01 / 01</span>
          </div>
          <div className="problem-content">
            <span className="eyebrow">YOUR CHALLENGE</span>
            <h1>{problem.title}</h1>
            <ProblemOrigin source={problem.source} summary />
            {session.trainingGoal && <TrainingGoalCard goal={session.trainingGoal} compact />}
            <div className="problem-meta">
              <span className="pill">
                {problem.difficulty === "medium" ? "Medium" : "Easy"}
              </span>
              <span>Java 21</span>
            </div>
            {problem.description.map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
            <h3>{problem.source ? "Local practice examples" : "Examples"}</h3>
            {problem.examples.map((example, index) => (
              <div className="example" key={example.name}>
                <span>Example {index + 1}</span>
                <pre>
                  <b>Input</b>
                  {"\n"}
                  {JSON.stringify(example.input, null, 2)}
                  {"\n\n"}
                  <b>Output</b>
                  {"\n"}
                  {JSON.stringify(example.expected)}
                </pre>
              </div>
            ))}
            <h3>Constraints</h3>
            <ul className="constraints">
              {problem.constraints.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <div className="helper-types">
              <Code2 size={16} />
              <p>
                链表和树节点已提供。
                <br />
                <code>ListNode: val, next</code>
                <br />
                <code>TreeNode: val, left, right</code>
              </p>
            </div>
          </div>
          <div className="strict-note">
            <ShieldCheck size={15} />
            <span>思路由你提出，面试官会适时追问。</span>
          </div>
        </section>
        <section className="code-pane">
          <div className="pane-heading">
            <span className="file-tab">
              <FileCode2 size={17} />
              Solution.java
            </span>
            <div>
              <span
                className={`save-status ${saveState === "local" ? "pending" : ""}`}
              >
                {saveState === "saving" ? (
                  "保存中…"
                ) : saveState === "local" ? (
                  "已保留本地草稿"
                ) : (
                  <>
                    <Check size={13} />
                    已保存 · v{detail.snapshot.version}
                  </>
                )}
              </span>
              <button
                className="icon-button"
                aria-label={focusCode ? "退出专注模式" : "专注代码"}
                onClick={() => setFocusCode(!focusCode)}
              >
                <Maximize2 size={15} />
              </button>
            </div>
          </div>
          <div className="editor-container">
            <CodeEditor
              value={code}
              onChange={editCode}
              readOnly={
                ending || Boolean(conflict) || session.status === "ended"
              }
            />
          </div>
          <div className="editor-status">
            <span>
              Java 21
              <span className="divider" />
              UTF-8
            </span>
            <span>严格模拟 · 无 AI 补全</span>
          </div>
          <div className="test-panel">
            <div className="test-toolbar">
              <div className="tab-group">
                <button
                  className={testTab === "samples" ? "active" : ""}
                  onClick={() => setTestTab("samples")}
                >
                  <FlaskConical size={15} />
                  样例
                </button>
                <button
                  className={testTab === "custom" ? "active" : ""}
                  onClick={() => setTestTab("custom")}
                >
                  自定义
                </button>
                <button
                  className={testTab === "results" ? "active" : ""}
                  onClick={() => setTestTab("results")}
                >
                  运行结果{lastRun && <span className="small-dot" />}
                </button>
              </div>
              <button
                className="button primary compact"
                onClick={() => void run()}
                disabled={running || ending || Boolean(conflict)}
              >
                {running ? (
                  <Spinner label="运行中" />
                ) : (
                  <>
                    <Play size={14} fill="currentColor" />
                    运行{testTab === "custom" ? "测试" : "样例"}
                  </>
                )}
              </button>
            </div>
            <div className="test-content">
              {testTab === "samples" && (
                <>
                  <div className="case-tabs">
                    {problem.examples.map((example, index) => (
                      <button
                        key={example.name}
                        className={selectedCase === index ? "active" : ""}
                        onClick={() => setSelectedCase(index)}
                      >
                        Case {index + 1}
                      </button>
                    ))}
                  </div>
                  <pre className="sample-input">
                    {JSON.stringify(
                      problem.examples[
                        Math.min(selectedCase, problem.examples.length - 1)
                      ].input,
                      null,
                      2,
                    )}
                  </pre>
                  <p className="test-footnote">
                    仅运行可见样例。隐藏测试会在结束后的复盘中执行。
                  </p>
                </>
              )}
              {testTab === "custom" && (
                <>
                  <label className="sr-only" htmlFor="custom-tests">
                    自定义测试 JSON
                  </label>
                  <textarea
                    id="custom-tests"
                    className="custom-tests"
                    value={customText}
                    onChange={(event) => setCustomText(event.target.value)}
                    spellCheck={false}
                  />
                  <p className="test-footnote">
                    每项包含 name、input 和可选的 expected。省略 expected
                    时只展示实际输出，不判定通过。
                  </p>
                </>
              )}
              {testTab === "results" &&
                (!lastRun ? (
                  <div className="inline-empty">
                    <FlaskConical size={24} />
                    <p>运行代码后，在这里查看真实结果。</p>
                  </div>
                ) : (
                  <>
                    <div className="result-heading">
                      <span>代码版本 v{lastRun.version}</span>
                      {lastRun.version !== detail.snapshot.version && (
                        <span className="pill amber">
                          代码已更新，需要重新运行
                        </span>
                      )}
                    </div>
                    <div className="case-tabs">
                      {lastRun.results.map((item, index) => (
                        <button
                          key={index}
                          className={`${selectedCase === index ? "active" : ""} ${item.status === "passed" ? "passed" : item.status === "executed" ? "" : "failed"}`}
                          onClick={() => setSelectedCase(index)}
                        >
                          {item.status === "passed" ? (
                            <Check size={13} />
                          ) : item.status === "executed" ? (
                            <Circle size={10} />
                          ) : (
                            <X size={13} />
                          )}
                          Case {index + 1}
                        </button>
                      ))}
                    </div>
                    {result && (
                      <div className="case-detail">
                        <strong
                          className={
                            result.status === "passed"
                              ? "accent-text"
                              : result.status === "executed"
                                ? ""
                                : "error-text"
                          }
                        >
                          {caseLabel(result.status)}
                        </strong>
                        <span className="muted">
                          {result.durationMs.toFixed(1)} ms
                        </span>
                        {result.actual !== undefined && (
                          <pre>
                            实际输出：{JSON.stringify(result.actual)}
                            {result.expected !== undefined
                              ? `\n预期输出：${JSON.stringify(result.expected)}`
                              : ""}
                          </pre>
                        )}
                        {result.stdout && (
                          <pre>
                            stdout{"\n"}
                            {result.stdout}
                          </pre>
                        )}
                        {result.stderr && (
                          <pre className="error-output">{result.stderr}</pre>
                        )}
                      </div>
                    )}
                  </>
                ))}
            </div>
          </div>
        </section>
        <aside className="voice-pane">
          <div className="pane-heading">
            <span>
              <AudioLines size={17} />
              面试官
            </span>
            <span className="pill mini">AI</span>
          </div>
          <div className="interviewer-card">
            <div
              className={`voice-orb ${voice.state}`}
              style={{ "--voice-level": voice.level } as React.CSSProperties}
            >
              <div className="orb-ring" />
              <div className="orb-ring inner" />
              <AudioLines size={42} strokeWidth={1.2} />
            </div>
            <h2>Alex</h2>
            <p>SDE Interviewer</p>
            <div
              className={`voice-status ${voice.isConnected ? "connected" : ""}`}
            >
              <span />
              {voiceLabel}
            </div>
            <div className="audio-meter" aria-label="麦克风音量">
              {Array.from({ length: 17 }, (_, index) => (
                <span
                  key={index}
                  style={{
                    height: `${4 + (voice.muted ? 0 : voice.level) * (12 + Math.sin(index * 2) * 10)}px`,
                  }}
                />
              ))}
            </div>
          </div>
          <div className="voice-controls">
            {voice.isConnected ? (
              <>
                <button
                  className={`circle-button ${voice.muted ? "muted-mic" : ""}`}
                  onClick={voice.toggleMute}
                  aria-label={voice.muted ? "打开麦克风" : "静音麦克风"}
                  aria-pressed={voice.muted}
                >
                  {voice.muted ? <MicOff size={19} /> : <Mic size={19} />}
                </button>
                <button
                  className="circle-button"
                  onClick={() => void voice.disconnect()}
                  aria-label="暂停面试"
                >
                  <Pause size={18} />
                </button>
                <button
                  className="circle-button"
                  onClick={voice.restoreAudio}
                  aria-label="恢复声音"
                >
                  <Volume2 size={18} />
                </button>
              </>
            ) : (
              <button
                className="button primary full"
                disabled={
                  voice.state === "connecting" ||
                  ending ||
                  !health?.voiceConfigured ||
                  Boolean(conflict)
                }
                onClick={() => {
                  setError("");
                  void voice.connect();
                }}
              >
                {voice.state === "connecting" ? (
                  <Spinner label="连接中…" />
                ) : (
                  <>
                    <Mic size={16} />
                    {session.elapsedSeconds > 0
                      ? "重新连接，继续面试"
                      : "连接面试官"}
                  </>
                )}
              </button>
            )}
          </div>
          {!health?.voiceConfigured && health && (
            <div className="voice-setup-note">
              <WifiOff size={17} />
              <p>
                语音尚未配置。请在项目的 <code>.env.local</code> 中填入 API
                Key，重启后连接。代码编辑和运行仍可使用。
              </p>
            </div>
          )}
          <div className="caption-heading">
            <span>实时字幕</span>
            <button
              className={`icon-button ${subtitles ? "accent-text" : ""}`}
              onClick={() => setSubtitles(!subtitles)}
              aria-label={subtitles ? "关闭字幕" : "开启字幕"}
              aria-pressed={subtitles}
            >
              <Subtitles size={19} />
            </button>
          </div>
          <div className="captions" aria-live="polite">
            {subtitles ? (
              <>
                {transcripts.length === 0 && !voice.liveCaption && (
                  <p className="caption-empty">
                    连接后，和 Alex 打个招呼。
                    <br />
                    你可以随时提问或打断。
                  </p>
                )}
                {transcripts.map((event) => (
                  <div
                    className={`caption-turn ${event.data.role}`}
                    key={event.id}
                  >
                    <span>
                      {event.data.role === "user" ? "YOU" : "ALEX"}
                      <small>{formatTime(event.elapsedSeconds)}</small>
                    </span>
                    <p>{String(event.data.text)}</p>
                  </div>
                ))}
                {voice.liveCaption && voice.state === "speaking" && (
                  <div className="caption-live">{voice.liveCaption}</div>
                )}
              </>
            ) : (
              <p className="caption-empty">
                字幕已关闭。
                <br />
                对话记录仍会保存用于复盘。
              </p>
            )}
          </div>
          {voice.isConnected && (
            <form
              className="text-fallback"
              onSubmit={(event) => {
                event.preventDefault();
                const text = textInput;
                setTextInput("");
                void voice.sendText(text).catch((e) => setError(messageOf(e)));
              }}
            >
              <input
                aria-label="文字补充"
                placeholder="也可以用文字补充…"
                value={textInput}
                onChange={(event) => setTextInput(event.target.value)}
                maxLength={2000}
              />
              <button
                className="icon-button"
                disabled={!textInput.trim()}
                aria-label="发送文字"
              >
                <Send size={15} />
              </button>
            </form>
          )}
          <div className="hint-section">
            {hints.length > 0 && (
              <div className="released-hint">
                <span>
                  HINT {hints[hints.length - 1].data.level as number} / 3
                </span>
                <p>{String(hints[hints.length - 1].data.text)}</p>
              </div>
            )}
            <button
              className="button secondary full"
              onClick={() => void hint()}
              disabled={hintBusy || session.hintLevel >= 3 || ending}
            >
              {hintBusy ? (
                <Spinner label="获取提示" />
              ) : (
                <>
                  <Lightbulb size={16} />
                  请求提示
                  <span className="hint-count">{session.hintLevel}/3</span>
                </>
              )}
            </button>
            <p>提示使用情况会计入复盘。</p>
          </div>
        </aside>
      </main>
      <footer className="room-footer">
        <span>
          <ShieldCheck size={13} />
          本地自动保存 · 不保存原始录音
        </span>
        <span>
          {voice.isConnected
            ? "先表达，再实现。慢慢来，你有时间。"
            : "连接面试官后开始计时"}
        </span>
      </footer>
      {confirmEnd && (
        <div className="modal-backdrop">
          <section
            className="modal small"
            role="dialog"
            aria-modal="true"
            aria-labelledby="end-title"
            onKeyDown={(event) => {
              if (event.key === "Escape") setConfirmEnd(false);
            }}
          >
            <div className="section-heading">
              <h2 id="end-title">结束这一轮面试？</h2>
              <button
                className="icon-button"
                onClick={() => setConfirmEnd(false)}
                aria-label="关闭"
              >
                <X size={19} />
              </button>
            </div>
            <p>
              当前代码和对话会被保存，随后执行隐藏测试并生成中文复盘。结束后，可以重新练习这道题。
            </p>
            <div className="modal-actions">
              <button
                className="button secondary"
                onClick={() => setConfirmEnd(false)}
              >
                继续面试
              </button>
              <button className="button primary" onClick={() => void finish()}>
                结束并复盘
              </button>
            </div>
          </section>
        </div>
      )}
      {conflict && (
        <div className="modal-backdrop">
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="conflict-title"
          >
            <h2 id="conflict-title">发现两个代码版本</h2>
            <p>
              另一页面已经保存了更新。请选择保留本机草稿，或使用服务器上最新保存的版本。两者不会被自动覆盖。
            </p>
            <pre className="conflict-code">{conflict.code}</pre>
            <div className="modal-actions">
              <button
                className="button secondary"
                onClick={() => resolveConflict(false)}
              >
                使用已保存版本
              </button>
              <button
                className="button primary"
                onClick={() => resolveConflict(true)}
              >
                恢复本地草稿
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
function BookIcon() {
  return <FileCode2 size={17} />;
}
export function caseLabel(status: string) {
  return (
    (
      {
        passed: "通过",
        failed: "结果不符",
        executed: "已执行 · 未设置预期值",
        compile_error: "编译错误",
        runtime_error: "运行异常",
        timeout: "运行超时",
        output_limit: "输出超限",
        unavailable: "执行环境不可用",
      } as Record<string, string>
    )[status] || status
  );
}
