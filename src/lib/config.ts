import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseEnv } from "node:util";

/** This local app must let an explicitly configured project key replace a stale
 * credential inherited from the launching shell or desktop application. */
export function openaiApiKey(
  file = resolve(process.cwd(), ".env.local"),
): string | undefined {
  // Explicit process-only switch for offline UI verification; do not read a key file.
  if (process.env.INTERVIEW_DISABLE_AI === "1") return undefined;
  try {
    const projectKey = parseEnv(
      readFileSync(file, "utf8"),
    ).OPENAI_API_KEY?.trim();
    if (projectKey) return projectKey;
  } catch {
    /* A shell-provided key is also supported when no project key exists. */
  }
  return process.env.OPENAI_API_KEY?.trim() || undefined;
}
