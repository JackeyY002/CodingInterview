import type { Stage } from "./types";
export const DURATION_SECONDS = 45 * 60;
export const STAGES: {
  id: Stage;
  label: string;
  english: string;
  startsAt: number;
  minutes: number;
}[] = [
  {
    id: "intro",
    label: "开场",
    english: "Introduction",
    startsAt: 0,
    minutes: 3,
  },
  {
    id: "clarify",
    label: "理解题目",
    english: "Clarification",
    startsAt: 180,
    minutes: 5,
  },
  {
    id: "approach",
    label: "讨论方案",
    english: "Approach",
    startsAt: 480,
    minutes: 7,
  },
  {
    id: "code",
    label: "编写代码",
    english: "Implementation",
    startsAt: 900,
    minutes: 18,
  },
  {
    id: "test",
    label: "测试调试",
    english: "Testing",
    startsAt: 1980,
    minutes: 7,
  },
  {
    id: "followup",
    label: "延伸收尾",
    english: "Follow-up",
    startsAt: 2400,
    minutes: 5,
  },
];
export function timedStage(seconds: number): Stage {
  if (seconds >= DURATION_SECONDS) return "ended";
  return (
    [...STAGES].reverse().find((s) => seconds >= s.startsAt)?.id ?? "intro"
  );
}
export function nextStage(stage: Stage): Stage {
  return STAGES[STAGES.findIndex((s) => s.id === stage) + 1]?.id ?? "ended";
}
export function laterStage(current: Stage, seconds: number): Stage {
  const timed = timedStage(seconds);
  if (current === "ended" || timed === "ended") return "ended";
  return STAGES.findIndex((s) => s.id === current) >
    STAGES.findIndex((s) => s.id === timed)
    ? current
    : timed;
}
export function formatTime(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}
/** A conservative application gate; semantic VAD still handles sentence boundaries. */
export function shouldRespondToTurn(transcript: string): boolean {
  const text = transcript.trim();
  if (!text || /^(um+|uh+|hmm+)[.!…\s]*$/i.test(text)) return false;
  if (
    /[?]/.test(text) ||
    /\b(can you|could you|please explain|i(?:'m| am) ready|i(?:'m| am) done|i have finished|what do you think|please continue)\b/i.test(
      text,
    )
  )
    return true;
  if (
    /\b(let me (think|work|check|write|try)|give me (a|one|some)|one moment|thinking out loud|need (some |a little )?(time|moment)|hold on|wait a (moment|second))\b/i.test(
      text,
    )
  )
    return false;
  return true;
}
export function explicitlyRequestsHint(text: string): boolean {
  if (
    /\b(don't|do not|no|without|not)\b.{0,20}\b(help|hint|suggestion)\b/i.test(
      text,
    )
  )
    return false;
  return /\b(hint|nudge|i(?:'m| am) stuck|help me|can you help|could you help|need (some |a )?help)\b/i.test(
    text,
  );
}
