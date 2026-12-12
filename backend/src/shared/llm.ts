import { env } from "../config/env.js";
import { HttpError } from "./http-error.js";

export type ChatMessage = { role: "system" | "user"; content: string };

const RETRYABLE = new Set([429, 502, 503, 504]);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Target = { baseUrl: string; apiKey: string; model: string };
// LLM_API_KEY may hold several comma-separated keys; they are used round-robin to spread provider rate limits.
const keys = env.LLM_API_KEY.split(",").map((k) => k.trim()).filter(Boolean);
let keyIndex = 0;
const nextKey = () => (keys.length ? keys[keyIndex++ % keys.length] : "");
const primary: Target = { baseUrl: env.LLM_BASE_URL, apiKey: "", model: env.LLM_MODEL };
const fallback: Target | null =
  env.LLM_FALLBACK_BASE_URL && env.LLM_FALLBACK_BASE_URL !== env.LLM_BASE_URL
    ? { baseUrl: env.LLM_FALLBACK_BASE_URL, apiKey: "", model: env.LLM_FALLBACK_MODEL }
    : null;

export async function chatCompletion(messages: ChatMessage[]): Promise<string> {
  try {
    return await withRetry(primary, messages);
  } catch (err) {
    // Hosted model down, out of quota or rate-limited: answer with the bundled local model instead of failing.
    if (!fallback) throw err;
    console.warn("primary LLM failed, using local fallback");
    return await withRetry(fallback, messages);
  }
}

async function withRetry(target: Target, messages: ChatMessage[]): Promise<string> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await callOnce(target, messages);
    } catch (err) {
      // Rate limits are usually bursts; back off briefly (only when there is no fallback to switch to).
      const canRetry = err instanceof HttpError && err.retryAfterMs && attempt < (fallback && target === primary ? 0 : 2);
      if (!canRetry) throw err;
      await sleep((err as HttpError).retryAfterMs! * (attempt + 1));
    }
  }
}

async function callOnce(target: Target, messages: ChatMessage[]): Promise<string> {
  const res = await fetch(`${target.baseUrl}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(target === primary && keys.length ? { Authorization: `Bearer ${nextKey()}` } : {}) },
    body: JSON.stringify({ model: target.model, messages, temperature: 0, max_tokens: 1200 }),
    signal: AbortSignal.timeout(90_000),
  }).catch((err) => {
    console.error("LLM unreachable", err instanceof Error ? err.message : err);
    throw new HttpError(502, "The answering model is unavailable right now");
  });
  if (!res.ok) {
    console.error("LLM error", res.status, (await res.text()).slice(0, 300));
    const err = new HttpError(502, res.status === 429 ? "The answering model is busy, please try again in a moment" : "The answering model is unavailable right now");
    if (RETRYABLE.has(res.status)) err.retryAfterMs = Math.min(Number(res.headers.get("retry-after")) * 1000 || 2000, 8000);
    throw err;
  }
  const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const text = json.choices?.[0]?.message?.content ?? "";
  return text.replace(/<think>[\s\S]*?<\/think>/g, "").trim();
}
