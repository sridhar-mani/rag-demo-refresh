"use client";

import { useMemo, useState } from "react";
import { groupSessions } from "@/lib/group-sessions";
import { SessionItem } from "./SessionItem";
import { useShell } from "./ShellContext";

export function SessionList() {
  const { sessions, sessionsLoaded, sessionsError, reloadSessions, activeSessionId, renameSession, deleteSession, deleteAllSessions } = useShell();
  const [clearing, setClearing] = useState<"idle" | "confirm" | "busy">("idle");
  const groups = useMemo(() => groupSessions(sessions), [sessions]);

  if (!sessionsLoaded) {
    return (
      <div className="space-y-2 px-2 pt-3" aria-busy="true" aria-label="Loading chats">
        {[60, 80, 50, 70].map((w) => (
          <div key={w} className="h-7 animate-pulse rounded-md bg-zinc-200/70 dark:bg-zinc-800" style={{ width: `${w}%` }} />
        ))}
      </div>
    );
  }

  if (sessionsError) {
    return (
      <div role="alert" className="m-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
        <p>Couldn’t load your chats.</p>
        <button onClick={() => void reloadSessions()} className="mt-1 font-medium underline">
          Try again
        </button>
      </div>
    );
  }

  if (groups.length === 0) {
    return <p className="px-3 pt-4 text-sm text-zinc-500">No chats yet. Ask your first question to start one.</p>;
  }

  return (
    <div className="space-y-4 pt-2">
      <div className="px-3">
        {clearing === "idle" ? (
          <button onClick={() => setClearing("confirm")} className="text-xs font-medium text-red-600 hover:underline dark:text-red-400">
            Clear all chats
          </button>
        ) : (
          <div className="flex items-center gap-2 rounded-lg bg-red-50 px-2 py-1.5 text-xs dark:bg-red-950/40">
            <span className="flex-1 text-red-800 dark:text-red-200">Delete all {sessions.length} chats?</span>
            <button
              disabled={clearing === "busy"}
              onClick={async () => {
                setClearing("busy");
                try { await deleteAllSessions(); } finally { setClearing("idle"); }
              }}
              className="rounded bg-red-600 px-2 py-0.5 font-medium text-white disabled:opacity-60"
            >
              {clearing === "busy" ? "…" : "Delete all"}
            </button>
            <button onClick={() => setClearing("idle")} className="rounded px-2 py-0.5 hover:bg-zinc-200 dark:hover:bg-zinc-700">Cancel</button>
          </div>
        )}
      </div>
      {groups.map((g) => (
        <section key={g.label} aria-label={g.label}>
          <h2 className="px-3 pb-1 text-xs font-medium uppercase tracking-wide text-zinc-500">{g.label}</h2>
          <ul className="space-y-0.5">
            {g.sessions.map((s) => (
              <SessionItem
                key={s.id}
                session={s}
                active={s.id === activeSessionId}
                onRename={(title) => renameSession(s.id, title)}
                onDelete={() => deleteSession(s.id)}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
