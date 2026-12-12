import { api } from "@/lib/api";
import { API_PATHS } from "@/lib/paths";
import type { ChatAnswer } from "@/lib/types";

export const chatService = {
  ask: (question: string, documentIds?: string[]) =>
    api.post<ChatAnswer>(API_PATHS.chat.root, { question, documentIds }),
};
