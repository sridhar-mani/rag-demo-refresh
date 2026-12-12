import type { Db } from "../../db/tenant.js";
import type { Hit } from "./retrieval.repository.js";

export type Session = { id: string; title: string; createdAt: string; updatedAt: string };
export type Citation = {
  chunkId: string; documentId: string; documentName: string; version: number; page: number; snippet: string; edited?: boolean;
};
export type Message = {
  id: string; sessionId: string; role: "user" | "assistant"; content: string;
  grounded?: boolean; citations?: Citation[]; createdAt: string;
};

type SessionRow = { id: string; title: string; created_at: Date; updated_at: Date };
const toSession = (r: SessionRow): Session => ({ id: r.id, title: r.title, createdAt: r.created_at.toISOString(), updatedAt: r.updated_at.toISOString() });

type MessageRow = { id: string; session_id: string; role: "user" | "assistant"; content: string; grounded: boolean | null; created_at: Date };
const toMessage = (r: MessageRow): Message => ({
  id: r.id, sessionId: r.session_id, role: r.role, content: r.content, createdAt: r.created_at.toISOString(),
  ...(r.grounded === null ? {} : { grounded: r.grounded }),
});

/** Tables are shown whole (cut mid-row they would be misleading); prose is shortened. */
export function snippetOf(type: string, text: string): string {
  const max = type === "table" ? 1500 : 320;
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

export const sessionRepository = {
  async removeAll(db: Db, userId: string): Promise<number> {
    const { rowCount } = await db.query("DELETE FROM chat_sessions WHERE user_id = $1", [userId]);
    return rowCount ?? 0;
  },

  async list(db: Db, userId: string): Promise<Session[]> {
    const { rows } = await db.query<SessionRow>("SELECT id, title, created_at, updated_at FROM chat_sessions WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 200", [userId]);
    return rows.map(toSession);
  },
  async get(db: Db, userId: string, id: string): Promise<Session | null> {
    const { rows } = await db.query<SessionRow>("SELECT id, title, created_at, updated_at FROM chat_sessions WHERE user_id = $1 AND id = $2", [userId, id]);
    return rows[0] ? toSession(rows[0]) : null;
  },
  async create(db: Db, userId: string, title: string): Promise<Session> {
    const { rows } = await db.query<SessionRow>("INSERT INTO chat_sessions (user_id, title) VALUES ($1, $2) RETURNING id, title, created_at, updated_at", [userId, title]);
    return toSession(rows[0]);
  },
  async rename(db: Db, userId: string, id: string, title: string): Promise<Session | null> {
    const { rows } = await db.query<SessionRow>("UPDATE chat_sessions SET title = $3 WHERE user_id = $1 AND id = $2 RETURNING id, title, created_at, updated_at", [userId, id, title]);
    return rows[0] ? toSession(rows[0]) : null;
  },
  async touch(db: Db, userId: string, id: string, title?: string): Promise<Session> {
    const { rows } = await db.query<SessionRow>(
      "UPDATE chat_sessions SET updated_at = now(), title = COALESCE($3, title) WHERE user_id = $1 AND id = $2 RETURNING id, title, created_at, updated_at",
      [userId, id, title ?? null],
    );
    return toSession(rows[0]);
  },
  async remove(db: Db, userId: string, id: string): Promise<boolean> {
    const { rowCount } = await db.query("DELETE FROM chat_sessions WHERE user_id = $1 AND id = $2", [userId, id]);
    return (rowCount ?? 0) > 0;
  },
};

export const messageRepository = {
  /** Deletes a message and every later one in the session (used by "edit and resend" and "regenerate"). Retrievals cascade. */
  async truncateFrom(db: Db, userId: string, sessionId: string, messageId: string): Promise<number> {
    const { rowCount } = await db.query(
      "DELETE FROM chat_messages WHERE user_id = $1 AND session_id = $2 AND created_at >= (SELECT created_at FROM chat_messages WHERE id = $3 AND session_id = $2 AND user_id = $1)",
      [userId, sessionId, messageId],
    );
    return rowCount ?? 0;
  },

  async insert(db: Db, userId: string, sessionId: string, role: "user" | "assistant", content: string, extra: { grounded?: boolean; searchQuery?: string } = {}): Promise<Message> {
    const { rows } = await db.query<MessageRow>(
      `INSERT INTO chat_messages (session_id, user_id, role, content, grounded, search_query, created_at) VALUES ($1, $2, $3, $4, $5, $6, clock_timestamp())
       RETURNING id, session_id, role, content, grounded, created_at`,
      [sessionId, userId, role, content, extra.grounded ?? null, extra.searchQuery ?? null],
    );
    return toMessage(rows[0]);
  },

  /** Oldest first, with each assistant message's cited passages attached (from the retrievals table). */
  async list(db: Db, userId: string, sessionId: string, limit = 500): Promise<Message[]> {
    const { rows } = await db.query<MessageRow>(
      `SELECT id, session_id, role, content, grounded, created_at FROM chat_messages
       WHERE user_id = $1 AND session_id = $2 ORDER BY created_at, id LIMIT $3`,
      [userId, sessionId, limit],
    );
    const messages = rows.map(toMessage);
    const assistantIds = messages.filter((m) => m.role === "assistant").map((m) => m.id);
    if (!assistantIds.length) return messages;
    const cites = await db.query(
      `SELECT r.message_id, c.id AS chunk_id, c.document_id, c.page, c.type, c.text, c.edited, d.name, d.version
       FROM message_retrievals r JOIN chunks c ON c.id = r.chunk_id JOIN documents d ON d.id = c.document_id
       WHERE r.user_id = $1 AND r.cited AND r.message_id = ANY($2) ORDER BY r.message_id, r.rank`,
      [userId, assistantIds],
    );
    const byMessage = new Map<string, Citation[]>();
    for (const c of cites.rows) {
      const list = byMessage.get(c.message_id) ?? [];
      list.push({
        chunkId: c.chunk_id, documentId: c.document_id, documentName: c.name, version: c.version, page: c.page,
        snippet: snippetOf(c.type, c.text), ...(c.edited ? { edited: true } : {}),
      });
      byMessage.set(c.message_id, list);
    }
    return messages.map((m) => (m.role === "assistant" ? { ...m, citations: byMessage.get(m.id) ?? [] } : m));
  },

  async recent(db: Db, userId: string, sessionId: string, n: number): Promise<{ role: "user" | "assistant"; content: string }[]> {
    const { rows } = await db.query(
      "SELECT role, content FROM chat_messages WHERE user_id = $1 AND session_id = $2 ORDER BY created_at DESC, id DESC LIMIT $3",
      [userId, sessionId, n],
    );
    return rows.reverse();
  },

  /** The standalone queries of earlier turns, most recent first. Resolving "it" against these is far more reliable than against raw chat text. */
  async recentQueries(db: Db, userId: string, sessionId: string, n: number): Promise<string[]> {
    const { rows } = await db.query<{ search_query: string }>(
      "SELECT search_query FROM chat_messages WHERE user_id = $1 AND session_id = $2 AND role = 'assistant' AND search_query IS NOT NULL ORDER BY created_at DESC, id DESC LIMIT $3",
      [userId, sessionId, n],
    );
    return rows.map((r) => r.search_query);
  },

  async saveRetrievals(db: Db, userId: string, messageId: string, hits: Hit[], citedIdx: Set<number>): Promise<void> {
    for (let i = 0; i < hits.length; i++) {
      const h = hits[i];
      await db.query(
        // SELECT from chunks so a chunk deleted mid-request (document replaced or removed) is skipped instead of failing the turn
        `INSERT INTO message_retrievals (message_id, user_id, chunk_id, rank, score, similarity, cited)
         SELECT $1, $2, c.id, $4, $5, $6, $7 FROM chunks c WHERE c.id = $3 AND c.user_id = $2`,
        [messageId, userId, h.chunkId, i + 1, h.score, h.similarity, citedIdx.has(i + 1)],
      );
    }
  },

  /**
   * Removes every answer that cited a document (and the question that prompted it), so nothing derived from
   * a deleted or replaced document lingers in chat history.
   */
  async deleteTurnsCiting(db: Db, userId: string, documentId: string): Promise<void> {
    const { rows } = await db.query<{ id: string; session_id: string; created_at: Date }>(
      `SELECT DISTINCT m.id, m.session_id, m.created_at FROM chat_messages m
       JOIN message_retrievals r ON r.message_id = m.id AND r.cited
       JOIN chunks c ON c.id = r.chunk_id
       WHERE m.user_id = $1 AND c.document_id = $2`,
      [userId, documentId],
    );
    for (const a of rows) {
      await db.query(
        `DELETE FROM chat_messages WHERE user_id = $1 AND id = (
           SELECT id FROM chat_messages WHERE user_id = $1 AND session_id = $2 AND role = 'user' AND created_at <= $3
           ORDER BY created_at DESC LIMIT 1)`,
        [userId, a.session_id, a.created_at],
      );
      await db.query("DELETE FROM chat_messages WHERE user_id = $1 AND id = $2", [userId, a.id]);
    }
  },
};
