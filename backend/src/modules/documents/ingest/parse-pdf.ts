import { getDocumentProxy } from "unpdf";
import type { Block } from "../document.domain.js";

type Item = { str: string; transform: number[]; width: number; height: number };
type Line = { y: number; size: number; cells: string[]; text: string };

const median = (xs: number[]) => (xs.length ? [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] : 10);
const norm = (s: string) => s.toLowerCase().replace(/\d+/g, "#").replace(/\s+/g, " ").trim();
const PAGE_NUM = /^\s*(page\s*)?\d+(\s*(of|\/)\s*\d+)?\s*$/i;
const CAPTION = /^(table|figure|fig\.|chart|exhibit)\s*[\dA-Z][\w.-]*\s*[:.\-–—]/i;
const LIST_ITEM = /^(\s*[•▪◦●\-–*]\s+|\s*\(?\d{1,3}[.)]\s+|\s*\(?[a-z][.)]\s+)/;

/** Groups raw PDF text items into visual lines; big horizontal gaps become cell separators. */
function toLines(items: Item[]): Line[] {
  const content = items.filter((i) => i.str.trim().length > 0);
  content.sort((a, b) => b.transform[5] - a.transform[5] || a.transform[4] - b.transform[4]);
  const rows: Item[][] = [];
  for (const it of content) {
    const row = rows[rows.length - 1];
    const size = Math.hypot(it.transform[0], it.transform[1]) || it.height || 10;
    if (row && Math.abs(row[0].transform[5] - it.transform[5]) < Math.max(2, size * 0.4)) row.push(it);
    else rows.push([it]);
  }
  return rows.map((row) => {
    row.sort((a, b) => a.transform[4] - b.transform[4]);
    const size = Math.max(...row.map((i) => Math.hypot(i.transform[0], i.transform[1]) || i.height || 10));
    const cells: string[] = [];
    let cur = "";
    let prevEnd = row[0].transform[4];
    for (const it of row) {
      const gap = it.transform[4] - prevEnd;
      if (cur && gap > size * 1.5) {
        cells.push(cur.trim());
        cur = "";
      } else if (cur && gap > size * 0.12 && !cur.endsWith(" ") && !it.str.startsWith(" ")) cur += " ";
      cur += it.str;
      prevEnd = it.transform[4] + it.width;
    }
    if (cur.trim()) cells.push(cur.trim());
    return { y: row[0].transform[5], size, cells, text: cells.join(" ") };
  });
}

function tableMarkdown(rows: string[][]): { text: string; lowConfidence: boolean } {
  const cols = Math.max(...rows.map((r) => r.length));
  const lowConfidence = rows.some((r) => r.length !== cols);
  const esc = (c: string) => c.replace(/\|/g, "\\|");
  const line = (r: string[]) => `| ${Array.from({ length: cols }, (_, i) => esc(r[i] ?? "")).join(" | ")} |`;
  const [head, ...body] = rows;
  return { text: [line(head), `| ${Array(cols).fill("---").join(" | ")} |`, ...body.map(line)].join("\n"), lowConfidence };
}

export type ParsedPdf = { pages: number; blocks: Block[]; emptyPages: number[] };

/** Text-layer extraction with layout heuristics: headings, tables, lists, captions, footnotes. */
export async function parsePdf(data: Uint8Array): Promise<ParsedPdf> {
  const pdf = await getDocumentProxy(data.slice()); // pdf.js takes ownership of the buffer it is given
  const perPage: Line[][] = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const tc = await page.getTextContent();
    perPage.push(toLines(tc.items.filter((i) => "str" in i) as unknown as Item[]));
  }

  const bodySize = median(perPage.flat().filter((l) => l.text.length > 25).map((l) => l.size));

  // Drop running headers/footers: lines repeated on at least half the pages, plus bare page numbers.
  const repeated = new Set<string>();
  if (pdf.numPages >= 3) {
    const counts = new Map<string, number>();
    for (const lines of perPage)
      for (const l of new Set([...lines.slice(0, 2), ...lines.slice(-2)].map((x) => norm(x.text)))) counts.set(l, (counts.get(l) ?? 0) + 1);
    for (const [k, n] of counts) if (k && n >= Math.max(2, pdf.numPages * 0.5)) repeated.add(k);
  }

  const blocks: Block[] = [];
  const emptyPages: number[] = [];
  const headingStack: { size: number; text: string }[] = [];
  const path = () => headingStack.map((h) => h.text);

  perPage.forEach((allLines, idx) => {
    const page = idx + 1;
    const edge = new Set([...allLines.slice(0, 2), ...allLines.slice(-2)]);
    const lines = allLines.filter((l) => !(edge.has(l) && (PAGE_NUM.test(l.text) || repeated.has(norm(l.text)))));
    if (lines.reduce((n, l) => n + l.text.length, 0) < 30) emptyPages.push(page);

    let para: string[] = [];
    let paraType: "paragraph" | "list" = "paragraph";
    let lastY = 0;
    const flush = () => {
      if (para.length) blocks.push({ page, type: paraType, text: para.join(paraType === "list" ? "\n" : " "), headingPath: path() });
      para = [];
      paraType = "paragraph";
    };

    for (let i = 0; i < lines.length; ) {
      const l = lines[i];
      // table: a run of rows that each split into 2+ cells
      if (l.cells.length >= 2) {
        let j = i;
        while (j < lines.length && lines[j].cells.length >= 2) j++;
        if (j - i >= 2) {
          flush();
          const t = tableMarkdown(lines.slice(i, j).map((r) => r.cells));
          blocks.push({ page, type: "table", text: t.text, headingPath: path(), lowConfidence: t.lowConfidence });
          i = j;
          continue;
        }
      }
      if (CAPTION.test(l.text)) {
        flush();
        blocks.push({ page, type: "caption", text: l.text, headingPath: path() });
      } else if (/^[*†‡§]/.test(l.text) && l.size <= bodySize) {
        flush();
        blocks.push({ page, type: "footnote", text: l.text, headingPath: path() });
      } else if (l.size >= bodySize * 1.2 && l.text.length < 120 && l.cells.length === 1) {
        flush();
        while (headingStack.length && headingStack[headingStack.length - 1].size <= l.size) headingStack.pop();
        headingStack.push({ size: l.size, text: l.text });
        blocks.push({ page, type: "heading", text: l.text, headingPath: path() });
      } else {
        const isItem = LIST_ITEM.test(l.text);
        const gap = lastY ? lastY - l.y : 0;
        if (para.length && (gap > l.size * 1.7 || (isItem ? paraType !== "list" : paraType === "list" && gap > l.size * 1.2))) flush();
        if (isItem && !para.length) paraType = "list";
        para.push(l.text);
      }
      lastY = l.y;
      i++;
    }
    flush();
    lastY = 0;
  });

  return { pages: pdf.numPages, blocks, emptyPages };
}
