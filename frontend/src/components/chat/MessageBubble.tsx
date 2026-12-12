import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { Logo } from "@/components/ui/Logo";
import { formatMessageTime } from "@/lib/format";
import type { Message } from "@/lib/types";
import { CopyButton } from "./CopyButton";
import { RichText } from "./RichText";
import { SourceChips } from "./SourceChips";

type Props = {
  message: Message;
  failed?: boolean;
  onRetry?: () => void;
  onEdit?: (text: string) => void;
  onRegenerate?: () => void;
  disabled?: boolean;
};

export function MessageBubble({ message: m, failed, onRetry, onEdit, onRegenerate, disabled }: Props) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(m.content);
  if (m.role === "user" && editing) {
    return (
      <div className="flex flex-col items-end gap-2">
        <textarea
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          rows={3}
          aria-label="Edit message"
          className="w-full max-w-[85%] rounded-xl border border-indigo-400 bg-white p-3 text-sm outline-none dark:bg-zinc-900"
        />
        <div className="flex gap-2 text-xs">
          <button onClick={() => { setEditing(false); setDraft(m.content); }} className="rounded px-2.5 py-1 hover:bg-zinc-200 dark:hover:bg-zinc-800">Cancel</button>
          <button
            disabled={draft.trim().length < 2}
            onClick={() => { setEditing(false); onEdit?.(draft.trim()); }}
            className="rounded bg-indigo-600 px-2.5 py-1 font-medium text-white disabled:opacity-50"
          >
            Save &amp; resend
          </button>
        </div>
      </div>
    );
  }
  if (m.role === "user") {
    return (
      <div className="flex flex-col items-end gap-1">
        <div className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-indigo-600 px-4 py-2.5 text-sm text-white ${failed ? "opacity-60" : ""}`}>
          {m.content}
        </div>
        {failed ? (
          <button onClick={onRetry} className="flex items-center gap-1 text-xs font-medium text-red-600 hover:underline dark:text-red-400">
            <Icon name="retry" className="h-3.5 w-3.5" /> Couldn’t send. Retry
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-zinc-400" suppressHydrationWarning>{formatMessageTime(m.createdAt)}</span>
            {onEdit && !disabled && (
              <button onClick={() => { setDraft(m.content); setEditing(true); }} className="flex items-center gap-1 text-[11px] font-medium text-zinc-500 hover:text-indigo-600">
                <Icon name="pencil" className="h-3 w-3" /> Edit
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  const notFound = m.grounded === false;
  return (
    <div className="flex items-start gap-3">
      <Logo className="h-8 w-8" />
      <div className="min-w-0 max-w-[85%] flex-1">
        {notFound ? (
          <div className="rounded-2xl rounded-tl-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm dark:border-amber-900/60 dark:bg-amber-950/30">
            <p className="font-medium text-amber-900 dark:text-amber-200">Not found in your documents</p>
            <p className="mt-1 text-amber-900/80 dark:text-amber-100/80">{m.content}</p>
          </div>
        ) : (
          <div className="rounded-2xl rounded-tl-md bg-zinc-100 px-4 py-3 text-sm dark:bg-zinc-900">
            <RichText text={m.content} />
            <SourceChips citations={m.citations ?? []} />
          </div>
        )}
        <div className="mt-1 flex items-center gap-2 pl-1">
          <span className="text-[11px] text-zinc-400" suppressHydrationWarning>{formatMessageTime(m.createdAt)}</span>
          <CopyButton text={m.content} />
          {onRegenerate && !disabled && (
            <button onClick={onRegenerate} className="flex items-center gap-1 text-[11px] font-medium text-zinc-500 hover:text-indigo-600">
              <Icon name="retry" className="h-3 w-3" /> Regenerate
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
