import "dotenv/config";
import express from "express";
import { createProxyMiddleware } from "http-proxy-middleware";

const app = express();
const port = Number(process.env.PORT ?? 8080);
const backend = process.env.BACKEND_URL ?? "http://localhost:4000";
const frontend = process.env.FRONTEND_URL ?? "http://localhost:3000";

app.disable("x-powered-by");
app.get("/gateway/health", (_req, res) => res.json({ status: "ok" }));

// /api/* -> backend (prefix stripped), everything else -> frontend
app.use("/api", createProxyMiddleware({ target: backend, changeOrigin: true, pathRewrite: { "^/api": "" } }));
app.use("/", createProxyMiddleware({ target: frontend, changeOrigin: true, ws: true }));

app.listen(port, () => console.log(`gateway listening on :${port}`));
