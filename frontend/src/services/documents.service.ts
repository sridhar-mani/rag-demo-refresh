import { api } from "@/lib/api";
import { API_PATHS } from "@/lib/paths";
import type { Doc } from "@/lib/types";

export const documentsService = {
  list: () => api.get<Doc[]>(API_PATHS.documents.root),

  /** Pass replacesId to upload a new version; the old version stops being searchable. */
  upload: (file: File, replacesId?: string) => {
    const form = new FormData();
    form.append("file", file);
    if (replacesId) form.append("replaces", replacesId);
    return api.upload<Doc>(API_PATHS.documents.root, form);
  },

  remove: (id: string) => api.delete(API_PATHS.documents.byId(id)),
};
