"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { DocumentsPanel } from "@/components/documents/DocumentsPanel";
import { ErrorScreen, primaryBtn } from "@/components/feedback/ErrorScreen";
import { DocumentInspector } from "@/components/inspector/DocumentInspector";
import { DOC_POLL_INTERVAL_MS } from "@/lib/constants";
import { ApiError } from "@/lib/errors";
import { ROUTES } from "@/lib/paths";
import type { Doc, Session, User } from "@/lib/types";
import { authService } from "@/services/auth.service";
import { documentsService } from "@/services/documents.service";
import { sessionsService } from "@/services/sessions.service";
import { ShellProvider, type ShellContextValue } from "./ShellContext";
import { Sidebar } from "./Sidebar";

const byRecent = (a: Session, b: Session) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();

/** Authenticated app frame: sidebar + main slot + documents drawer + inspector. Owns session and document state. */
export function ChatShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const [fatal, setFatal] = useState<string | null>(null);

  const [docs, setDocs] = useState<Doc[]>([]);
  const [docsLoaded, setDocsLoaded] = useState(false);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [sessionsLoaded, setSessionsLoaded] = useState(false);
  const [sessionsError, setSessionsError] = useState<string | null>(null);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [docsOpen, setDocsOpen] = useState(false);
  const [inspecting, setInspecting] = useState<{ doc: Doc; chunkId?: string } | null>(null);

  const activeSessionId = useMemo(() => {
    const m = pathname.match(/^\/chat\/([^/]+)/);
    return m ? decodeURIComponent(m[1]) : null;
  }, [pathname]);

  const refreshDocs = useCallback(async () => {
    const list = await documentsService.list();
    setDocs(list);
    setDocsLoaded(true);
  }, []);

  const reloadSessions = useCallback(async () => {
    setSessionsError(null);
    try {
      setSessions((await sessionsService.list()).sort(byRecent));
    } catch (err) {
      setSessionsError(err instanceof Error ? err.message : "Could not load your chats");
    } finally {
      setSessionsLoaded(true);
    }
  }, []);

  // Gate on the session first; documents and history load independently so one failing doesn't blank the app.
  useEffect(() => {
    (async () => {
      try {
        setUser(await authService.me());
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) router.replace(ROUTES.login);
        else setFatal("The app could not connect to its backend. Check your connection and try again.");
        return;
      }
      void refreshDocs().catch(() => setDocsLoaded(true));
      void reloadSessions();
    })();
  }, [router, refreshDocs, reloadSessions]);

  // Poll while any document is still being processed.
  useEffect(() => {
    if (!docs.some((d) => d.status === "processing")) return;
    const t = setInterval(() => void refreshDocs().catch(() => {}), DOC_POLL_INTERVAL_MS);
    return () => clearInterval(t);
  }, [docs, refreshDocs]);

  // Close the mobile sidebar whenever navigation happens.
  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  const upsertSession = useCallback((s: Session) => {
    setSessions((all) => [s, ...all.filter((x) => x.id !== s.id)].sort(byRecent));
  }, []);

  const dropSessionLocally = useCallback((id: string) => {
    setSessions((all) => all.filter((x) => x.id !== id));
  }, []);

  const renameSession = useCallback(
    async (id: string, title: string) => {
      const updated = await sessionsService.rename(id, title);
      setSessions((all) => all.map((x) => (x.id === id ? { ...x, ...updated } : x)));
    },
    [],
  );

  const deleteSession = useCallback(
    async (id: string) => {
      await sessionsService.remove(id);
      setSessions((all) => all.filter((x) => x.id !== id));
      if (id === activeSessionId) router.replace(ROUTES.chat);
    },
    [activeSessionId, router],
  );

  const deleteAllSessions = useCallback(async () => {
    await sessionsService.removeAll();
    setSessions([]);
    router.replace(ROUTES.chat);
  }, [router]);

  const logout = useCallback(async () => {
    await authService.logout().catch(() => {});
    router.replace(ROUTES.login);
  }, [router]);

  const value = useMemo<ShellContextValue | null>(
    () =>
      user && {
        user,
        docs,
        docsLoaded,
        refreshDocs,
        sessions,
        sessionsLoaded,
        sessionsError,
        reloadSessions,
        upsertSession,
        dropSessionLocally,
        renameSession,
        deleteSession,
        deleteAllSessions,
        activeSessionId,
        openDocuments: () => setDocsOpen(true),
        openSidebar: () => setSidebarOpen(true),
        inspect: (doc, chunkId) => setInspecting({ doc, chunkId }),
        logout,
      },
    [user, docs, docsLoaded, refreshDocs, sessions, sessionsLoaded, sessionsError, reloadSessions, upsertSession, dropSessionLocally, renameSession, deleteSession, deleteAllSessions, activeSessionId, logout],
  );

  if (fatal)
    return (
      <ErrorScreen
        title="Can’t reach the server"
        message={fatal}
        actions={
          <button onClick={() => window.location.reload()} className={primaryBtn}>
            Reload
          </button>
        }
      />
    );

  if (!value)
    return (
      <main className="flex h-dvh items-center justify-center text-sm text-zinc-500" aria-busy="true">
        Loading…
      </main>
    );

  return (
    <ShellProvider value={value}>
      <div className="flex h-dvh overflow-hidden bg-white text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
        {sidebarOpen && (
          <div className="fixed inset-0 z-30 bg-black/40 md:hidden" onClick={() => setSidebarOpen(false)} aria-hidden="true" />
        )}
        <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
        <div className="flex min-w-0 flex-1 flex-col">{children}</div>
        {docsOpen && <DocumentsPanel onClose={() => setDocsOpen(false)} />}
        {inspecting && (
          <DocumentInspector doc={inspecting.doc} focusChunkId={inspecting.chunkId} onClose={() => setInspecting(null)} onChanged={() => void refreshDocs().catch(() => {})} />
        )}
      </div>
    </ShellProvider>
  );
}
