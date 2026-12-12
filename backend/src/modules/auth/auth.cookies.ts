import type { CookieOptions, Request, Response } from "express";
import { env } from "../../config/env.js";

export const ACCESS_COOKIE = "vl_access";
export const REFRESH_COOKIE = "vl_refresh";

const base: CookieOptions = { httpOnly: true, sameSite: "lax", secure: env.NODE_ENV === "production" };
// The browser sees the gateway path (/api/...), so cookie paths are scoped to that.
const REFRESH_PATH = "/api/auth";

export function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.cookie;
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return undefined;
}

export function setSessionCookies(res: Response, accessToken: string, refreshToken: string): void {
  res.cookie(ACCESS_COOKIE, accessToken, { ...base, path: "/", maxAge: env.ACCESS_TOKEN_MINUTES * 60_000 });
  res.cookie(REFRESH_COOKIE, refreshToken, { ...base, path: REFRESH_PATH, maxAge: env.REFRESH_TOKEN_DAYS * 86_400_000 });
}

export function clearSessionCookies(res: Response): void {
  res.clearCookie(ACCESS_COOKIE, { ...base, path: "/" });
  res.clearCookie(REFRESH_COOKIE, { ...base, path: REFRESH_PATH });
}
