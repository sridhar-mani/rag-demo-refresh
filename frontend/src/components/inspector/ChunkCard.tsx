"use client";

import { useState } from "react";
import { chunksService } from "@/services/chunks.service";
import type { Chunk } from "@/lib/types";
import { TablePreview } from "./TablePreview";

type Props = {
  chunk: Chunk;
  highlighted: boolean;
  onUpdated: (chunk: Chunk) => void;
};

export const needsReview = (c: Chunk) => !!c.lowConfidence && !c.edited && !c.reviewed;

export function ChunkCard({ chunk, highlighted, onUpdated }: Props) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(chunk.text);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<Chunk>) {
    setBusy(true);
    setError(null);
    try {
      onUpdated(await action());
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <article
      id={`chunk-${chunk.id}`}
      className={`rounded-lg border p-3 text-sm ${
        highlighted ? "border-indigo-500 ring-2 ring-indigo-200 dark:ring-indigo-900" : "border-zinc-200 dark:border-zinc-800"
      }`}
    >
      <header className="mb-2 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
        <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-medium uppercase tracking-wide dark:bg-zinc-800">{chunk.type}</span>
        <span>page {chunk.page}</span>
        {chunk.headingPath.length > 0 && <span className="truncate">· {chunk.headingPath.join(" › ")}</span>}
        {chunk.confidence !== undefined && (
          <span
            title="Extraction confidence (heuristic: OCR output and irregular tables score lower; this is not a model score)"
            className={`rounded px-1.5 py-0.5 ${chunk.confidence < 0.8 ? "bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200" : "bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-200"}`}
          >
            {Math.round(chunk.confidence * 100)}% confidence
          </span>
        )}
        {needsReview(chunk) && (
          <span className="rounded bg-amber-500 px-1.5 py-0.5 font-medium text-white">Needs review</span>
        )}
        {chunk.reviewed && !chunk.edited && (
          <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-200">Reviewed</span>
        )}
        {chunk.edited && (
          <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-indigo-900 dark:bg-indigo-900/40 dark:text-indigo-200">
            edited by you
          </span>
        )}
      </header>

      {editing ? (
        <div className="space-y-2">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={Math.min(14, Math.max(4, draft.split("\n").length + 1))}
            aria-label="Edit extracted text"
            className="w-full rounded-md border border-zinc-300 bg-transparent p-2 font-mono text-xs outline-none focus:ring-2 focus:ring-indigo-500 dark:border-zinc-700"
          />
          {chunk.type === "table" && (
            <p className="text-xs text-zinc-500">Tables use markdown: one row per line, cells separated by |.</p>
          )}
          <div className="flex gap-2">
            <button
              disabled={busy || !draft.trim() || draft === chunk.text}
              onClick={() => run(() => chunksService.update(chunk.id, draft))}
              className="rounded-md bg-indigo-600 px-3 py-1 text-white hover:bg-indigo-500 disabled:opacity-60"
            >
              {busy ? "Saving…" : "Save correction"}
            </button>
            <button
              disabled={busy}
              onClick={() => {
                setDraft(chunk.text);
                setEditing(false);
              }}
              className="rounded-md px-3 py-1 text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <>
          {chunk.type === "table" ? (
            <TablePreview text={chunk.text} />
          ) : (
            <p className="whitespace-pre-wrap leading-relaxed">{chunk.text}</p>
          )}
          {chunk.edited && (
            <details className="mt-2 text-xs text-zinc-500">
              <summary className="cursor-pointer">Show original extraction</summary>
              <pre className="mt-1 whitespace-pre-wrap font-mono">{chunk.originalText}</pre>
            </details>
          )}
          <div className="mt-2 flex gap-3 text-xs">
            <button
              onClick={() => {
                setDraft(chunk.text);
                setEditing(true);
              }}
              className="text-indigo-600 hover:underline"
            >
              Edit
            </button>
            {needsReview(chunk) && (
              <button disabled={busy} onClick={() => run(() => chunksService.confirm(chunk.id))} className="rounded bg-emerald-600 px-2 py-0.5 font-medium text-white hover:bg-emerald-500 disabled:opacity-60">
                Looks correct
              </button>
            )}
            {chunk.edited && (
              <button disabled={busy} onClick={() => run(() => chunksService.revert(chunk.id))} className="text-zinc-600 hover:underline dark:text-zinc-300">
                Revert to original
              </button>
            )}
          </div>
        </>
      )}
      {error && (
        <p role="alert" className="mt-2 text-xs text-red-600">
          {error}
        </p>
      )}
    </article>
  );
}
