"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import type { Doc } from "@/lib/types";

type Props = { docs: Doc[]; value: string[] | null; onChange: (ids: string[] | null) => void };

/** Chip showing what the question searches; popover lets the user narrow it to specific documents. */
export function ScopePicker({ docs, value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const ready = docs.filter((d) => d.status === "ready");

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const selected = value ? ready.filter((d) => value.includes(d.id)) : ready;
  const label = !value || selected.length === ready.length ? `All documents (${ready.length})` : `${selected.length} of ${ready.length} documents`;

  function toggle(id: string) {
    const current = new Set(selected.map((d) => d.id));
    if (current.has(id)) current.delete(id);
    else current.add(id);
    onChange(current.size === 0 || current.size === ready.length ? null : [...current]);
  }

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        aria-haspopup="true"
        aria-expanded={open}
        disabled={ready.length === 0}
        className="flex items-center gap-1.5 rounded-full border border-zinc-300 px-2.5 py-1 text-xs hover:border-indigo-400 disabled:opacity-50 dark:border-zinc-700"
      >
        <Icon name="document" className="h-3.5 w-3.5" />
        Searching: {label}
        <Icon name="chevron" className="h-3 w-3" />
      </button>
      {open && (
        <div className="absolute bottom-full left-0 z-20 mb-2 w-72 rounded-xl border border-zinc-200 bg-white p-2 shadow-lg dark:border-zinc-700 dark:bg-zinc-900">
          <p className="px-2 py-1 text-xs font-medium text-zinc-500">Limit this question to:</p>
          <ul className="max-h-56 overflow-y-auto">
            {ready.map((d) => (
              <li key={d.id}>
                <label className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800">
                  <input type="checkbox" checked={selected.some((s) => s.id === d.id)} onChange={() => toggle(d.id)} className="accent-indigo-600" />
                  <span className="truncate">{d.name}</span>
                  <span className="ml-auto text-xs text-zinc-500">v{d.version}</span>
                </label>
              </li>
            ))}
          </ul>
          <button onClick={() => onChange(null)} className="mt-1 w-full rounded-md px-2 py-1 text-left text-xs text-indigo-600 hover:bg-zinc-100 dark:text-indigo-400 dark:hover:bg-zinc-800">
            Select all
          </button>
        </div>
      )}
    </div>
  );
}
