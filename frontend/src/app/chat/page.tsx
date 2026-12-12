"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ErrorScreen, primaryBtn } from "@/components/feedback/ErrorScreen";
import { ChatPanel } from "@/components/ChatPanel";
import { DocumentSidebar } from "@/components/DocumentSidebar";
import { DocumentInspector } from "@/components/inspector/DocumentInspector";
import { ApiError } from "@/lib/errors";
import { DOC_POLL_INTERVAL_MS } from "@/lib/constants";
import { ROUTES } from "@/lib/paths";
import { authService } from "@/services/auth.service";
import { documentsService } from "@/services/documents.service";
import type { Citation, Doc, User } from "@/lib/types";

export default function ChatPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [docs, setDocs] = useState<Doc[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loadError, setLoadError] = useState<string | null>(null);
  const [inspect, setInspect] = useState<{ doc: Doc; chunkId?: string } | null>(null);

  const refresh = useCallback(async () => {
    const list = await documentsService.list();
    setDocs(list);
    // drop selections for documents that no longer exist (deleted / replaced)
    setSelected((s) => new Set([...s].filter((id) => list.some((d) => d.id === id))));
  }, []);

  useEffect(() => {
    (async () => {
      try {
        setUser(await authService.me());
        await refresh();
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) router.replace(ROUTES.login);
        else setLoadError("The app could not connect to its backend. Check your connection and try again.");
      }
    })();
  }, [refresh, router]);

  // poll while any document is still being processed
  useEffect(() => {
    if (!docs.some((d) => d.status === "processing")) return;
    const t = setInterval(() => void refresh(), DOC_POLL_INTERVAL_MS);
    return () => clearInterval(t);
  }, [docs, refresh]);

  if (loadError)
    return (
      <ErrorScreen
        title="Can’t reach the server"
        message={loadError}
        actions={
          <button onClick={() => window.location.reload()} className={primaryBtn}>
            Reload
          </button>
        }
      />
    );

  if (!user) return <main className="flex min-h-screen items-center justify-center text-zinc-500">Loading…</main>;

  return (
    <div className="flex h-screen flex-col">
      <header className="flex items-center justify-between border-b border-zinc-200 px-4 py-2 dark:border-zinc-800">
        <span className="font-semibold">ViralLens</span>
        <div className="flex items-center gap-3 text-sm">
          <span className="text-zinc-500">{user.email}</span>
          <button
            onClick={async () => {
              await authService.logout();
              router.replace(ROUTES.login);
            }}
            className="text-indigo-600 hover:underline"
          >
            Log out
          </button>
        </div>
      </header>
      <div className="flex min-h-0 flex-1">
        <DocumentSidebar
          docs={docs}
          selected={selected}
          onToggle={(id) =>
            setSelected((s) => {
              const n = new Set(s);
              if (n.has(id)) n.delete(id);
              else n.add(id);
              return n;
            })
          }
          onChanged={refresh}
          onInspect={(doc) => setInspect({ doc })}
        />
        <ChatPanel
          docs={docs}
          selected={selected}
          onOpenCitation={(c: Citation) => {
            const doc = docs.find((d) => d.id === c.documentId);
            if (doc) setInspect({ doc, chunkId: c.chunkId });
          }}
        />
      </div>
      {inspect && <DocumentInspector doc={inspect.doc} focusChunkId={inspect.chunkId} onClose={() => setInspect(null)} />}
    </div>
  );
}
