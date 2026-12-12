"use client";

import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { Logo } from "@/components/ui/Logo";
import { ROUTES } from "@/lib/paths";
import { SessionList } from "./SessionList";
import { useShell } from "./ShellContext";

export function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, docs, openDocuments, logout } = useShell();
  const ready = docs.filter((d) => d.status === "ready").length;

  return (
    <aside
      aria-label="Chat history"
      className={`fixed inset-y-0 left-0 z-40 flex w-72 shrink-0 flex-col border-r border-zinc-200 bg-zinc-50 transition-transform duration-200 dark:border-zinc-800 dark:bg-zinc-900 md:static md:z-auto md:translate-x-0 ${
        open ? "translate-x-0" : "-translate-x-full"
      }`}
    >
      <div className="flex items-center justify-between px-4 pb-2 pt-4">
        <Link href={ROUTES.chat} className="flex items-center gap-2 font-semibold tracking-tight">
          <Logo className="h-7 w-7" />
          ViralLens
        </Link>
        <button
          onClick={onClose}
          aria-label="Close menu"
          className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-200/70 md:hidden dark:hover:bg-zinc-800"
        >
          <Icon name="x" />
        </button>
      </div>

      <div className="px-3 pb-2 pt-1">
        <Link
          href={ROUTES.chat}
          className="flex w-full items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm font-medium shadow-sm transition hover:border-indigo-300 hover:text-indigo-700 dark:border-zinc-700 dark:bg-zinc-800 dark:hover:border-indigo-500 dark:hover:text-indigo-300"
        >
          <Icon name="plus" className="h-4 w-4" />
          New chat
        </Link>
      </div>

      <nav className="min-h-0 flex-1 overflow-y-auto px-2 pb-2" aria-label="Your chats">
        <SessionList />
      </nav>

      <div className="space-y-1 border-t border-zinc-200 p-3 dark:border-zinc-800">
        <button
          onClick={openDocuments}
          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-zinc-200/70 dark:hover:bg-zinc-800"
        >
          <Icon name="document" className="h-4 w-4" />
          <span className="flex-1 text-left">Documents &amp; extracted data</span>
          <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-900/50 dark:text-indigo-300">
            {ready}
          </span>
        </button>
        <div className="flex items-center gap-2 rounded-lg px-3 py-2">
          <div
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-zinc-300 text-xs font-semibold uppercase text-zinc-700 dark:bg-zinc-700 dark:text-zinc-200"
            aria-hidden="true"
          >
            {user.email.slice(0, 1)}
          </div>
          <span className="min-w-0 flex-1 truncate text-sm text-zinc-600 dark:text-zinc-400" title={user.email}>
            {user.email}
          </span>
          <button
            onClick={() => void logout()}
            aria-label="Log out"
            title="Log out"
            className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-200/70 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <Icon name="logout" className="h-4 w-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
