import { env } from "../config/env.js";
import { HttpError } from "./http-error.js";

export type ChatMessage = { role: "system" | "user"; content: string };

export async function chatCompletion(messages: ChatMessage[]): Promise<string> {
  const res = await fetch(`${env.LLM_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(env.LLM_API_KEY ? { Authorization: `Bearer ${env.LLM_API_KEY}` } : {}) },
    body: JSON.stringify({ model: env.LLM_MODEL, messages, temperature: 0, max_tokens: 1200 }),
    signal: AbortSignal.timeout(90_000),
  }).catch((err) => {
    console.error("LLM unreachable", err instanceof Error ? err.message : err);
    throw new HttpError(502, "The answering model is unavailable right now");
  });
  if (!res.ok) {
    console.error("LLM error", res.status, (await res.text()).slice(0, 300));
    throw new HttpError(502, "The answering model is unavailable right now");
  }
  const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const text = json.choices?.[0]?.message?.content ?? "";
  return text.replace(/<think>[\s\S]*?<\/think>/g, "").trim();
}
