import pgvector from "pgvector";
import type { Db } from "../../db/tenant.js";

export type Hit = {
  chunkId: string; documentId: string; documentName: string; version: number; page: number;
  type: string; headingPath: string[]; text: string; edited: boolean;
  score: number; similarity: number; lexRank: number;
};

const CANDIDATES = 30;

/**
 * Hybrid retrieval in one query: dense (pgvector cosine) + lexical (Postgres full-text),
 * merged with Reciprocal Rank Fusion. Only the user's own, fully processed documents are searched.
 */
export async function hybridSearch(db: Db, userId: string, vector: number[], question: string, documentIds: string[] | null, limit: number): Promise<Hit[]> {
  const { rows } = await db.query(
    `WITH q AS (
       SELECT $1::vector AS v,
              nullif(replace(plainto_tsquery('english', $2)::text, ' & ', ' | '), '')::tsquery AS tq
     ),
     scope AS (
       SELECT c.id, c.embedding, c.tsv
       FROM chunks c JOIN documents d ON d.id = c.document_id
       WHERE c.user_id = $3 AND d.user_id = $3 AND d.status = 'ready'
         AND ($4::uuid[] IS NULL OR c.document_id = ANY($4))
     ),
     sem AS (
       SELECT s.id, row_number() OVER (ORDER BY s.embedding <=> q.v) AS r
       FROM scope s, q ORDER BY s.embedding <=> q.v LIMIT ${CANDIDATES}
     ),
     lex AS (
       SELECT s.id, row_number() OVER (ORDER BY ts_rank_cd(s.tsv, q.tq) DESC) AS r, ts_rank_cd(s.tsv, q.tq) AS rank
       FROM scope s, q WHERE q.tq IS NOT NULL AND s.tsv @@ q.tq ORDER BY ts_rank_cd(s.tsv, q.tq) DESC LIMIT ${CANDIDATES}
     )
     SELECT c.id, c.document_id, d.name, d.version, c.page, c.type, c.heading_path, c.text, c.edited,
            COALESCE(1.0 / (60 + sem.r), 0) + COALESCE(1.0 / (60 + lex.r), 0) AS score,
            1 - (c.embedding <=> q.v) AS similarity,
            COALESCE(lex.rank, 0) AS lex_rank
     FROM chunks c JOIN documents d ON d.id = c.document_id CROSS JOIN q
     LEFT JOIN sem ON sem.id = c.id LEFT JOIN lex ON lex.id = c.id
     WHERE c.user_id = $3 AND (sem.id IS NOT NULL OR lex.id IS NOT NULL)
     ORDER BY score DESC LIMIT $5`,
    [pgvector.toSql(vector), question, userId, documentIds, limit],
  );
  return rows.map((r) => ({
    chunkId: r.id, documentId: r.document_id, documentName: r.name, version: r.version, page: r.page, type: r.type,
    headingPath: r.heading_path, text: r.text, edited: r.edited,
    score: Number(r.score), similarity: Number(r.similarity), lexRank: Number(r.lex_rank),
  }));
}
