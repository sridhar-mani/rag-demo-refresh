import { Router } from "express";
import { getHealth } from "./health.service.js";

export const healthRoutes = Router();

healthRoutes.get("/health", async (_req, res) => {
  const report = await getHealth();
  res.status(report.status === "ok" ? 200 : 503).json(report);
});
