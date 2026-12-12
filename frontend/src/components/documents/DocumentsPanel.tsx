"use client";

import { useEffect, useRef, useState } from "react";
import { useShell } from "@/components/shell/ShellContext";
import { Icon } from "@/components/ui/Icon";
import { ACCEPTED_UPLOAD_MIME, MAX_UPLOAD_BYTES, MAX_UPLOAD_MB } from "@/lib/constants";
import type { Doc } from "@/lib/types";
import { documentsService } from "@/services/documents.service";
import { DocumentRow } from "./DocumentRow";

/** Right-hand drawer: upload (drag & drop or picker), status per document, versions, correction, delete. */
export function DocumentsPanel({ onClose }: { onClose: () => void }) {
  const { docs, docsLoaded, refreshDocs, inspect } = useShell();
  const fileInput = useRef<HTMLInputElement>(null);
  const replaceTarget = useRef<string | undefined>(undefined);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function validate(file: File): string | null {
    if (file.type !== ACCEPTED_UPLOAD_MIME && !file.name.toLowerCase().endsWith(".pdf")) return `${file.name}: only PDF files are supported for now.`;
    if (file.size > MAX_UPLOAD_BYTES) return `${file.name}: larger than ${MAX_UPLOAD_MB} MB.`;
    return null;
  }

  async function upload(files: File[], replacesId?: string) {
    if (!files.length) return;
    setError(null);
    setUploading(true);
    const problems: string[] = [];
    for (const file of files) {
      const invalid = validate(file);
      if (invalid) {
        problems.push(invalid);
        continue;
      }
      try {
        await documentsService.upload(file, replacesId);
      } catch (err) {
        problems.push(`${file.name}: ${err instanceof Error ? err.message : "Upload failed"}`);
      }
    }
    await refreshDocs().catch(() => {});
    setUploading(false);
    if (problems.length) setError(problems.join("\n"));
  }

  function pick(replacesId?: string) {
    replaceTarget.current = replacesId;
    fileInput.current?.click();
  }

  async function remove(doc: Doc) {
    await documentsService.remove(doc.id);
    await refreshDocs();
  }

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/40" onClick={onClose}>
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Documents"
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-md flex-col bg-white shadow-xl dark:bg-zinc-950"
      >
        <header className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
          <div>
            <h2 className="font-semibold">Your documents</h2>
            <p className="text-xs text-zinc-500">Private to your account. Answers only come from these.</p>
          </div>
          <button onClick={onClose} aria-label="Close documents" className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800">
            <Icon name="x" />
          </button>
        </header>

        <div className="p-4">
          <input
            ref={fileInput}
            type="file"
            accept={`${ACCEPTED_UPLOAD_MIME},.pdf`}
            multiple
            hidden
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              e.target.value = "";
              void upload(replaceTarget.current ? files.slice(0, 1) : files, replaceTarget.current);
            }}
          />
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              replaceTarget.current = undefined;
              void upload(Array.from(e.dataTransfer.files));
            }}
            className={`flex flex-col items-center gap-2 rounded-xl border-2 border-dashed px-4 py-6 text-center transition ${
              dragging ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40" : "border-zinc-300 dark:border-zinc-700"
            }`}
          >
            <Icon name="upload" className="h-7 w-7 text-zinc-400" />
            <p className="text-sm">
              Drag PDFs here or{" "}
              <button onClick={() => pick()} disabled={uploading} className="font-medium text-indigo-600 hover:underline disabled:opacity-60 dark:text-indigo-400">
                browse
              </button>
            </p>
            <p className="text-xs text-zinc-500">PDF only, up to {MAX_UPLOAD_MB} MB each. Uploading the same file name creates a new version.</p>
            {uploading && <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400" role="status">Uploading…</p>}
          </div>
          {error && (
            <p role="alert" className="mt-2 whitespace-pre-line rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950/40 dark:text-red-300">
              {error}
            </p>
          )}
        </div>

        <ul className="flex-1 space-y-2 overflow-y-auto px-4 pb-4" aria-label="Uploaded documents">
          {!docsLoaded && <li className="text-sm text-zinc-500">Loading…</li>}
          {docsLoaded && docs.length === 0 && <li className="px-1 text-sm text-zinc-500">No documents yet. Upload a PDF to start asking questions.</li>}
          {docs.map((d) => (
            <DocumentRow key={d.id} doc={d} onInspect={(doc) => inspect(doc)} onReplace={(doc) => pick(doc.id)} onDelete={remove} />
          ))}
        </ul>
      </section>
    </div>
  );
}
