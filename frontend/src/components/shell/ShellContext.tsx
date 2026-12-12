"use client";

import { createContext, useContext } from "react";
import type { Doc, Session, User } from "@/lib/types";

export type ShellContextValue = {
  user: User;
  docs: Doc[];
  docsLoaded: boolean;
  refreshDocs: () => Promise<void>;
  sessions: Session[];
  sessionsLoaded: boolean;
  sessionsError: string | null;
  reloadSessions: () => Promise<void>;
  upsertSession: (s: Session) => void;
  dropSessionLocally: (id: string) => void;
  renameSession: (id: string, title: string) => Promise<void>;
  deleteSession: (id: string) => Promise<void>;
  deleteAllSessions: () => Promise<void>;
  activeSessionId: string | null;
  openDocuments: () => void;
  openSidebar: () => void;
  inspect: (doc: Doc, chunkId?: string) => void;
  logout: () => Promise<void>;
};

const ShellContext = createContext<ShellContextValue | null>(null);

export const ShellProvider = ShellContext.Provider;

export function useShell(): ShellContextValue {
  const ctx = useContext(ShellContext);
  if (!ctx) throw new Error("useShell must be used inside <ChatShell>");
  return ctx;
}
