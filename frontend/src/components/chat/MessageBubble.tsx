import { Icon } from "@/components/ui/Icon";
import { Logo } from "@/components/ui/Logo";
import { formatMessageTime } from "@/lib/format";
import type { Message } from "@/lib/types";
import { CopyButton } from "./CopyButton";
import { RichText } from "./RichText";
import { SourceChips } from "./SourceChips";

type Props = { message: Message; failed?: boolean; onRetry?: () => void };

export function MessageBubble({ message: m, failed, onRetry }: Props) {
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
          <span className="text-[11px] text-zinc-400" suppressHydrationWarning>{formatMessageTime(m.createdAt)}</span>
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
        </div>
      </div>
    </div>
  );
}
