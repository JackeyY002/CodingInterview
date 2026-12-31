"use client";
import Link from "next/link";
import { AudioLines, X, LoaderCircle } from "lucide-react";
import type { ReactNode } from "react";
import type { ProblemSource } from "@/lib/types";

export function ProblemOrigin({
  source,
  summary = false,
}: {
  source?: ProblemSource;
  summary?: boolean;
}) {
  if (!source) return null;
  return (
    <aside className="problem-source">
      <a href={source.url} target="_blank" rel="noopener noreferrer">
        LeetCode #{source.number} · 查看原题 ↗
      </a>
      <span>{source.studyPlans.join(" / ")}</span>
      {summary && <span>题意摘要 · 完整题面见原题链接</span>}
    </aside>
  );
}
export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link className="brand" href="/" aria-label="Roundtable 首页">
      <span className="brand-mark">
        <AudioLines size={22} strokeWidth={2.2} />
      </span>
      <span>
        roundtable<span className="brand-period">.</span>
        {!compact && <small>YOUR NEXT ROUND STARTS HERE</small>}
      </span>
    </Link>
  );
}
export function Notice({
  children,
  onClose,
}: {
  children: ReactNode;
  onClose?: () => void;
}) {
  return (
    <div className="notice" role="alert">
      <span>{children}</span>
      {onClose && (
        <button className="icon-button" onClick={onClose} aria-label="关闭提示">
          <X size={17} />
        </button>
      )}
    </div>
  );
}
export function Spinner({ label = "正在加载" }: { label?: string }) {
  return (
    <span className="spinner-label">
      <LoaderCircle className="spin" size={17} />
      {label}
    </span>
  );
}
export function LoadingScreen() {
  return (
    <div className="loading-screen">
      <Brand />
      <Spinner label="正在打开你的练习空间…" />
    </div>
  );
}
export function dateLabel(date: string) {
  return new Date(date).toLocaleString("zh-CN", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
export function totalTokens(
  events: { kind: string; data: Record<string, unknown> }[],
) {
  return events
    .filter((event) => event.kind === "usage")
    .reduce((total, event) => {
      const usage = event.data.usage as
        | {
            total_tokens?: number;
            input_tokens?: number;
            output_tokens?: number;
          }
        | undefined;
      return (
        total +
        (Number(usage?.total_tokens) ||
          (Number(usage?.input_tokens) || 0) +
            (Number(usage?.output_tokens) || 0))
      );
    }, 0);
}
