import { Icon } from "@/components/ui/Icon";
import { Logo } from "@/components/ui/Logo";

type Props = { hasReadyDocs: boolean; hasProcessing: boolean; onUpload: () => void; onPick: (q: string) => void };

const SUGGESTIONS = ["Summarize the key points of my documents", "What dates, deadlines or notice periods are mentioned?", "List any amounts or fees and where they appear"];

export function EmptyState({ hasReadyDocs, hasProcessing, onUpload, onPick }: Props) {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-12 text-center">
      <Logo className="h-14 w-14" />
      <h2 className="mt-5 text-2xl font-semibold">Ask your documents anything</h2>
      <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
        Every answer comes with the exact page it was taken from. If your documents don’t say, you’ll be told so instead of getting a guess.
      </p>

      {hasReadyDocs ? (
        <div className="mt-6 flex w-full flex-col gap-2">
          {SUGGESTIONS.map((s) => (
            <button key={s} onClick={() => onPick(s)} className="rounded-xl border border-zinc-200 px-4 py-3 text-left text-sm transition hover:border-indigo-400 hover:bg-indigo-50/50 dark:border-zinc-800 dark:hover:bg-indigo-950/30">
              {s}
            </button>
          ))}
        </div>
      ) : hasProcessing ? (
        <p className="mt-6 text-sm text-amber-700 dark:text-amber-400" role="status">Your documents are being processed. You can start asking in a moment.</p>
      ) : (
        <button onClick={onUpload} className="mt-6 flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-500">
          <Icon name="upload" className="h-4 w-4" /> Upload your first PDF
        </button>
      )}

      <ul className="mt-8 flex flex-wrap justify-center gap-2 text-xs text-zinc-500">
        {["Private to your account", "Cited answers only", "Tables understood", "Delete means gone"].map((t) => (
          <li key={t} className="rounded-full bg-zinc-100 px-3 py-1 dark:bg-zinc-900">{t}</li>
        ))}
      </ul>
    </div>
  );
}
