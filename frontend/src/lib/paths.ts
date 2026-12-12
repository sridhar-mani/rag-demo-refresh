/** Backend endpoints (relative to API_BASE), grouped by service. */
export const API_PATHS = {
  auth: {
    me: "/auth/me",
    signup: "/auth/signup",
    login: "/auth/login",
    logout: "/auth/logout",
  },
  documents: {
    root: "/documents",
    byId: (id: string) => `/documents/${encodeURIComponent(id)}`,
    chunks: (id: string) => `/documents/${encodeURIComponent(id)}/chunks`,
  },
  chunks: {
    byId: (id: string) => `/chunks/${encodeURIComponent(id)}`,
    revert: (id: string) => `/chunks/${encodeURIComponent(id)}/revert`,
    confirm: (id: string) => `/chunks/${encodeURIComponent(id)}/confirm`,
  },
  sessions: {
    root: "/sessions",
    byId: (id: string) => `/sessions/${encodeURIComponent(id)}`,
    messages: (id: string) => `/sessions/${encodeURIComponent(id)}/messages`,
    messageFrom: (id: string, messageId: string) => `/sessions/${encodeURIComponent(id)}/messages/${encodeURIComponent(messageId)}`,
  },
} as const;

/** Frontend page routes. */
export const ROUTES = {
  home: "/",
  login: "/login",
  signup: "/signup",
  chat: "/chat",
  session: (id: string) => `/chat/${encodeURIComponent(id)}`,
} as const;
