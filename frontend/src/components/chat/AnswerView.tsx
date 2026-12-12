import type { ChatAnswer, Citation } from "@/lib/types";
import { CitationCard } from "./CitationCard";

type Props = { result: ChatAnswer; onOpenCitation: (c: Citation) => void };

export function AnswerView({ result, onOpenCitation }: Props) {
  if (!result.grounded) {
    return (
      <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
        <p className="font-medium">Not found in your documents</p>
        <p className="mt-1">{result.answer}</p>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <p className="whitespace-pre-wrap leading-relaxed">{result.answer}</p>
      <ul className="space-y-2">
        {result.citations.map((c, i) => (
          <CitationCard key={`${c.chunkId}-${i}`} index={i} citation={c} onOpen={onOpenCitation} />
        ))}
      </ul>
    </div>
  );
}
