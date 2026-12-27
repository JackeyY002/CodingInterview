"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, messageOf } from "@/lib/client";
import { shouldRespondToTurn } from "@/lib/interview";
import type {
  CodeSnapshot,
  EventKind,
  InterviewSession,
  JsonValue,
  RunResult,
  SessionEvent,
} from "@/lib/types";

type VoiceState =
  | "offline"
  | "connecting"
  | "listening"
  | "thinking"
  | "speaking"
  | "error";
interface Options {
  sessionId: string;
  elapsed: () => number;
  save: () => Promise<CodeSnapshot>;
  onSession: (session: InterviewSession) => void;
  onEvent: (event: SessionEvent) => void;
  onRun: (run: RunResult) => void;
  onError: (message: string) => void;
}
type PendingEvent = Pick<
  SessionEvent,
  "id" | "kind" | "data" | "elapsedSeconds"
>;

export function useVoice(options: Options) {
  const opts = useRef(options);
  opts.current = options;
  const [state, setState] = useState<VoiceState>("offline");
  const [muted, setMuted] = useState(false);
  const [level, setLevel] = useState(0);
  const [liveCaption, setLiveCaption] = useState("");
  const pc = useRef<RTCPeerConnection | null>(null);
  const channel = useRef<RTCDataChannel | null>(null);
  const microphone = useRef<MediaStream | null>(null);
  const playback = useRef<HTMLAudioElement | null>(null);
  const audioContext = useRef<AudioContext | null>(null);
  const meter = useRef<ReturnType<typeof setInterval> | null>(null);
  const connected = useRef(false);
  const generation = useRef(0);
  const responding = useRef(false);
  const sending = useRef(false);
  const userSpeaking = useRef(false);
  const playing = useRef(false);
  const lastActivity = useRef(Date.now());
  const lastIdle = useRef(0);
  const pendingResponse = useRef<string | null>(null);
  const contextItemId = useRef<string | null>(null);
  const contextQueue = useRef<Promise<void>>(Promise.resolve());
  const turnTimes = useRef(new Map<string, number>());
  const latestSpeechId = useRef<string | null>(null);
  const currentResponse = useRef<string | null>(null);
  const lastTurnEnded = useRef(0);
  const requestStarted = useRef(0);
  const toolDuration = useRef(0);
  const handledTools = useRef(new Set<string>());
  const outbox = useRef<PendingEvent[]>([]);
  const drainPromise = useRef<Promise<void> | null>(null);
  const key = `roundtable:events:${options.sessionId}`;

  const saveOutbox = useCallback(() => {
    try {
      localStorage.setItem(key, JSON.stringify(outbox.current));
    } catch {
      opts.current.onError(
        "浏览器存储空间不足，请保持页面打开以便保存对话记录。",
      );
    }
  }, [key]);
  const drain = useCallback((): Promise<void> => {
    if (drainPromise.current) return drainPromise.current;
    const task = (async () => {
      try {
        while (outbox.current.length) {
          const event = outbox.current[0];
          const saved = await api<SessionEvent>(
            `/sessions/${opts.current.sessionId}/events`,
            "POST",
            event,
          );
          outbox.current = outbox.current.filter(
            (item) => item.id !== event.id,
          );
          saveOutbox();
          opts.current.onEvent(saved);
        }
      } catch {
        /* The durable outbox retries when the connection recovers. */
      }
    })().finally(() => {
      drainPromise.current = null;
    });
    drainPromise.current = task;
    return task;
  }, [saveOutbox]);
  const record = useCallback(
    async (
      kind: EventKind,
      data: Record<string, JsonValue>,
      id?: string,
      elapsed?: number,
    ) => {
      const event: PendingEvent = {
        id: id ?? `e_${crypto.randomUUID()}`,
        kind,
        data,
        elapsedSeconds: Math.min(
          2700,
          Math.max(0, elapsed ?? opts.current.elapsed()),
        ),
      };
      if (!outbox.current.some((item) => item.id === event.id))
        outbox.current.push(event);
      saveOutbox();
      opts.current.onEvent({
        ...event,
        sessionId: opts.current.sessionId,
        createdAt: new Date().toISOString(),
      });
      await drain();
    },
    [drain, saveOutbox],
  );
  const send = useCallback((event: unknown) => {
    if (channel.current?.readyState !== "open")
      throw new Error("语音连接已断开，请重新连接。");
    channel.current.send(JSON.stringify(event));
  }, []);
  const contextUpdate = useCallback(() => {
    const attempt = generation.current;
    const task = contextQueue.current
      .catch(() => undefined)
      .then(async () => {
        if (!connected.current || attempt !== generation.current) return;
        await opts.current.save();
        const context = await api<Record<string, unknown>>(
          `/sessions/${opts.current.sessionId}/context`,
        );
        if (!connected.current || attempt !== generation.current) return;
        // Keep only the latest code context in the live model conversation. Otherwise
        // autosaving throughout 45 minutes would accumulate hundreds of full copies.
        const previous = contextItemId.current;
        if (previous) {
          delete context.recentConversation;
          send({ type: "conversation.item.delete", item_id: previous });
        }
        const itemId = `ctx_${crypto.randomUUID().replaceAll("-", "").slice(0, 24)}`;
        send({
          type: "conversation.item.create",
          item: {
            id: itemId,
            type: "message",
            role: "system",
            content: [{ type: "input_text", text: JSON.stringify(context) }],
          },
        });
        contextItemId.current = itemId;
      });
    contextQueue.current = task;
    return task;
  }, [send]);
  const requestResponse = useCallback(
    async (note = "Respond naturally to the candidate's latest turn.") => {
      pendingResponse.current = note;
      if (
        !connected.current ||
        responding.current ||
        playing.current ||
        sending.current ||
        userSpeaking.current
      )
        return;
      sending.current = true;
      try {
        await drain();
        await contextUpdate();
        if (
          !connected.current ||
          userSpeaking.current ||
          responding.current ||
          playing.current
        )
          return;
        const instruction = pendingResponse.current;
        pendingResponse.current = null;
        send({
          type: "response.create",
          response: {
            instructions: `Follow all interview rules. ${instruction}`,
          },
        });
        responding.current = true;
        requestStarted.current = performance.now();
        setState("thinking");
      } catch (error) {
        opts.current.onError(messageOf(error));
      } finally {
        sending.current = false;
      }
    },
    [contextUpdate, drain, send],
  );
  const cleanup = useCallback(() => {
    connected.current = false;
    responding.current = false;
    playing.current = false;
    userSpeaking.current = false;
    pendingResponse.current = null;
    contextItemId.current = null;
    channel.current?.close();
    channel.current = null;
    if (pc.current) {
      pc.current.onconnectionstatechange = null;
      pc.current.close();
      pc.current = null;
    }
    microphone.current?.getTracks().forEach((track) => {
      track.onended = null;
      track.stop();
    });
    microphone.current = null;
    playback.current?.pause();
    if (playback.current) playback.current.srcObject = null;
    playback.current = null;
    if (meter.current) clearInterval(meter.current);
    meter.current = null;
    void audioContext.current?.close().catch(() => undefined);
    audioContext.current = null;
    setLevel(0);
    setMuted(false);
    setLiveCaption("");
  }, []);
  const disconnect = useCallback(
    async (reason = "paused") => {
      generation.current++;
      cleanup();
      setState(reason === "connection_lost" ? "error" : "offline");
      try {
        const session = await api<InterviewSession>(
          `/sessions/${opts.current.sessionId}/status`,
          "POST",
          { status: "paused" },
        );
        opts.current.onSession(session);
      } catch {
        /* Server-side lease pauses the session if the network is unavailable. */
      }
      if (reason === "connection_lost") {
        await record("missing_evidence", {
          reason: "connection_lost",
          text: "语音连接中断，缺口期间的表达不作为评分证据。",
        });
        opts.current.onError(
          "语音连接已断开，计时已暂停。代码保留在本机，可以重新连接继续。",
        );
      }
    },
    [cleanup, record],
  );

  const handleEvent = useCallback(
    async (event: Record<string, any>) => {
      switch (event.type) {
        case "input_audio_buffer.speech_started":
          userSpeaking.current = true;
          lastActivity.current = Date.now();
          latestSpeechId.current = event.item_id ?? null;
          if (event.item_id)
            turnTimes.current.set(event.item_id, opts.current.elapsed());
          if (playing.current && currentResponse.current)
            void record("system", {
              text: "候选人打断了面试官；该轮生成字幕可能包含未播放部分。",
              interruptedResponseId: currentResponse.current,
            });
          pendingResponse.current = null;
          setState("listening");
          break;
        case "input_audio_buffer.speech_stopped":
          userSpeaking.current = false;
          lastActivity.current = Date.now();
          lastTurnEnded.current = performance.now();
          toolDuration.current = 0;
          break;
        case "conversation.item.input_audio_transcription.completed": {
          const text = String(event.transcript || "");
          await record(
            "transcript",
            {
              role: "user",
              text,
              source: "audio",
              itemId: String(event.item_id),
            },
            `e_${opts.current.sessionId}_${event.item_id}`,
            turnTimes.current.get(event.item_id),
          );
          if (event.usage)
            await record(
              "usage",
              { source: "transcription", usage: event.usage },
              `e_asr_${opts.current.sessionId}_${event.item_id}`,
            );
          if (
            (!latestSpeechId.current ||
              latestSpeechId.current === event.item_id) &&
            shouldRespondToTurn(text)
          )
            await requestResponse();
          break;
        }
        case "conversation.item.input_audio_transcription.failed":
          await record("missing_evidence", {
            reason: "transcription_failed",
            itemId: String(event.item_id),
            text: "此轮语音未能转录，不能评价具体表达。",
          });
          await requestResponse(
            "Briefly ask the candidate to repeat their last statement because transcription failed. Do not guess what was said.",
          );
          break;
        case "response.created":
          currentResponse.current = event.response?.id ?? null;
          responding.current = true;
          setLiveCaption("");
          break;
        case "response.output_audio_transcript.delta":
          setLiveCaption((previous) => previous + String(event.delta || ""));
          break;
        case "response.output_audio_transcript.done":
          if (event.transcript)
            await record(
              "transcript",
              {
                role: "assistant",
                text: String(event.transcript),
                responseId: String(event.response_id),
                delivery: "generated",
              },
              `e_ai_${opts.current.sessionId}_${event.item_id}`,
            );
          break;
        case "output_audio_buffer.started":
          playing.current = true;
          setState("speaking");
          if (requestStarted.current) {
            await record("latency", {
              decisionToAudioMs: Math.round(
                performance.now() - requestStarted.current,
              ),
              turnEndToAudioMs: lastTurnEnded.current
                ? Math.round(performance.now() - lastTurnEnded.current)
                : null,
              toolWaitMs: toolDuration.current,
            });
            requestStarted.current = 0;
            lastTurnEnded.current = 0;
          }
          break;
        case "output_audio_buffer.stopped":
        case "output_audio_buffer.cleared":
          playing.current = false;
          if (connected.current) {
            setState(responding.current ? "thinking" : "listening");
            if (pendingResponse.current)
              await requestResponse(pendingResponse.current);
          }
          break;
        case "response.done": {
          responding.current = false;
          const response = event.response ?? {};
          if (response.usage && response.id)
            await record(
              "usage",
              { source: "realtime", usage: response.usage },
              `e_usage_${opts.current.sessionId}_${response.id}`,
            );
          const calls = (response.output ?? []).filter(
            (item: { type: string }) => item.type === "function_call",
          );
          let usedTool = false;
          for (const call of calls) {
            if (!call.call_id || handledTools.current.has(call.call_id))
              continue;
            handledTools.current.add(call.call_id);
            usedTool = true;
            const start = performance.now();
            let output: unknown;
            try {
              const args = JSON.parse(call.arguments || "{}");
              if (
                !args ||
                typeof args !== "object" ||
                Array.isArray(args) ||
                Object.keys(args).length
              )
                throw new Error("Unexpected tool arguments");
              await opts.current.save();
              output = await api(
                `/sessions/${opts.current.sessionId}/tool`,
                "POST",
                { name: call.name, requestId: call.call_id },
              );
              if (call.name === "run_samples" && (output as RunResult).id)
                opts.current.onRun(output as RunResult);
              if (call.name === "advance_stage")
                opts.current.onSession(output as InterviewSession);
              if (
                call.name === "request_hint" &&
                (output as SessionEvent).kind === "hint"
              )
                opts.current.onEvent(output as SessionEvent);
            } catch (error) {
              output = {
                error: messageOf(error),
                instruction:
                  "Explain the failure briefly. Do not invent a result.",
              };
            }
            toolDuration.current += performance.now() - start;
            if (connected.current)
              send({
                type: "conversation.item.create",
                item: {
                  type: "function_call_output",
                  call_id: call.call_id,
                  output: JSON.stringify(output),
                },
              });
          }
          if (connected.current && (usedTool || pendingResponse.current))
            await requestResponse(
              pendingResponse.current ||
                "Continue briefly using the actual tool result and the interview rules.",
            );
          else if (connected.current && !playing.current) setState("listening");
          break;
        }
        case "error":
          if (event.error?.code !== "response_cancel_not_active") {
            responding.current = false;
            opts.current.onError(
              `语音服务：${String(event.error?.message || "请求未完成，请重试。").slice(0, 300)}`,
            );
            if (connected.current) setState("listening");
          }
          break;
      }
    },
    [record, requestResponse, send],
  );

  const connect = useCallback(async () => {
    if (connected.current || pc.current) return;
    const attempt = ++generation.current;
    setState("connecting");
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      if (!navigator.mediaDevices?.getUserMedia)
        throw new Error(
          "当前浏览器不能访问麦克风，请使用本机 Chrome 或 Edge。",
        );
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      if (attempt !== generation.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      microphone.current = stream;
      const peer = new RTCPeerConnection();
      pc.current = peer;
      const audio = new Audio();
      audio.autoplay = true;
      playback.current = audio;
      peer.ontrack = (event) => {
        audio.srcObject = event.streams[0] ?? new MediaStream([event.track]);
        void audio
          .play()
          .catch(() =>
            opts.current.onError("浏览器阻止了声音播放，请点击“恢复声音”。"),
          );
      };
      stream.getTracks().forEach((track) => {
        peer.addTrack(track, stream);
        track.onended = () => {
          void disconnect("connection_lost");
        };
      });
      const ctx = new AudioContext();
      audioContext.current = ctx;
      await ctx.resume();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      ctx.createMediaStreamSource(stream).connect(analyser);
      const samples = new Uint8Array(analyser.fftSize);
      meter.current = setInterval(() => {
        analyser.getByteTimeDomainData(samples);
        const rms = Math.sqrt(
          samples.reduce((sum, value) => sum + ((value - 128) / 128) ** 2, 0) /
            samples.length,
        );
        setLevel(Math.min(1, rms * 5));
      }, 100);
      const data = peer.createDataChannel("oai-events");
      channel.current = data;
      let ready!: () => void;
      const readyPromise = new Promise<void>((resolve, reject) => {
        ready = resolve;
        timeout = setTimeout(
          () => reject(new Error("语音服务连接超时，请重试。")),
          30000,
        );
      });
      // Attach a catch immediately so an early timeout cannot become an unhandled rejection.
      void readyPromise.catch(() => undefined);
      data.onmessage = (message) => {
        try {
          const event = JSON.parse(message.data);
          if (event.type === "session.created") ready();
          void handleEvent(event).catch((error) =>
            opts.current.onError(messageOf(error)),
          );
        } catch {
          opts.current.onError("收到无法识别的语音事件。");
        }
      };
      peer.onconnectionstatechange = () => {
        if (
          ["failed", "disconnected", "closed"].includes(peer.connectionState) &&
          connected.current
        )
          void disconnect("connection_lost");
      };
      const token = await api<{ value: string }>(
        `/sessions/${opts.current.sessionId}/realtime`,
        "POST",
        {},
      );
      const offer = await peer.createOffer();
      await peer.setLocalDescription(offer);
      const response = await fetch("https://api.openai.com/v1/realtime/calls", {
        method: "POST",
        signal: AbortSignal.timeout(20000),
        headers: {
          Authorization: `Bearer ${token.value}`,
          "Content-Type": "application/sdp",
        },
        body: offer.sdp,
      });
      if (!response.ok)
        throw new Error(
          `语音握手失败（${response.status}），请检查网络或 API 账户。`,
        );
      await peer.setRemoteDescription({
        type: "answer",
        sdp: await response.text(),
      });
      await readyPromise;
      if (attempt !== generation.current) return;
      connected.current = true;
      lastActivity.current = Date.now();
      setState("listening");
      const session = await api<InterviewSession>(
        `/sessions/${opts.current.sessionId}/status`,
        "POST",
        { status: "active" },
      );
      opts.current.onSession(session);
      await record("connection", { state: "connected" });
      await requestResponse(
        session.elapsedSeconds > 1
          ? "Briefly welcome the candidate back and continue from the restored stage and code. Do not start over."
          : "Start the interview with a brief friendly greeting and ask for a short introduction. One question only.",
      );
    } catch (error) {
      if (attempt === generation.current) {
        cleanup();
        setState("error");
        opts.current.onError(
          error instanceof DOMException && error.name === "NotAllowedError"
            ? "麦克风权限未开启。请在浏览器地址栏允许麦克风后重试；代码不会丢失。"
            : messageOf(error),
        );
        try {
          opts.current.onSession(
            await api<InterviewSession>(
              `/sessions/${opts.current.sessionId}/status`,
              "POST",
              { status: "paused" },
            ),
          );
        } catch {
          /* lease fallback */
        }
      }
    } finally {
      if (timeout) clearTimeout(timeout);
    }
  }, [cleanup, disconnect, handleEvent, record, requestResponse]);

  const toggleMute = useCallback(() => {
    const tracks = microphone.current?.getAudioTracks();
    if (!tracks?.length) return;
    const enabled = !tracks[0].enabled;
    tracks.forEach((track) => {
      track.enabled = enabled;
    });
    setMuted(!enabled);
  }, []);
  const sendText = useCallback(
    async (text: string) => {
      if (!text.trim() || !connected.current) return;
      lastActivity.current = Date.now();
      lastTurnEnded.current = performance.now();
      toolDuration.current = 0;
      await record("transcript", { role: "user", text, source: "typed" });
      send({
        type: "conversation.item.create",
        item: {
          type: "message",
          role: "user",
          content: [{ type: "input_text", text }],
        },
      });
      if (shouldRespondToTurn(text)) await requestResponse();
    },
    [record, requestResponse, send],
  );

  useEffect(() => {
    try {
      outbox.current = JSON.parse(localStorage.getItem(key) || "[]");
    } catch {
      outbox.current = [];
    }
    void drain();
    const retry = setInterval(() => {
      void drain();
    }, 5000);
    return () => {
      clearInterval(retry);
      generation.current++;
      cleanup();
    };
  }, [cleanup, drain, key]);
  useEffect(() => {
    const idle = setInterval(() => {
      if (
        !connected.current ||
        userSpeaking.current ||
        playing.current ||
        responding.current
      )
        return;
      if (
        Date.now() - lastActivity.current >= 60000 &&
        Date.now() - lastIdle.current >= 120000
      ) {
        lastIdle.current = Date.now();
        void requestResponse(
          "The candidate has neither spoken nor edited for at least 60 seconds. Briefly ask whether they would like more thinking time. Do not offer a hint or solution.",
        );
      }
    }, 5000);
    return () => clearInterval(idle);
  }, [requestResponse]);
  return {
    state,
    muted,
    level,
    liveCaption,
    connect,
    disconnect,
    toggleMute,
    sendText,
    isConnected: ["listening", "thinking", "speaking"].includes(state),
    noteActivity: () => {
      lastActivity.current = Date.now();
    },
    syncContext: contextUpdate,
    requestResponse,
    flushEvents: async () => {
      await drain();
      if (outbox.current.length)
        throw new Error(
          "还有对话记录未同步，请恢复本地服务连接后重试结束。代码和对话草稿仍保留在浏览器。",
        );
    },
    restoreAudio: () =>
      playback.current
        ?.play()
        .catch(() => opts.current.onError("请检查浏览器声音权限。")),
  };
}
