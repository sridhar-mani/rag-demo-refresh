"use client";

import { useRef, useState } from "react";
import { ACCEPTED_UPLOAD_MIME, MAX_UPLOAD_BYTES, MAX_UPLOAD_MB } from "@/lib/constants";
import { documentsService } from "@/services/documents.service";
import type { Doc } from "@/lib/types";


type Props = {
  docs: Doc[];
  selected: Set<string>;
  onToggle: (id: string) => void;
  onChanged: () => Promise<void> | void;
  onInspect: (doc: Doc) => void;
};

export function DocumentSidebar({ docs, selected, onToggle, onChanged, onInspect }: Props) {
  const fileInput = useRef<HTMLInputElement>(null);
  const replaceTarget = useRef<string | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function pick(replacesId?: string) {
    replaceTarget.current = replacesId;
    fileInput.current?.click();
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.type !== ACCEPTED_UPLOAD_MIME) return setError("Only PDF files are supported for now.");
    if (file.size > MAX_UPLOAD_BYTES) return setError(`File is larger than ${MAX_UPLOAD_MB} MB.`);
    setBusy(true);
    setError(null);
    try {
      await documentsService.upload(file, replaceTarget.current);
      await onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  async function remove(doc: Doc) {
    if (!confirm(`Permanently delete "${doc.name}"? This also removes everything extracted from it.`)) return;
    setError(null);
    try {
      await documentsService.remove(doc.id);
      await onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    }
  }

  return (
    <aside className="flex h-full w-80 shrink-0 flex-col border-r border-zinc-200 dark:border-zinc-800">
      <div className="p-4">
        <input ref={fileInput} type="file" accept={ACCEPTED_UPLOAD_MIME} hidden onChange={onFile} />
        <button
          onClick={() => pick()}
          disabled={busy}
          className="w-full rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-60"
        >
          {busy ? "Uploading…" : "Upload PDF"}
        </button>
        {error && (
          <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">
            {error}
          </p>
        )}
      </div>
      <ul className="flex-1 space-y-1 overflow-y-auto px-2 pb-4">
        {docs.length === 0 && <li className="px-2 text-sm text-zinc-500">No documents yet. Upload a PDF to begin.</li>}
        {docs.map((d) => (
          <li key={d.id} className="rounded-lg border border-transparent p-2 hover:border-zinc-200 dark:hover:border-zinc-800">
            <label className="flex cursor-pointer items-start gap-2">
              <input
                type="checkbox"
                className="mt-1"
                checked={selected.has(d.id)}
                disabled={d.status !== "ready"}
                onChange={() => onToggle(d.id)}
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium" title={d.name}>
                  {d.name}
                </span>
                <span className="text-xs text-zinc-500">
                  v{d.version} · {d.status === "ready" ? `${d.pages ?? "?"} pages` : d.status}
                </span>
              </span>
            </label>
            {d.status === "failed" && d.error && <p className="ml-6 text-xs text-red-600">{d.error}</p>}
            {d.status === "ready" && d.error && <p className="ml-6 text-xs text-amber-700 dark:text-amber-400">{d.error}</p>}
            <div className="ml-6 mt-1 flex flex-wrap gap-3 text-xs">
              {d.status === "ready" && (
                <button onClick={() => onInspect(d)} className="text-indigo-600 hover:underline">
                  View &amp; correct data
                </button>
              )}
              <button onClick={() => pick(d.id)} className="text-indigo-600 hover:underline">
                Upload new version
              </button>
              <button onClick={() => remove(d)} className="text-red-600 hover:underline">
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
    </aside>
  );
}
