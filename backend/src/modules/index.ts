import type { Express } from "express";
import { authRoutes } from "./auth/auth.routes.js";
import { chatRoutes } from "./chat/chat.routes.js";
import { documentRoutes } from "./documents/document.routes.js";
import { healthRoutes } from "./health/health.routes.js";

/** One line per module. Each module owns its routes -> service -> repository -> domain types. */
export function registerRoutes(app: Express): void {
  app.use(healthRoutes);
  app.use(authRoutes);
  app.use(documentRoutes);
  app.use(chatRoutes);
}
