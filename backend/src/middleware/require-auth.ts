import type { RequestHandler } from "express";
import { ACCESS_COOKIE, readCookie } from "../modules/auth/auth.cookies.js";
import { verifyAccessToken } from "../modules/auth/token.js";
import { HttpError } from "../shared/http-error.js";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      /** Set by requireAuth from the verified token. Every data query must filter by this. */
      userId: string;
    }
  }
}

export const requireAuth: RequestHandler = async (req, _res, next) => {
  const token = readCookie(req, ACCESS_COOKIE);
  const userId = token ? await verifyAccessToken(token) : null;
  if (!userId) throw HttpError.unauthorized();
  req.userId = userId;
  next();
};
