"use client";

import { useState } from "react";
import { useShell } from "@/components/shell/ShellContext";
import { TablePreview } from "@/components/inspector/TablePreview";
import type { Citation } from "@/lib/types";

/** Numbered source chips under an answer. Clicking one expands the exact passage the answer relied on. */
export function SourceChips({ citations }: { citations: Citation[] }) {
  const { docs, inspect } = useShell();
  const [open, setOpen] = useState<number | null>(null);
  if (!citations.length) return null;
  const active = open != null ? citations[open] : null;
  const doc = active ? docs.find((d) => d.id === active.documentId) : undefined;

  return (
    <div className="mt-3">
      <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-zinc-500">Sources</p>
      <ul className="flex flex-wrap gap-2">
        {citations.map((c, i) => (
          <li key={c.chunkId}>
            <button
              onClick={() => setOpen(open === i ? null : i)}
              aria-expanded={open === i}
              className={`flex max-w-[16rem] items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition ${
                open === i
                  ? "border-indigo-500 bg-indigo-50 text-indigo-900 dark:bg-indigo-950/50 dark:text-indigo-100"
                  : "border-zinc-300 hover:border-indigo-400 dark:border-zinc-700"
              }`}
            >
              <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-[10px] font-semibold text-white">{i + 1}</span>
              <span className="truncate">{c.documentName}</span>
              <span className="shrink-0 text-zinc-500">p.{c.page}</span>
            </button>
          </li>
        ))}
      </ul>
      {active && (
        <div className="mt-2 rounded-xl border border-zinc-200 p-3 text-sm dark:border-zinc-800">
          <p className="font-medium">
            [{open! + 1}] {active.documentName} <span className="font-normal text-zinc-500">· v{active.version} · page {active.page}</span>
            {active.edited && (
              <span className="ml-2 rounded bg-indigo-100 px-1.5 py-0.5 text-xs font-normal text-indigo-900 dark:bg-indigo-900/40 dark:text-indigo-200">edited by you</span>
            )}
          </p>
          {active.snippet.startsWith("|") ? (
            <div className="mt-2">
              <TablePreview text={active.snippet} />
            </div>
          ) : (
            <p className="mt-1 italic text-zinc-600 dark:text-zinc-400">“{active.snippet}”</p>
          )}
          {doc ? (
            <button onClick={() => inspect(doc, active.chunkId)} className="mt-2 text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400">
              View in document
            </button>
          ) : (
            <p className="mt-2 text-xs text-zinc-500">This document version has since been replaced or deleted.</p>
          )}
        </div>
      )}
    </div>
  );
}
