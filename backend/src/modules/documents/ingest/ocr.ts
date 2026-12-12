import { renderPageAsImage } from "unpdf";
import { env } from "../../../config/env.js";
import type { Block } from "../document.domain.js";

/** True when a PaddleOCR-VL server is configured to read pages that have no text layer. */
export const ocrEnabled = () => Boolean(env.PADDLE_VLM_URL);

/** Renders one page and asks PaddleOCR-VL to read it. Output is untrusted text like any other. */
export async function ocrPage(data: Uint8Array, page: number): Promise<Block[]> {
  const png = await renderPageAsImage(data.slice(), page, { canvasImport: () => import("@napi-rs/canvas"), scale: 2 });
  const url = `data:image/png;base64,${Buffer.from(png).toString("base64")}`;
  const res = await fetch(`${env.PADDLE_VLM_URL}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: env.PADDLE_VLM_MODEL,
      temperature: 0,
      max_tokens: 2048,
      logprobs: true,
      messages: [{ role: "user", content: [{ type: "image_url", image_url: { url } }, { type: "text", text: "OCR:" }] }],
    }),
    signal: AbortSignal.timeout(300_000),
  });
  if (!res.ok) throw new Error(`OCR server returned ${res.status}`);
  const json = (await res.json()) as {
    choices?: { message?: { content?: string }; logprobs?: { content?: { token: string; logprob: number }[] } }[];
  };
  const choice = json.choices?.[0];
  const text = choice?.message?.content?.trim() ?? "";
  const paragraphs = paragraphConfidences(choice?.logprobs?.content ?? []);
  return text
    .split(/\n{2,}/)
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t, i) => {
      // Confidence is the geometric-mean probability the model gave its own tokens. If the server returned no
      // log-probabilities we cannot measure it, so the paragraph stays flagged for review.
      const confidence = paragraphs[i];
      return { page, type: "paragraph" as const, text: t, headingPath: [], confidence, lowConfidence: confidence === undefined || confidence < 0.9 };
    });
}

/** Splits the token stream on blank lines and returns exp(mean logprob) per paragraph. */
function paragraphConfidences(tokens: { token: string; logprob: number }[]): number[] {
  const out: number[] = [];
  let sum = 0;
  let n = 0;
  let pendingBreak = false;
  const flush = () => {
    if (n) out.push(Math.exp(sum / n));
    sum = 0;
    n = 0;
  };
  for (const t of tokens) {
    if (t.token.includes("\n\n") || (t.token === "\n" && pendingBreak)) {
      flush();
      pendingBreak = false;
      continue;
    }
    pendingBreak = t.token === "\n";
    if (!t.token.trim()) continue;
    sum += t.logprob;
    n++;
  }
  flush();
  return out;
}
