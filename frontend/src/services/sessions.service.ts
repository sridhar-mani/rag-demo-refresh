import { api } from "@/lib/api";
import { API_PATHS } from "@/lib/paths";
import type { Message, SendMessageResult, Session } from "@/lib/types";

export const sessionsService = {
  list: () => api.get<Session[]>(API_PATHS.sessions.root),
  create: (title?: string) => api.post<Session>(API_PATHS.sessions.root, title ? { title } : {}),
  rename: (id: string, title: string) => api.request<Session>("PATCH", API_PATHS.sessions.byId(id), { title }),
  remove: (id: string) => api.delete(API_PATHS.sessions.byId(id)),
  removeAll: () => api.delete(API_PATHS.sessions.root),
  /** Deletes this message and every later one (edit-and-resend, regenerate). */
  truncateFrom: (id: string, messageId: string) => api.delete(API_PATHS.sessions.messageFrom(id, messageId)),
  messages: (id: string) => api.get<Message[]>(API_PATHS.sessions.messages(id)),
  /** Stores the question, runs retrieval + answer, stores the answer. `documentIds` narrows the search scope. */
  send: (id: string, question: string, documentIds?: string[]) =>
    api.post<SendMessageResult>(API_PATHS.sessions.messages(id), { question, documentIds }),
};
