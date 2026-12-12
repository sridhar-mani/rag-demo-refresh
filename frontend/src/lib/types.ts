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
  /** low-confidence chunks nobody has confirmed or corrected yet */
  needsReview?: number;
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
  /** heuristic extraction confidence 0..1 (not a model score) */
  confidence?: number;
  /** a human confirmed or corrected this chunk */
  reviewed?: boolean;
};

export type Session = {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
};

export type Message = {
  id: string;
  sessionId: string;
  role: "user" | "assistant";
  content: string;
  /** assistant only: false = the documents don't support an answer (shown as a calm 'not found' card) */
  grounded?: boolean;
  citations?: Citation[];
  createdAt: string;
};

export type SendMessageResult = {
  userMessage: Message;
  assistantMessage: Message;
  session: Session;
};
