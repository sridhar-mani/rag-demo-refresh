"use client";

import { useEffect, useRef, useState } from "react";
import { chatService } from "@/services/chat.service";
import type { ChatAnswer, Citation, Doc } from "@/lib/types";
import { AnswerView } from "./chat/AnswerView";

type Turn = { question: string; result?: ChatAnswer; error?: string };

type Props = { docs: Doc[]; selected: Set<string>; onOpenCitation: (c: Citation) => void };

export function ChatPanel({ docs, selected, onOpenCitation }: Props) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const ready = docs.filter((d) => d.status === "ready");

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth" });
  }, [turns]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const question = input.trim();
    if (!question || busy) return;
    setInput("");
    setBusy(true);
    setTurns((t) => [...t, { question }]);
    try {
      const result = await chatService.ask(question, selected.size ? [...selected] : undefined);
      setTurns((t) => t.map((x, i) => (i === t.length - 1 ? { ...x, result } : x)));
    } catch (err) {
      const error = err instanceof Error ? err.message : "Request failed";
      setTurns((t) => t.map((x, i) => (i === t.length - 1 ? { ...x, error } : x)));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="flex min-w-0 flex-1 flex-col">
      <div className="flex-1 space-y-6 overflow-y-auto p-6">
        {turns.length === 0 && (
          <div className="mx-auto mt-16 max-w-md text-center text-zinc-500">
            <p className="text-lg font-medium text-zinc-800 dark:text-zinc-200">Ask your documents anything</p>
            <p className="mt-2 text-sm">
              {ready.length === 0
                ? "Upload a PDF on the left to get started."
                : selected.size
                  ? `Searching ${selected.size} selected document(s).`
                  : "Searching all your documents. Tick some on the left to narrow it down."}
            </p>
          </div>
        )}
        {turns.map((t, i) => (
          <div key={i} className="mx-auto max-w-3xl space-y-3">
            <div className="ml-auto w-fit max-w-[85%] rounded-2xl bg-indigo-600 px-4 py-2 text-white">{t.question}</div>
            {t.error ? (
              <p role="alert" className="text-sm text-red-600">{t.error}</p>
            ) : !t.result ? (
              <p className="text-sm text-zinc-500">Searching your documents…</p>
            ) : (
              <AnswerView result={t.result} onOpenCitation={onOpenCitation} />
            )}
          </div>
        ))}
        <div ref={end} />
      </div>
      <form onSubmit={send} className="border-t border-zinc-200 p-4 dark:border-zinc-800">
        <div className="mx-auto flex max-w-3xl gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={ready.length ? "Ask a question about your documents…" : "Upload a document first"}
            disabled={ready.length === 0}
            className="flex-1 rounded-lg border border-zinc-300 bg-transparent px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60 dark:border-zinc-700"
          />
          <button
            disabled={busy || !input.trim() || ready.length === 0}
            className="rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-500 disabled:opacity-60"
          >
            Ask
          </button>
        </div>
      </form>
    </section>
  );
}
