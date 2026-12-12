import { TablePreview } from "@/components/inspector/TablePreview";
import type { Citation } from "@/lib/types";

type Props = { index: number; citation: Citation; onOpen: (c: Citation) => void };

export function CitationCard({ index, citation: c, onOpen }: Props) {
  return (
    <li className="rounded-lg border border-zinc-200 p-3 text-sm dark:border-zinc-800">
      <p className="font-medium">
        [{index + 1}] {c.documentName}{" "}
        <span className="font-normal text-zinc-500">
          · v{c.version} · page {c.page}
        </span>
        {c.edited && (
          <span className="ml-2 rounded bg-indigo-100 px-1.5 py-0.5 text-xs font-normal text-indigo-900 dark:bg-indigo-900/40 dark:text-indigo-200">
            edited by you
          </span>
        )}
      </p>
      {c.snippet.startsWith("|") ? (
        <div className="mt-2">
          <TablePreview text={c.snippet} />
        </div>
      ) : (
        <p className="mt-1 italic text-zinc-600 dark:text-zinc-400">“{c.snippet}”</p>
      )}
      <button onClick={() => onOpen(c)} className="mt-2 text-xs text-indigo-600 hover:underline">
        View in document
      </button>
    </li>
  );
}
