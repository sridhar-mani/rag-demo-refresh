import { Router } from "express";
import multer from "multer";
import { z } from "zod";
import { requireAuth } from "../../middleware/require-auth.js";
import { HttpError } from "../../shared/http-error.js";
import { MAX_UPLOAD_BYTES, documentService } from "./document.service.js";

export const documentRoutes = Router();
documentRoutes.use(requireAuth);

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 } });
const idSchema = z.string().uuid("Invalid id");
const textSchema = z.object({ text: z.string().trim().min(1, "Text cannot be empty").max(20_000) });

documentRoutes.get("/documents", async (req, res) => {
  res.json(await documentService.list(req.userId));
});

documentRoutes.post("/documents", upload.single("file"), async (req, res) => {
  if (!req.file) throw HttpError.badRequest("Attach a PDF in the 'file' field");
  const replaces = typeof req.body?.replaces === "string" && req.body.replaces ? idSchema.parse(req.body.replaces) : undefined;
  res.status(202).json(await documentService.upload(req.userId, req.file, replaces));
});

documentRoutes.delete("/documents/:id", async (req, res) => {
  await documentService.remove(req.userId, idSchema.parse(req.params.id));
  res.status(204).end();
});

documentRoutes.get("/documents/:id/chunks", async (req, res) => {
  res.json(await documentService.chunks(req.userId, idSchema.parse(req.params.id)));
});

documentRoutes.put("/chunks/:id", async (req, res) => {
  res.json(await documentService.editChunk(req.userId, idSchema.parse(req.params.id), textSchema.parse(req.body).text));
});

documentRoutes.post("/chunks/:id/confirm", async (req, res) => {
  res.json(await documentService.confirmChunk(req.userId, idSchema.parse(req.params.id)));
});

documentRoutes.post("/chunks/:id/revert", async (req, res) => {
  res.json(await documentService.editChunk(req.userId, idSchema.parse(req.params.id), "", true));
});
