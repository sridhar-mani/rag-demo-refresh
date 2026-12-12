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
  documentId: string;
  documentName: string;
  version: number;
  page: number;
  snippet: string;
};

export type ChatAnswer = {
  /** false = the documents don't support an answer; UI shows a refusal state */
  grounded: boolean;
  answer: string;
  citations: Citation[];
};
