export type DocStatus = "processing" | "ready" | "failed";
export type ChunkType = "heading" | "paragraph" | "list" | "table" | "caption" | "figure" | "footnote";

export type Doc = {
  id: string;
  name: string;
  version: number;
  status: DocStatus;
  pages: number | null;
  createdAt: string;
  error?: string;
  /** chunks flagged low-confidence that nobody has confirmed or corrected yet */
  needsReview: number;
};

export type Chunk = {
  id: string;
  documentId: string;
  page: number;
  type: ChunkType;
  headingPath: string[];
  text: string;
  originalText: string;
  edited: boolean;
  lowConfidence: boolean;
  /** heuristic extraction confidence, 0..1 (OCR output and irregular tables score lower) */
  confidence: number;
  reviewed: boolean;
};

/** What the parser produces: typed blocks in reading order, before chunking. */
export type Block = {
  page: number;
  type: ChunkType;
  text: string;
  headingPath: string[];
  lowConfidence?: boolean;
  /** 0..1 when the extractor can measure it (OCR: from token probabilities) */
  confidence?: number;
};

/** What gets stored and embedded. */
export type NewChunk = Omit<Chunk, "id" | "documentId" | "edited" | "originalText" | "reviewed"> & { position: number; embedText: string };
