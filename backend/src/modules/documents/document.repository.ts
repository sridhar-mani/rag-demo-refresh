import pgvector from "pgvector";
import type { Db } from "../../db/tenant.js";
import type { Chunk, ChunkType, Doc, NewChunk } from "./document.domain.js";

type DocRow = { id: string; name: string; version: number; status: Doc["status"]; pages: number | null; created_at: Date; error: string | null; needs_review?: string | number };
const toDoc = (r: DocRow): Doc => ({
  id: r.id,
  name: r.name,
  version: r.version,
  status: r.status,
  pages: r.pages,
  createdAt: r.created_at.toISOString(),
  needsReview: Number(r.needs_review ?? 0),
  ...(r.error ? { error: r.error } : {}),
});
const DOC_COLS = "id, name, version, status, pages, created_at, error";
const DOC_COLS_D = "d.id, d.name, d.version, d.status, d.pages, d.created_at, d.error, (SELECT count(*) FROM chunks c WHERE c.document_id = d.id AND c.low_confidence AND NOT c.edited AND NOT c.reviewed) AS needs_review";

type ChunkRow = {
  id: string; document_id: string; page: number; type: ChunkType; heading_path: string[];
  text: string; original_text: string; edited: boolean; low_confidence: boolean; confidence: number; reviewed: boolean;
};
const toChunk = (r: ChunkRow): Chunk => ({
  id: r.id, documentId: r.document_id, page: r.page, type: r.type, headingPath: r.heading_path,
  text: r.text, originalText: r.original_text, edited: r.edited, lowConfidence: r.low_confidence, confidence: r.confidence, reviewed: r.reviewed,
});
const CHUNK_COLS = "id, document_id, page, type, heading_path, text, original_text, edited, low_confidence, confidence, reviewed";

// Every query also filters by user_id explicitly; Row-Level Security is the second, database-enforced layer.
export const documentRepository = {
  async insert(db: Db, userId: string, name: string, version: number): Promise<Doc> {
    const { rows } = await db.query<DocRow>(
      `INSERT INTO documents (user_id, name, version) VALUES ($1, $2, $3) RETURNING ${DOC_COLS}`,
      [userId, name, version],
    );
    return toDoc(rows[0]);
  },
  async list(db: Db, userId: string): Promise<Doc[]> {
    const { rows } = await db.query<DocRow>(`SELECT ${DOC_COLS_D} FROM documents d WHERE d.user_id = $1 ORDER BY d.created_at DESC`, [userId]);
    return rows.map(toDoc);
  },
  async get(db: Db, userId: string, id: string): Promise<Doc | null> {
    const { rows } = await db.query<DocRow>(`SELECT ${DOC_COLS} FROM documents WHERE user_id = $1 AND id = $2`, [userId, id]);
    return rows[0] ? toDoc(rows[0]) : null;
  },
  /** Newest non-failed document with this exact name, used to detect "a newer version of the same file". */
  async findCurrentByName(db: Db, userId: string, name: string): Promise<Doc | null> {
    const { rows } = await db.query<DocRow>(
      `SELECT ${DOC_COLS} FROM documents WHERE user_id = $1 AND name = $2 AND status <> 'failed' ORDER BY version DESC LIMIT 1`,
      [userId, name],
    );
    return rows[0] ? toDoc(rows[0]) : null;
  },
  async markReady(db: Db, userId: string, id: string, pages: number, warning: string | null) {
    await db.query("UPDATE documents SET status = 'ready', pages = $3, error = $4 WHERE user_id = $1 AND id = $2", [userId, id, pages, warning]);
  },
  async markFailed(db: Db, userId: string, id: string, error: string) {
    await db.query("UPDATE documents SET status = 'failed', error = $3 WHERE user_id = $1 AND id = $2", [userId, id, error.slice(0, 300)]);
  },
  /** Hard delete: chunks and embeddings go with it via ON DELETE CASCADE. */
  async remove(db: Db, userId: string, id: string): Promise<boolean> {
    const { rowCount } = await db.query("DELETE FROM documents WHERE user_id = $1 AND id = $2", [userId, id]);
    return (rowCount ?? 0) > 0;
  },
};

export const chunkRepository = {
  async insertMany(db: Db, userId: string, documentId: string, chunks: NewChunk[], vectors: number[][]) {
    for (let i = 0; i < chunks.length; i++) {
      const c = chunks[i];
      await db.query(
        `INSERT INTO chunks (document_id, user_id, page, position, type, heading_path, text, original_text, low_confidence, confidence, embedding)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $7, $8, $9, $10)`,
        [documentId, userId, c.page, c.position, c.type, c.headingPath, c.text, c.lowConfidence, Math.round(c.confidence * 1000) / 1000, pgvector.toSql(vectors[i])],
      );
    }
  },
  async listByDocument(db: Db, userId: string, documentId: string): Promise<Chunk[]> {
    const { rows } = await db.query<ChunkRow>(
      `SELECT ${CHUNK_COLS} FROM chunks WHERE user_id = $1 AND document_id = $2 ORDER BY position`,
      [userId, documentId],
    );
    return rows.map(toChunk);
  },
  async get(db: Db, userId: string, id: string): Promise<(Chunk & { documentName: string }) | null> {
    const { rows } = await db.query<ChunkRow & { document_name: string }>(
      `SELECT c.id, c.document_id, c.page, c.type, c.heading_path, c.text, c.original_text, c.edited, c.low_confidence, c.confidence, c.reviewed, d.name AS document_name
       FROM chunks c JOIN documents d ON d.id = c.document_id WHERE c.user_id = $1 AND c.id = $2`,
      [userId, id],
    );
    return rows[0] ? { ...toChunk(rows[0]), documentName: rows[0].document_name } : null;
  },
  async confirm(db: Db, userId: string, id: string): Promise<Chunk | null> {
    const { rows } = await db.query<ChunkRow>(`UPDATE chunks SET reviewed = true WHERE user_id = $1 AND id = $2 RETURNING ${CHUNK_COLS}`, [userId, id]);
    return rows[0] ? toChunk(rows[0]) : null;
  },
  async setText(db: Db, userId: string, id: string, text: string, edited: boolean, vector: number[]): Promise<Chunk | null> {
    const { rows } = await db.query<ChunkRow>(
      `UPDATE chunks SET text = $3, edited = $4, reviewed = true, embedding = $5 WHERE user_id = $1 AND id = $2 RETURNING ${CHUNK_COLS}`,
      [userId, id, text, edited, pgvector.toSql(vector)],
    );
    return rows[0] ? toChunk(rows[0]) : null;
  },
};
