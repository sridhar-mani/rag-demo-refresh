import type { Session } from "./types";

export type SessionGroup = { label: string; sessions: Session[] };

const DAY = 86_400_000;

/** Buckets sessions (already sorted newest first) into ChatGPT-style date groups by last activity. */
export function groupSessions(sessions: Session[], now: Date = new Date()): SessionGroup[] {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const buckets: SessionGroup[] = [
    { label: "Today", sessions: [] },
    { label: "Yesterday", sessions: [] },
    { label: "Previous 7 days", sessions: [] },
    { label: "Older", sessions: [] },
  ];
  for (const s of sessions) {
    const t = new Date(s.updatedAt).getTime();
    if (t >= startOfToday) buckets[0].sessions.push(s);
    else if (t >= startOfToday - DAY) buckets[1].sessions.push(s);
    else if (t >= startOfToday - 7 * DAY) buckets[2].sessions.push(s);
    else buckets[3].sessions.push(s);
  }
  return buckets.filter((b) => b.sessions.length > 0);
}
