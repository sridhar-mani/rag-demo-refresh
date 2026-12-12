import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/require-auth.js";
import { rateLimit } from "../../middleware/rate-limit.js";
import { chatService } from "./chat.service.js";

export const chatRoutes = Router();

const bodySchema = z.object({
  question: z.string().trim().min(2, "Ask a question").max(2000, "Question is too long"),
  documentIds: z.array(z.string().uuid()).max(100).optional(),
});

chatRoutes.post("/chat", requireAuth, rateLimit(30, 60_000), async (req, res) => {
  const { question, documentIds } = bodySchema.parse(req.body);
  res.json(await chatService.ask(req.userId, question, documentIds));
});
