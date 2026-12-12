import Link from "next/link";
import type { ReactNode } from "react";

type Props = {
  code?: string;
  title: string;
  message: string;
  /** extra technical detail, shown small (e.g. an error digest to quote to support) */
  detail?: string;
  actions?: ReactNode;
};

/** Shared full-page layout for every error state, so they all look and read the same. */
export function ErrorScreen({ code, title, message, detail, actions }: Props) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 p-6 text-center">
      {code && <p className="text-6xl font-semibold tracking-tight text-indigo-600">{code}</p>}
      <h1 className="text-xl font-semibold">{title}</h1>
      <p className="max-w-md text-sm text-zinc-600 dark:text-zinc-400">{message}</p>
      {detail && <p className="font-mono text-xs text-zinc-400">{detail}</p>}
      <div className="mt-2 flex gap-3">{actions}</div>
    </main>
  );
}

export const primaryBtn = "rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500";
export const secondaryBtn =
  "rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800";

export function HomeLink() {
  return (
    <Link href="/" className={secondaryBtn}>
      Go to home
    </Link>
  );
}
