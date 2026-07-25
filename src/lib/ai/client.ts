import Anthropic from "@anthropic-ai/sdk";

/**
 * Anthropicクライアントの生成。APIキーはサーバー側でのみ扱う。
 */
export function createAnthropic(timeoutMs: number): Anthropic {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error(
      "ANTHROPIC_API_KEY が未設定です。.env.local に設定してください。",
    );
  }
  return new Anthropic({ apiKey, timeout: timeoutMs, maxRetries: 1 });
}
