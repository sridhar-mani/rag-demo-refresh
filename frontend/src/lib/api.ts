import { API_BASE } from "./constants";
import { ApiError } from "./errors";

export { ApiError };

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

// Endpoints where a 401 is a real answer (wrong password, no session), not an expired token.
const NO_REFRESH = new Set(["/auth/login", "/auth/signup", "/auth/refresh", "/auth/logout"]);

let refreshing: Promise<boolean> | null = null;

/** Asks the backend for a new access token using the refresh cookie. Shared so parallel 401s refresh once. */
function refreshSession(): Promise<boolean> {
  refreshing ??= fetch(`${API_BASE}/auth/refresh`, { method: "POST", credentials: "include" })
    .then((r) => r.ok)
    .catch(() => false)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

async function request<T>(method: HttpMethod, path: string, body?: unknown, retried = false): Promise<T> {
  const headers = new Headers();
  let payload: BodyInit | undefined;
  if (body instanceof FormData) {
    payload = body; // browser sets the multipart boundary itself
  } else if (body !== undefined) {
    headers.set("Content-Type", "application/json");
    payload = JSON.stringify(body);
  }

  const res = await fetch(`${API_BASE}${path}`, { method, headers, body: payload, credentials: "include" });
  // Access token expired: refresh once and replay the request (never for login/signup/refresh themselves).
  if (res.status === 401 && !retried && !NO_REFRESH.has(path) && (await refreshSession())) {
    return request<T>(method, path, body, true);
  }
  if (!res.ok) {
    let message = res.statusText;
    try {
      message = (await res.json()).error ?? message;
    } catch {}
    throw new ApiError(res.status, message);
  }
  return res.status === 204 ? (undefined as T) : res.json();
}

/** Generic HTTP helpers. Services build on these; components never call them directly. */
export const api = {
  request,
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, body),
  put: <T>(path: string, body?: unknown) => request<T>("PUT", path, body),
  delete: <T = void>(path: string) => request<T>("DELETE", path),
  upload: <T>(path: string, form: FormData) => request<T>("POST", path, form),
};
