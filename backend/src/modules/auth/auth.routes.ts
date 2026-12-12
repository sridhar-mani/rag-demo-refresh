import { Router } from "express";
import { rateLimit } from "../../middleware/rate-limit.js";
import { requireAuth } from "../../middleware/require-auth.js";
import { REFRESH_COOKIE, clearSessionCookies, readCookie, setSessionCookies } from "./auth.cookies.js";
import { authService, type Session } from "./auth.service.js";
import { credentialsSchema } from "./user.domain.js";

export const authRoutes = Router();
const limiter = rateLimit(20, 60_000);

function respond(res: import("express").Response, s: Session, status = 200) {
  setSessionCookies(res, s.accessToken, s.refreshToken);
  res.status(status).json(s.user);
}

authRoutes.post("/auth/signup", limiter, async (req, res) => {
  respond(res, await authService.signup(credentialsSchema.parse(req.body)), 201);
});

authRoutes.post("/auth/login", limiter, async (req, res) => {
  respond(res, await authService.login(credentialsSchema.parse(req.body)));
});

authRoutes.post("/auth/refresh", async (req, res) => {
  try {
    respond(res, await authService.refresh(readCookie(req, REFRESH_COOKIE)));
  } catch (err) {
    clearSessionCookies(res);
    throw err;
  }
});

authRoutes.post("/auth/logout", async (req, res) => {
  await authService.logout(readCookie(req, REFRESH_COOKIE));
  clearSessionCookies(res);
  res.status(204).end();
});

authRoutes.get("/auth/me", requireAuth, async (req, res) => {
  res.json(await authService.me(req.userId));
});
