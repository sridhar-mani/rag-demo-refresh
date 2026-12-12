import { Router } from "express";
import { z } from "zod";
import { rateLimit } from "../../middleware/rate-limit.js";
import { requireAuth } from "../../middleware/require-auth.js";
import { chatService } from "./chat.service.js";

export const chatRoutes = Router();
chatRoutes.use(requireAuth);

const idSchema = z.string().uuid("Invalid id");
const titleSchema = z.object({ title: z.string().trim().min(1, "Title cannot be empty").max(100) });
const createSchema = z.object({ title: z.string().trim().max(100).optional() });
const askSchema = z.object({
  question: z.string().trim().min(2, "Ask a question").max(2000, "Question is too long"),
  documentIds: z.array(z.string().uuid()).max(100).optional(),
});

chatRoutes.get("/sessions", async (req, res) => {
  res.json(await chatService.listSessions(req.userId));
});

chatRoutes.post("/sessions", async (req, res) => {
  res.status(201).json(await chatService.createSession(req.userId, createSchema.parse(req.body ?? {}).title));
});

chatRoutes.patch("/sessions/:id", async (req, res) => {
  res.json(await chatService.renameSession(req.userId, idSchema.parse(req.params.id), titleSchema.parse(req.body).title));
});

chatRoutes.delete("/sessions", async (req, res) => {
  await chatService.deleteAllSessions(req.userId);
  res.status(204).end();
});

// Removes this message and everything after it (edit-and-resend, regenerate).
chatRoutes.delete("/sessions/:id/messages/:messageId", async (req, res) => {
  await chatService.truncateFrom(req.userId, idSchema.parse(req.params.id), idSchema.parse(req.params.messageId));
  res.status(204).end();
});

chatRoutes.delete("/sessions/:id", async (req, res) => {
  await chatService.deleteSession(req.userId, idSchema.parse(req.params.id));
  res.status(204).end();
});

chatRoutes.get("/sessions/:id/messages", async (req, res) => {
  res.json(await chatService.messages(req.userId, idSchema.parse(req.params.id)));
});

chatRoutes.post("/sessions/:id/messages", rateLimit(30, 60_000), async (req, res) => {
  const { question, documentIds } = askSchema.parse(req.body);
  res.json(await chatService.ask(req.userId, idSchema.parse(req.params.id), question, documentIds));
});
