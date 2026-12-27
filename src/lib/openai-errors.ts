/** Never return provider messages: authentication errors can echo credential text. */
export async function openAIError(
  response: Response,
  service: "review" | "voice",
) {
  const body = await response.json().catch(() => null);
  const code = body?.error?.code;
  const quota =
    code === "insufficient_quota" ||
    code === "credit_balance_exhausted" ||
    body?.error?.type === "insufficient_quota";
  const label = service === "review" ? "复盘" : "语音";
  return new OpenAIServiceError(
    response.status,
    quota
      ? "insufficient_quota"
      : response.status === 401
        ? "invalid_api_key"
        : response.status === 429
          ? "rate_limited"
          : "provider_error",
    quota
      ? `OpenAI API 账户没有可用余额（429）。请检查这把密钥所属组织的 API 账单与余额；仅调整预算上限不会增加可用额度。补充额度后可以重试${label}。`
      : response.status === 401
        ? "当前 API Key 未通过 OpenAI 验证（401）。请更新项目 .env.local 中的 OPENAI_API_KEY。"
        : response.status === 429
          ? `OpenAI ${label}请求受到限流（429），请稍后重试。`
          : `OpenAI ${label}服务返回 ${response.status}，请检查模型权限或稍后重试。`,
  );
}

export class OpenAIServiceError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
    this.name = "OpenAIServiceError";
  }
}
