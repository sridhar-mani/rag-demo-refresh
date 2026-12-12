export type User = { id: string; email: string };

export type DocStatus = "processing" | "ready" | "failed";

export type Doc = {
  id: string;
  name: string;
  version: number;
  status: DocStatus;
  pages: number | null;
  createdAt: string;
  error?: string;
};

export type Citation = {
  chunkId: string;
  documentId: string;
  documentName: string;
  version: number;
  page: number;
  snippet: string;
  /** the cited text was corrected by the user after extraction */
  edited?: boolean;
};

export type ChatAnswer = {
  /** false = the documents don't support an answer; UI shows a refusal state */
  grounded: boolean;
  answer: string;
  citations: Citation[];
};

export type ChunkType = "heading" | "paragraph" | "list" | "table" | "caption" | "figure" | "footnote";

/** One extracted, searchable piece of a document. `originalText` is never overwritten by edits. */
export type Chunk = {
  id: string;
  documentId: string;
  page: number;
  type: ChunkType;
  headingPath: string[];
  text: string;
  originalText: string;
  edited: boolean;
  /** parser was unsure (e.g. fallback text-layer extraction of a table) */
  lowConfidence?: boolean;
};
