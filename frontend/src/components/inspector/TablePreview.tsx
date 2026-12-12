import { parseMarkdownTable } from "@/lib/markdown-table";

/** Renders table chunks as a real table. Anything unparseable falls back to plain monospace text. */
export function TablePreview({ text }: { text: string }) {
  const rows = parseMarkdownTable(text);
  if (!rows) return <pre className="overflow-x-auto whitespace-pre-wrap font-mono text-xs">{text}</pre>;
  const [head, ...body] = rows;
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full border-collapse text-sm">
        <thead>
          <tr>
            {head.map((c, i) => (
              <th key={i} className="border border-zinc-300 bg-zinc-100 px-2 py-1 text-left font-medium dark:border-zinc-700 dark:bg-zinc-900">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {body.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j} className="border border-zinc-300 px-2 py-1 dark:border-zinc-700">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
