import type { Block, NewChunk } from "../document.domain.js";

const TARGET = 1100; // characters (~275 tokens): small enough to retrieve precisely, big enough to keep context
const HARD_MAX = 1600;
const OVERLAP = 150;
const TABLE_MAX = 3000;

const ctx = (docName: string, path: string[]) => [docName, ...path].join(" › ");

function splitLong(text: string): string[] {
  if (text.length <= HARD_MAX) return [text];
  const sentences = text.match(/[^.!?\n]+[.!?]*\s*/g) ?? [text];
  const out: string[] = [];
  let cur = "";
  for (const s of sentences) {
    if (cur.length + s.length > TARGET && cur) {
      out.push(cur.trim());
      cur = cur.slice(-OVERLAP) + s;
    } else cur += s;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

function splitTable(text: string): string[] {
  if (text.length <= TABLE_MAX) return [text];
  const [head, sep, ...rows] = text.split("\n");
  const out: string[] = [];
  let cur: string[] = [];
  let len = head.length + sep.length;
  for (const r of rows) {
    if (len + r.length > TABLE_MAX && cur.length) {
      out.push([head, sep, ...cur].join("\n"));
      cur = [];
      len = head.length + sep.length;
    }
    cur.push(r);
    len += r.length + 1;
  }
  if (cur.length) out.push([head, sep, ...cur].join("\n"));
  return out;
}

/** Structure-aware chunking: prose merged up to ~1100 chars within a section/page; tables kept whole. */
export function chunkBlocks(docName: string, blocks: Block[]): NewChunk[] {
  const chunks: Omit<NewChunk, "position">[] = [];
  let buf: Block[] = [];

  const flushProse = () => {
    if (!buf.length) return;
    const { page, headingPath } = buf[0];
    const text = buf.map((b) => b.text).join("\n\n");
    const hasList = buf.every((b) => b.type === "list");
    for (const piece of splitLong(text))
      chunks.push({ page, type: hasList ? "list" : "paragraph", headingPath, text: piece, lowConfidence: buf.some((b) => b.lowConfidence) ?? false, confidence: conf(buf), embedText: `${ctx(docName, headingPath)}\n${piece}` });
    buf = [];
  };

  blocks.forEach((b, i) => {
    if (b.type === "heading") return flushProse(); // headings live on as context (headingPath), not as chunks
    if (b.type === "paragraph" || b.type === "list") {
      const last = buf[buf.length - 1];
      const size = buf.reduce((n, x) => n + x.text.length, 0);
      if (last && (last.page !== b.page || last.headingPath.join() !== b.headingPath.join() || size + b.text.length > TARGET)) flushProse();
      buf.push(b);
      return;
    }
    flushProse();
    if (b.type === "table") {
      // a caption right before or after the table is embedded with it so "Table 3: Fees" helps retrieval
      const near = [blocks[i - 1], blocks[i + 1]].find((x) => x?.type === "caption" && x.page === b.page);
      for (const piece of splitTable(b.text))
        chunks.push({ page: b.page, type: "table", headingPath: b.headingPath, text: piece, lowConfidence: b.lowConfidence ?? false, confidence: conf([b]), embedText: `${ctx(docName, b.headingPath)}\n${near ? near.text + "\n" : ""}${piece}` });
      return;
    }
    chunks.push({ page: b.page, type: b.type, headingPath: b.headingPath, text: b.text, lowConfidence: b.lowConfidence ?? false, confidence: conf([b]), embedText: `${ctx(docName, b.headingPath)}\n${b.text}` });
  });
  flushProse();
  return chunks.map((c, position) => ({ ...c, position }));
}

/** Chunk confidence = the weakest block in it. Measured for OCR; text-layer PDFs are exact, irregular tables get a fixed penalty. */
function conf(blocks: { confidence?: number; lowConfidence?: boolean }[]): number {
  return Math.min(1, ...blocks.map((b) => b.confidence ?? (b.lowConfidence ? 0.7 : 0.99)));
}
