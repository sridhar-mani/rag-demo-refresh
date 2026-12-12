import { api } from "@/lib/api";
import { API_PATHS } from "@/lib/paths";
import type { Chunk } from "@/lib/types";

export const chunksService = {
  list: (documentId: string) => api.get<Chunk[]>(API_PATHS.documents.chunks(documentId)),
  /** Saves a correction; the backend keeps the original text and re-embeds the chunk. */
  update: (id: string, text: string) => api.put<Chunk>(API_PATHS.chunks.byId(id), { text }),
  /** A human says this extraction is correct as it stands. */
  confirm: (id: string) => api.post<Chunk>(API_PATHS.chunks.confirm(id)),
  revert: (id: string) => api.post<Chunk>(API_PATHS.chunks.revert(id)),
};
