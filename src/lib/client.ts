export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
  ) {
    super(message);
  }
}
export async function api<T>(
  url: string,
  method = "GET",
  data?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(`/api${url}`, {
    method,
    signal,
    cache: "no-store",
    headers:
      data !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: data !== undefined ? JSON.stringify(data) : undefined,
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new ApiError(
      body.error || "请求未完成，请稍后重试。",
      response.status,
      body.code,
    );
  return body as T;
}
export interface Health {
  voiceConfigured: boolean;
  runner: { ready: boolean; message: string; version: string | null };
  models: { realtime: string; review: string };
}
export function messageOf(error: unknown) {
  return error instanceof Error ? error.message : "操作未完成，请重试。";
}
