import express from "express";
import cors from "cors";
import helmet from "helmet";
import { env } from "./config/env.js";
import { errorHandler, notFound } from "./middleware/error-handler.js";
import { registerRoutes } from "./modules/index.js";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGIN ?? true, credentials: true }));
  app.use(express.json({ limit: "1mb" }));
  registerRoutes(app);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
