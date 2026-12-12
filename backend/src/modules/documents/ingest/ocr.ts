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
      messages: [{ role: "user", content: [{ type: "image_url", image_url: { url } }, { type: "text", text: "OCR:" }] }],
    }),
    signal: AbortSignal.timeout(300_000),
  });
  if (!res.ok) throw new Error(`OCR server returned ${res.status}`);
  const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const text = json.choices?.[0]?.message?.content?.trim() ?? "";
  return text
    .split(/\n{2,}/)
    .map((t) => t.trim())
    .filter(Boolean)
    // OCR output is flagged so the user knows to check it in the inspector
    .map((t) => ({ page, type: "paragraph" as const, text: t, headingPath: [], lowConfidence: true }));
}
