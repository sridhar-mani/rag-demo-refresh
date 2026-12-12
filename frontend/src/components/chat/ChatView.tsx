"use client";

import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useShell } from "@/components/shell/ShellContext";
import { Icon } from "@/components/ui/Icon";
import { errorMessage } from "@/lib/errors";
import { ROUTES } from "@/lib/paths";
import type { Message } from "@/lib/types";
import { sessionsService } from "@/services/sessions.service";
import { Composer } from "./Composer";
import { EmptyState } from "./EmptyState";
import { MessageBubble } from "./MessageBubble";
import { TypingIndicator } from "./TypingIndicator";

export function ChatView() {
  const router = useRouter();
  const params = useParams<{ sessionId?: string[] }>();
  const sessionId = params.sessionId?.[0] ?? null;
  const shell = useShell();
  const { docs, sessions } = shell;

  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [failedId, setFailedId] = useState<string | null>(null);
  const [scope, setScope] = useState<string[] | null>(null);
  const [prefill, setPrefill] = useState<{ text: string } | null>(null);

  const viewRef = useRef<string>(sessionId ?? "new");
  const ownedRef = useRef<string | null>(null);
  const bottom = useRef<HTMLDivElement>(null);

  const load = useCallback(async (id: string) => {
    setLoading(true);
    setLoadError(null);
    try {
      const list = await sessionsService.messages(id);
      if (viewRef.current === id) setMessages(list);
    } catch (err) {
      if (viewRef.current === id) setLoadError(errorMessage(err));
    } finally {
      if (viewRef.current === id) setLoading(false);
    }
  }, []);

  useEffect(() => {
    viewRef.current = sessionId ?? "new";
    setFailedId(null);
    if (!sessionId) {
      ownedRef.current = null;
      setMessages([]);
      setLoadError(null);
      setLoading(false);
      return;
    }
    if (ownedRef.current === sessionId) return; // just created locally: state is already current
    setMessages([]);
    void load(sessionId);
  }, [sessionId, load]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, sending]);

  const session = sessionId ? sessions.find((s) => s.id === sessionId) : undefined;
  const ready = docs.filter((d) => d.status === "ready");
  const processing = docs.some((d) => d.status === "processing");

  async function send(question: string, retryTempId?: string) {
    const startKey = viewRef.current;
    const temp: Message = {
      id: `tmp-${Date.now()}`,
      sessionId: sessionId ?? "",
      role: "user",
      content: question,
      createdAt: new Date().toISOString(),
    };
    setFailedId(null);
    setMessages((prev) => [...prev.filter((m) => m.id !== retryTempId), temp]);
    setSending(true);
    let id = sessionId;
    let created = false;
    try {
      if (!id) {
        const s = await sessionsService.create();
        id = s.id;
        created = true;
        ownedRef.current = id;
        shell.upsertSession(s);
      }
      const res = await sessionsService.send(id, question, scope ?? undefined);
      shell.upsertSession(res.session);
      if (viewRef.current === startKey || created) {
        setMessages((prev) => [...prev.filter((m) => m.id !== temp.id), res.userMessage, res.assistantMessage]);
      }
      if (created) {
        viewRef.current = id;
        router.replace(ROUTES.session(id));
      }
    } catch (err) {
      if (created && id) {
        ownedRef.current = null;
        shell.dropSessionLocally(id);
        void sessionsService.remove(id).catch(() => {});
      }
      if (viewRef.current === startKey) {
        setFailedId(temp.id);
        setLoadError(errorMessage(err));
      }
    } finally {
      setSending(false);
    }
  }

  // Edit-and-resend / regenerate: drop this message and everything after it on the server, then ask again.
  async function resendFrom(userMsg: Message, question: string) {
    if (!sessionId || userMsg.id.startsWith("tmp-")) return;
    try {
      await sessionsService.truncateFrom(sessionId, userMsg.id);
    } catch (err) {
      setLoadError(errorMessage(err));
      return;
    }
    setMessages((prev) => prev.slice(0, prev.findIndex((m) => m.id === userMsg.id)));
    await send(question);
  }

  const empty = messages.length === 0 && !loading && !sending;

  return (
    <main className="flex min-w-0 flex-1 flex-col">
      <header className="flex items-center gap-2 border-b border-zinc-200 px-3 py-2.5 dark:border-zinc-800">
        <button onClick={shell.openSidebar} aria-label="Open sidebar" className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 md:hidden dark:hover:bg-zinc-800">
          <Icon name="menu" />
        </button>
        <h1 className="min-w-0 flex-1 truncate text-sm font-medium">{session?.title ?? "New chat"}</h1>
        <button onClick={shell.openDocuments} className="flex items-center gap-1.5 rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium hover:border-indigo-400 dark:border-zinc-700">
          <Icon name="document" className="h-4 w-4" />
          Data &amp; documents
          <span className="rounded-full bg-zinc-100 px-1.5 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">{docs.length}</span>
        </button>
      </header>

      <div className="flex-1 overflow-y-auto">
        {loading && <p className="p-6 text-center text-sm text-zinc-500" role="status">Loading conversation…</p>}
        {empty && !loadError && (
          <EmptyState hasReadyDocs={ready.length > 0} hasProcessing={processing} onUpload={shell.openDocuments} onPick={(text) => setPrefill({ text })} />
        )}
        {!loading && (
          <div className="mx-auto flex max-w-3xl flex-col gap-5 px-4 py-6">
            {messages.map((m, i) => (
              <MessageBubble
                key={m.id}
                message={m}
                disabled={sending}
                failed={m.id === failedId}
                onRetry={() => void send(m.content, m.id)}
                onEdit={m.role === "user" ? (text) => void resendFrom(m, text) : undefined}
                onRegenerate={
                  m.role === "assistant" && i === messages.length - 1 && messages[i - 1]?.role === "user"
                    ? () => void resendFrom(messages[i - 1], messages[i - 1].content)
                    : undefined
                }
              />
            ))}
            {sending && <TypingIndicator />}
            {loadError && (
              <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">
                {loadError}
                {sessionId && messages.length === 0 && (
                  <button onClick={() => void load(sessionId)} className="ml-2 font-medium underline">Try again</button>
                )}
              </p>
            )}
            <div ref={bottom} />
          </div>
        )}
      </div>

      <Composer docs={docs} scope={scope} onScope={setScope} busy={sending} canAsk={ready.length > 0} onSend={(q) => void send(q)} prefill={prefill} />
    </main>
  );
}
