"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import type { Doc } from "@/lib/types";

type Props = {
  doc: Doc;
  onInspect: (doc: Doc) => void;
  onReplace: (doc: Doc) => void;
  onDelete: (doc: Doc) => Promise<void>;
};

const STATUS: Record<Doc["status"], { label: string; cls: string }> = {
  ready: { label: "Ready", cls: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300" },
  processing: { label: "Processing", cls: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300" },
  failed: { label: "Failed", cls: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300" },
};

const linkBtn = "text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400";

export function DocumentRow({ doc, onInspect, onReplace, onDelete }: Props) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const status = STATUS[doc.status];

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      await onDelete(doc);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
      setBusy(false);
    }
  }

  return (
    <li className="rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-500 dark:bg-zinc-800">
          <Icon name="document" className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium" title={doc.name}>
            {doc.name}
          </p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-500">
            <span>v{doc.version}</span>
            {doc.status === "ready" && doc.pages != null && <span>{doc.pages} page{doc.pages === 1 ? "" : "s"}</span>}
            {doc.status === "ready" && (doc.needsReview ?? 0) > 0 && (
              <span className="rounded bg-amber-100 px-1.5 py-0.5 font-medium text-amber-900 dark:bg-amber-900/40 dark:text-amber-200">{doc.needsReview} to review</span>
            )}
            <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium ${status.cls}`}>
              {doc.status === "processing" && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />}
              {status.label}
            </span>
          </p>
          {doc.error && (
            <p
              role={doc.status === "failed" ? "alert" : undefined}
              className={`mt-1.5 flex items-start gap-1 text-xs ${doc.status === "failed" ? "text-red-700 dark:text-red-400" : "text-amber-700 dark:text-amber-400"}`}
            >
              <Icon name="warning" className="mt-px h-3.5 w-3.5 shrink-0" />
              <span>{doc.error}</span>
            </p>
          )}
        </div>
      </div>

      {confirming ? (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-xs dark:bg-red-950/40">
          <span className="flex-1 text-red-800 dark:text-red-200">Permanently delete this document and everything extracted from it?</span>
          <button
            disabled={busy}
            onClick={() => void remove()}
            className="rounded bg-red-600 px-2.5 py-1 font-medium text-white hover:bg-red-500 disabled:opacity-60"
          >
            {busy ? "Deleting…" : "Delete"}
          </button>
          <button disabled={busy} onClick={() => setConfirming(false)} className="rounded px-2.5 py-1 hover:bg-zinc-200 dark:hover:bg-zinc-700">
            Cancel
          </button>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 pl-12">
          {doc.status === "ready" && (
            <button onClick={() => onInspect(doc)} className="rounded-md bg-indigo-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-indigo-500">
              Inspect / edit extracted data
            </button>
          )}
          <button onClick={() => onReplace(doc)} className={linkBtn}>
            Upload new version
          </button>
          <button onClick={() => setConfirming(true)} className="text-xs font-medium text-red-600 hover:underline dark:text-red-400">
            Delete
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-2 pl-12 text-xs text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </li>
  );
}
