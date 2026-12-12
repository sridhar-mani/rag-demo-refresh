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
};

/** What the parser produces: typed blocks in reading order, before chunking. */
export type Block = {
  page: number;
  type: ChunkType;
  text: string;
  headingPath: string[];
  lowConfidence?: boolean;
};

/** What gets stored and embedded. */
export type NewChunk = Omit<Chunk, "id" | "documentId" | "edited" | "originalText"> & { position: number; embedText: string };
