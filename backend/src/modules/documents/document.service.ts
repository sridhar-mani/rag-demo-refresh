import { withUser, type Db } from "../../db/tenant.js";
import { env } from "../../config/env.js";
import { embedPassages } from "../../shared/embeddings.js";
import { HttpError } from "../../shared/http-error.js";
import type { Block, Chunk, Doc } from "./document.domain.js";
import { messageRepository } from "../chat/chat.repository.js";
import { chunkRepository, documentRepository } from "./document.repository.js";
import { chunkBlocks } from "./ingest/chunker.js";
import { ocrEnabled, ocrPage } from "./ingest/ocr.js";
import { parsePdf } from "./ingest/parse-pdf.js";

const MAX_NAME = 200;

// Ingestion runs one document at a time so a burst of uploads cannot overload the parser or embedder.
let queue: Promise<void> = Promise.resolve();

function cleanName(raw: string): string {
  // multer reports the name as latin1; recover the UTF-8 original and drop path parts
  const utf8 = Buffer.from(raw, "latin1").toString("utf8");
  return (utf8.split(/[\\/]/).pop() ?? "document.pdf").slice(0, MAX_NAME);
}

/** Deletes a document and, with it, every chat answer that cited it, so nothing derived from it lingers. */
async function removeDocument(db: Db, userId: string, id: string): Promise<boolean> {
  await messageRepository.deleteTurnsCiting(db, userId, id);
  return documentRepository.remove(db, userId, id);
}

async function ingest(userId: string, doc: Doc, data: Buffer, replacesId?: string): Promise<void> {
  try {
    const bytes = new Uint8Array(data);
    const parsed = await parsePdf(bytes);
    const blocks: Block[] = [...parsed.blocks];
    let warning: string | null = null;

    if (parsed.emptyPages.length) {
      if (ocrEnabled()) {
        for (const page of parsed.emptyPages) blocks.push(...(await ocrPage(bytes, page)));
        warning = `${parsed.emptyPages.length} page(s) had no text layer and were read with OCR. Please check them.`;
      } else {
        warning = `${parsed.emptyPages.length} page(s) have no text layer (scanned) and were skipped. Enable the PaddleOCR server to read them.`;
      }
    }
    blocks.sort((a, b) => a.page - b.page);

    const chunks = chunkBlocks(doc.name, blocks);
    if (!chunks.length) throw new Error("No readable text found in this PDF");
    const vectors = await embedPassages(chunks.map((c) => c.embedText));

    // One transaction: the new version becomes searchable and the old one disappears together.
    await withUser(userId, async (db) => {
      await chunkRepository.insertMany(db, userId, doc.id, chunks, vectors);
      await documentRepository.markReady(db, userId, doc.id, parsed.pages, warning);
      if (replacesId) await removeDocument(db, userId, replacesId);
    });
  } catch (err) {
    console.error("ingest failed", doc.id, err);
    const message = err instanceof Error && /No readable text|password|encrypted/i.test(err.message) ? err.message : "Could not read this file";
    await withUser(userId, (db) => documentRepository.markFailed(db, userId, doc.id, message)).catch(() => {});
  }
}

export const documentService = {
  list: (userId: string) => withUser(userId, (db) => documentRepository.list(db, userId)),

  async upload(userId: string, file: { originalname: string; buffer: Buffer }, replacesId?: string): Promise<Doc> {
    if (file.buffer.subarray(0, 5).toString("latin1") !== "%PDF-") throw HttpError.badRequest("That file is not a valid PDF");
    const name = cleanName(file.originalname);

    const doc = await withUser(userId, async (db) => {
      const previous = replacesId
        ? await documentRepository.get(db, userId, replacesId)
        : await documentRepository.findCurrentByName(db, userId, name);
      if (replacesId && !previous) throw HttpError.notFound("The document to replace was not found");
      const created = await documentRepository.insert(db, userId, name, (previous?.version ?? 0) + 1);
      return { created, replaces: previous?.id };
    });

    queue = queue.then(() => ingest(userId, doc.created, file.buffer, doc.replaces));
    return doc.created;
  },

  async remove(userId: string, id: string): Promise<void> {
    const ok = await withUser(userId, (db) => removeDocument(db, userId, id));
    if (!ok) throw HttpError.notFound("Document not found");
  },

  async chunks(userId: string, documentId: string): Promise<Chunk[]> {
    return withUser(userId, async (db) => {
      if (!(await documentRepository.get(db, userId, documentId))) throw HttpError.notFound("Document not found");
      return chunkRepository.listByDocument(db, userId, documentId);
    });
  },

  /** A human confirms a flagged extraction is correct as it stands. */
  async confirmChunk(userId: string, chunkId: string): Promise<Chunk> {
    const c = await withUser(userId, (db) => chunkRepository.confirm(db, userId, chunkId));
    if (!c) throw HttpError.notFound("Chunk not found");
    return c;
  },

  /** Saves a correction. The original extraction is kept in original_text and the chunk is re-embedded. */
  async editChunk(userId: string, chunkId: string, text: string, revert = false): Promise<Chunk> {
    const current = await withUser(userId, (db) => chunkRepository.get(db, userId, chunkId));
    if (!current) throw HttpError.notFound("Chunk not found");
    const next = revert ? current.originalText : text;
    const context = [current.documentName, ...current.headingPath].join(" › ");
    const [vector] = await embedPassages([`${context}\n${next}`]);
    const updated = await withUser(userId, (db) => chunkRepository.setText(db, userId, chunkId, next, !revert && next !== current.originalText, vector));
    if (!updated) throw HttpError.notFound("Chunk not found");
    return updated;
  },
};
export const MAX_UPLOAD_BYTES = env.MAX_UPLOAD_MB * 1024 * 1024;
