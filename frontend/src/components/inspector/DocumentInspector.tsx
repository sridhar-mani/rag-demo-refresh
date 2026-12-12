"use client";

import { useEffect, useMemo, useState } from "react";
import { chunksService } from "@/services/chunks.service";
import type { Chunk, ChunkType, Doc } from "@/lib/types";
import { ChunkCard, needsReview } from "./ChunkCard";

type Props = {
  doc: Doc;
  focusChunkId?: string;
  onClose: () => void;
  /** called after a chunk is edited, confirmed or reverted so the document list can refresh its counts */
  onChanged?: () => void;
};

const TYPE_FILTERS: Array<ChunkType | "all"> = ["all", "table", "paragraph", "heading", "list", "caption", "figure", "footnote"];

export function DocumentInspector({ doc, focusChunkId, onClose, onChanged }: Props) {
  const [chunks, setChunks] = useState<Chunk[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [type, setType] = useState<ChunkType | "all">("all");
  const [query, setQuery] = useState("");
  const [onlyReview, setOnlyReview] = useState(false);

  useEffect(() => {
    let cancelled = false;
    chunksService
      .list(doc.id)
      .then((c) => !cancelled && setChunks(c))
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : "Could not load extracted data"));
    return () => {
      cancelled = true;
    };
  }, [doc.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // scroll the cited chunk into view once the list has rendered
  useEffect(() => {
    if (chunks && focusChunkId) document.getElementById(`chunk-${focusChunkId}`)?.scrollIntoView({ block: "center" });
  }, [chunks, focusChunkId]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (chunks ?? []).filter((c) => (!onlyReview || needsReview(c)) && (type === "all" || c.type === type) && (!q || c.text.toLowerCase().includes(q)));
  }, [chunks, type, query, onlyReview]);

  const editedCount = chunks?.filter((c) => c.edited).length ?? 0;
  const reviewCount = chunks?.filter(needsReview).length ?? 0;

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/40" onClick={onClose}>
      <section
        role="dialog"
        aria-modal="true"
        aria-label={`Extracted data for ${doc.name}`}
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-2xl flex-col bg-white shadow-xl dark:bg-zinc-950"
      >
        <header className="flex items-start justify-between gap-4 border-b border-zinc-200 p-4 dark:border-zinc-800">
          <div className="min-w-0">
            <h2 className="truncate font-semibold">{doc.name}</h2>
            <p className="text-xs text-zinc-500">
              v{doc.version} · {chunks ? `${chunks.length} extracted pieces` : "loading…"}
              {editedCount > 0 && ` · ${editedCount} corrected by you`}
            </p>
          </div>
          <button onClick={onClose} aria-label="Close" className="rounded p-1 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800">
            ✕
          </button>
        </header>

        <p className="border-b border-zinc-200 bg-zinc-50 px-4 py-2 text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
          This is exactly what answers are built from. If something was read wrongly (a number in a table, a garbled
          line), correct it here. Your original extraction is kept and corrections are marked in citations.
        </p>

        <div className="flex flex-wrap items-center gap-2 border-b border-zinc-200 p-3 dark:border-zinc-800">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search extracted text…"
            aria-label="Search extracted text"
            className="min-w-0 flex-1 rounded-md border border-zinc-300 bg-transparent px-2 py-1 text-sm outline-none focus:ring-2 focus:ring-indigo-500 dark:border-zinc-700"
          />
          <select
            value={type}
            onChange={(e) => setType(e.target.value as ChunkType | "all")}
            aria-label="Filter by type"
            className="rounded-md border border-zinc-300 bg-transparent px-2 py-1 text-sm dark:border-zinc-700"
          >
            {TYPE_FILTERS.map((t) => (
              <option key={t} value={t} className="text-black">
                {t === "all" ? "All types" : t}
              </option>
            ))}
          </select>
          <button
            onClick={() => setOnlyReview((v) => !v)}
            aria-pressed={onlyReview}
            className={`rounded-md border px-2 py-1 text-sm ${onlyReview ? "border-amber-500 bg-amber-100 text-amber-900" : "border-zinc-300 dark:border-zinc-700"}`}
          >
            Needs review ({reviewCount})
          </button>
        </div>
        <p className="px-4 pt-2 text-[11px] text-zinc-500">Confidence is a heuristic (OCR output and irregular tables score lower), not a model score. Confirm or correct flagged pieces.</p>

        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {error && (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}
          {!chunks && !error && <p className="text-sm text-zinc-500">Loading…</p>}
          {chunks && shown.length === 0 && <p className="text-sm text-zinc-500">Nothing matches.</p>}
          {shown.map((c) => (
            <ChunkCard
              key={c.id}
              chunk={c}
              highlighted={c.id === focusChunkId}
              onUpdated={(u) => {
                setChunks((all) => all?.map((x) => (x.id === u.id ? u : x)) ?? null);
                onChanged?.();
              }}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
