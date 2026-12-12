import type { RequestHandler } from "express";
import { HttpError } from "../shared/http-error.js";

/** Tiny in-memory fixed-window limiter per IP. Resets on restart and is per-instance; fine for v1. */
export function rateLimit(max: number, windowMs: number): RequestHandler {
  const hits = new Map<string, { count: number; resetAt: number }>();
  return (req, _res, next) => {
    const now = Date.now();
    const key = req.ip ?? "unknown";
    const entry = hits.get(key);
    if (!entry || entry.resetAt < now) hits.set(key, { count: 1, resetAt: now + windowMs });
    else if (++entry.count > max) throw new HttpError(429, "Too many attempts, please wait a minute");
    if (hits.size > 10_000) for (const [k, v] of hits) if (v.resetAt < now) hits.delete(k);
    next();
  };
}
