import dotenv from "dotenv";
import { z } from "zod";

// Repo-root .env for local dev; in Docker the variables are injected directly.
dotenv.config({ path: ["../.env", ".env"], quiet: true });

const schema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().default("postgres://virallens:change-me@localhost:5432/virallens"),
  CORS_ORIGIN: z.string().optional(),

  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
  ACCESS_TOKEN_MINUTES: z.coerce.number().default(15),
  REFRESH_TOKEN_DAYS: z.coerce.number().default(7),

  // Answer-generating LLM (any OpenAI-compatible chat API).
  LLM_BASE_URL: z.string().default("https://integrate.api.nvidia.com/v1"),
  LLM_API_KEY: z.string().default(""),
  LLM_MODEL: z.string().default("qwen3-4b-instruct"),
  // Optional local fallback (Qwen3-4B on llama.cpp), used when the primary model errors or is rate-limited.
  LLM_FALLBACK_BASE_URL: z.string().default(""),
  LLM_FALLBACK_MODEL: z.string().default("qwen3-4b-instruct"),

  // Embedding server (OpenAI-compatible /v1/embeddings: vLLM, llama.cpp, TEI...).
  EMBEDDINGS_URL: z.string().default("http://localhost:8082/v1"),
  EMBEDDINGS_MODEL: z.string().default("Qwen3-Embedding-0.6B"),
  EMBEDDINGS_QUERY_PREFIX: z
    .string()
    .default("Instruct: Given a question, retrieve passages from documents that answer it\nQuery: "),

  // Optional PaddleOCR-VL server (llama.cpp or vLLM) used for pages with no text layer.
  PADDLE_VLM_URL: z.string().optional(),
  PADDLE_VLM_MODEL: z.string().default("PaddleOCR-VL"),

  MAX_UPLOAD_MB: z.coerce.number().default(25),
  /** below this cosine similarity (and no keyword hit) we refuse instead of guessing */
  MIN_SIMILARITY: z.coerce.number().default(0.3),
  TOP_K: z.coerce.number().default(8),
});

export const env = schema.parse(process.env);
export const EMBEDDING_DIM = 1024;
