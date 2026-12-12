"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { ROUTES } from "@/lib/paths";
import type { Session } from "@/lib/types";

type Props = {
  session: Session;
  active: boolean;
  onRename: (title: string) => Promise<void>;
  onDelete: () => Promise<void>;
};

type Mode = "view" | "rename" | "confirm";

const iconBtn =
  "rounded p-1 text-zinc-500 hover:bg-zinc-300/60 hover:text-zinc-900 focus-visible:opacity-100 dark:hover:bg-zinc-700 dark:hover:text-zinc-100";

export function SessionItem({ session, active, onRename, onDelete }: Props) {
  const [mode, setMode] = useState<Mode>("view");
  const [draft, setDraft] = useState(session.title);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function commitRename() {
    const title = draft.trim();
    if (!title || title === session.title) {
      setMode("view");
      setDraft(session.title);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onRename(title);
      setMode("view");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Rename failed");
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    setBusy(true);
    setError(null);
    try {
      await onDelete();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
      setBusy(false);
    }
  }

  const rowClass = `group relative flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm ${
    active ? "bg-indigo-100 text-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-100" : "hover:bg-zinc-200/60 dark:hover:bg-zinc-800"
  }`;

  if (mode === "rename") {
    return (
      <li className={rowClass}>
        <input
          autoFocus
          value={draft}
          maxLength={120}
          disabled={busy}
          aria-label="Chat title"
          onChange={(e) => setDraft(e.target.value)}
          onFocus={(e) => e.target.select()}
          onBlur={() => void commitRename()}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key === "Escape") {
              setDraft(session.title);
              setMode("view");
            }
          }}
          className="min-w-0 flex-1 rounded border border-indigo-400 bg-white px-1.5 py-0.5 text-sm outline-none dark:bg-zinc-900"
        />
        {error && <span role="alert" className="sr-only">{error}</span>}
      </li>
    );
  }

  if (mode === "confirm") {
    return (
      <li className={`${rowClass} flex-wrap bg-red-50 dark:bg-red-950/40`}>
        <span className="flex-1 truncate text-red-800 dark:text-red-200">Delete this chat?</span>
        <button
          disabled={busy}
          onClick={() => void confirmDelete()}
          className="rounded bg-red-600 px-2 py-0.5 text-xs font-medium text-white hover:bg-red-500 disabled:opacity-60"
        >
          {busy ? "…" : "Delete"}
        </button>
        <button disabled={busy} onClick={() => setMode("view")} className="rounded px-2 py-0.5 text-xs hover:bg-zinc-200 dark:hover:bg-zinc-700">
          Cancel
        </button>
        {error && (
          <span role="alert" className="w-full text-xs text-red-700 dark:text-red-300">
            {error}
          </span>
        )}
      </li>
    );
  }

  return (
    <li className={rowClass}>
      <Link
        href={ROUTES.session(session.id)}
        aria-current={active ? "page" : undefined}
        title={session.title}
        className="min-w-0 flex-1 truncate py-0.5 outline-none focus-visible:underline"
      >
        {session.title || "New chat"}
      </Link>
      <span className="flex shrink-0 items-center opacity-100 md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100">
        <button
          onClick={() => {
            setDraft(session.title);
            setMode("rename");
          }}
          aria-label={`Rename chat ${session.title}`}
          title="Rename"
          className={iconBtn}
        >
          <Icon name="pencil" className="h-3.5 w-3.5" />
        </button>
        <button onClick={() => setMode("confirm")} aria-label={`Delete chat ${session.title}`} title="Delete" className={iconBtn}>
          <Icon name="trash" className="h-3.5 w-3.5" />
        </button>
      </span>
    </li>
  );
}
