"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import type { Doc } from "@/lib/types";
import { ScopePicker } from "./ScopePicker";

type Props = {
  docs: Doc[];
  scope: string[] | null;
  onScope: (ids: string[] | null) => void;
  busy: boolean;
  canAsk: boolean;
  onSend: (q: string) => void;
  /** set to prefill (e.g. from a suggested prompt); changes object identity each time */
  prefill?: { text: string } | null;
};

export function Composer({ docs, scope, onScope, busy, canAsk, onSend, prefill }: Props) {
  const [text, setText] = useState("");
  const area = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (prefill) {
      setText(prefill.text);
      area.current?.focus();
    }
  }, [prefill]);

  useEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [text]);

  const disabled = busy || !canAsk;
  const trimmed = text.trim();

  function submit() {
    if (disabled || !trimmed) return;
    onSend(trimmed);
    setText("");
  }

  return (
    <div className="border-t border-zinc-200 bg-white px-4 pb-4 pt-3 dark:border-zinc-800 dark:bg-zinc-950">
      <div className="mx-auto max-w-3xl">
        <div className="mb-2">
          <ScopePicker docs={docs} value={scope} onChange={onScope} />
        </div>
        <div className="flex items-end gap-2 rounded-2xl border border-zinc-300 bg-white px-3 py-2 focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/20 dark:border-zinc-700 dark:bg-zinc-900">
          <textarea
            ref={area}
            value={text}
            rows={1}
            disabled={!canAsk}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                submit();
              }
            }}
            placeholder={canAsk ? "Ask a question about your documents…" : "Upload a PDF to start asking questions"}
            aria-label="Your question"
            className="max-h-[200px] flex-1 resize-none bg-transparent py-1.5 text-sm outline-none placeholder:text-zinc-400"
          />
          <button
            onClick={submit}
            disabled={disabled || !trimmed}
            aria-label="Send"
            className="mb-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Icon name="send" className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-1.5 text-center text-[11px] text-zinc-400">Enter to send · Shift+Enter for a new line · Answers can be wrong; check the sources.</p>
      </div>
    </div>
  );
}
