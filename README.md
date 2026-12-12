# ViralLens: Chat With Your Documents

Sign up, upload your own PDFs, ask questions in plain language. Every answer cites the exact passage
it came from, and the app refuses instead of guessing when your documents don't contain the answer.

## Run it

Needs Docker. Optional: an NVIDIA GPU (much faster; the app works on CPU too).

    cp .env.example .env        # set JWT_SECRET (any 32+ random chars)
    docker compose --profile cpu up --build   # CPU only
    docker compose --profile gpu up --build   # with an NVIDIA GPU

Open http://localhost:8080 (set `GATEWAY_PORT` in `.env` if that port is taken). First start downloads the models (about 3 GB) into a Docker volume. No API key is needed: answers come from the bundled local model unless a hosted one is configured.

Local development (what was actually used while building):

    docker compose up -d db                      # Postgres + pgvector on :5432
    pnpm install && pnpm dev                     # frontend :3000, backend :4000, gateway :8080
    # models: llama.cpp servers, see "Model serving" below

## How it works

    Browser -> gateway (:8080) -> frontend (Next.js)  |  /api/* -> backend (Express)
                                                         |-> Postgres + pgvector (RLS)
                                                         |-> embedding server (OpenAI-compatible)
                                                         |-> answer LLM (OpenAI-compatible)
                                                         '-> optional PaddleOCR-VL server (scanned pages)

1. **Auth.** Email + password (scrypt). A short-lived access JWT (15 min) and a rotating refresh token
   (7 days, stored hashed, single use) travel in `httpOnly` cookies.
2. **Upload.** PDF only (magic-byte checked, 25 MB). Ingestion runs in the background; the UI polls status.
3. **Parse.** Text-layer extraction with layout heuristics: headings (by font size) build a section path,
   tables become markdown, captions, footnotes and lists are typed, repeated headers/footers and page numbers
   are dropped. Pages with no text layer go to PaddleOCR-VL when it is configured, otherwise they are skipped
   and the document shows a warning.
4. **Chunk.** About 1,100 characters of prose per chunk within a section and page. Tables stay whole (split by
   rows with the header repeated if huge). A table is embedded together with its caption and section heading.
5. **Embed + store.** Qwen3-Embedding-0.6B (1024-d, self-hosted) into pgvector with an HNSW index and a
   `tsvector` column for keyword search.
6. **Ask.** Hybrid retrieval (cosine + Postgres full-text) fused with Reciprocal Rank Fusion, scoped to the
   user's current documents. A relevance gate refuses before any model call if nothing is close enough.
   The LLM sees numbered excerpts and must return JSON with the excerpt numbers it used; citations that do not
   point at real excerpts are discarded, and an answer without a valid citation is turned into a refusal.
7. **Inspect and correct.** "Inspect / edit extracted data" shows exactly what was extracted. A user can fix a misread
   cell; the original extraction is kept, the chunk is re-embedded, and citations are marked "edited by you".
   Low-confidence extractions are queued for review (see "Extraction confidence and human review").
8. **Chat sessions.** Conversations, messages and the retrievals behind each answer are stored per user;
   follow-up questions are rewritten into standalone search queries.

### Requirements from the brief, and where they are handled

| What users said | What we did |
|---|---|
| Wrong answer is worse than no answer; show where it came from | Relevance gate, strict JSON answers, validated citations with document, version, page and quoted text, "View in document" opens the exact chunk |
| Documents are private | Per-user `user_id` on every row, enforced twice: explicit `WHERE` and Postgres Row-Level Security (see below). The LLM never touches the database |
| Newer version must replace the old | Uploading the same filename, or "Upload new version", creates v+1; in one transaction the new version becomes searchable and the old one is deleted |
| Long PDFs full of tables | Table-aware parsing and chunking, hybrid search for exact cell values, inspector to correct misreads |
| Written by other people, unknown content | Excerpts are treated as untrusted data in the prompt; output is schema-validated; extracted text is never rendered as HTML; file type is checked by magic bytes |
| Deleted means gone | `ON DELETE CASCADE` removes chunks and embeddings; the original PDF is never stored (only extracted text) |

### Tenant isolation

Every request runs in a transaction that does `SET LOCAL ROLE app_tenant` and sets `app.user_id` from the
verified token. `documents` and `chunks` have `FORCE ROW LEVEL SECURITY` policies on that setting. Verified directly
in Postgres: with no user set the role sees 0 rows; as another user 0 rows; as the owner only the owner's rows; and
an `UPDATE` as another tenant changes 0 rows. A forgotten `WHERE` therefore fails closed.

## Stack choices and the options we considered

| Area | Chosen | Why | Options considered |
|---|---|---|---|
| Frontend | Next.js + Tailwind | Required by the brief. | n/a |
| Backend | Express + TypeScript, zod | Required. Modules by feature: routes -> service -> repository -> domain. | n/a |
| Gateway | Small Express reverse proxy | One origin for UI and API: first-party cookies, no CORS surface. | Nginx/Traefik: more config, no benefit here. |
| Database | Postgres + pgvector | One store for users, chunks, vectors and the full-text index. Isolation, versioning and hard delete are plain SQL in the same query as the search. | Qdrant/Pinecone/Elasticsearch: a second copy of private data to isolate and delete correctly. |
| Retrieval | Hybrid dense + lexical with RRF | Embeddings miss exact strings (amounts, clause numbers); keyword search misses paraphrase. | Dense only; lexical only. Rerankers and query fan-out are future work (below). |
| Embeddings | Qwen3-Embedding-0.6B, self-hosted | Document text never leaves our infrastructure. Multilingual, small. | Hosted embedding APIs: simpler but send private text to a third party. |
| Answer LLM | Any OpenAI-compatible endpoint. Tested locally with Qwen3-4B-Instruct on llama.cpp; hosted APIs (NVIDIA, OpenAI, ...) by changing 3 env vars | Provider-neutral. A hosted model is stronger; a local one is fully private. | See risks: hosted means excerpts leave the machine. |
| Parsing | `unpdf` text layer + heuristics; PaddleOCR-VL-1.5 for scans | Runs anywhere in TypeScript; the VLM is used only where the text layer is missing. PaddleOCR-VL scored best on table benchmarks among small open models we compared (vendor-reported numbers, not re-run by us). | MinerU, GLM-OCR, olmOCR, Tesseract. |
| Auth | scrypt + JWT access/refresh in httpOnly cookies | No native build step; tokens not readable by page scripts; refresh rotation limits stolen-token lifetime. | Auth0/Clerk/NextAuth: more moving parts for v1. |

## Model serving: vLLM for production, llama.cpp as the low-resource path

All models are reached over OpenAI-compatible HTTP, so the serving engine is swappable by env var.

- **vLLM is the recommended engine for scalable inference in practice** (continuous batching and paged KV
  cache give far higher throughput under concurrent users). Use it for the embedder, the answer model and the
  OCR model when a GPU is available. We did not run vLLM end to end in this project.
- **llama.cpp (GGUF) is what we actually ran and tested**: CPU or GPU (`-ngl`), small memory footprint,
  works on a laptop. Measured on an RTX 3050 6 GB with 12 CPU cores: PaddleOCR-VL-1.5 GGUF read a table page
  in about 1.5 s on GPU and about 8 s on CPU (about 24 s for the first call, including warm-up), with identical
  output and all numeric cells correct on our test page.

## What we chose not to build (and why)

- **Reranker and multi-query fan-out.** Hybrid retrieval plus a relevance gate is the baseline; a cross-encoder
  rerank of the top 30 and LLM query rewriting are the next quality steps but cost latency and a second model.
- **Retrieval caching.** Every question runs retrieval fresh; caching is easy to add but must be invalidated on
  every edit, new version and delete, so it was left out of v1.
- **An LLM router** deciding "RAG or not". The product is document Q&A; routing around retrieval risks answers
  with no source. Greetings are handled by a rule, everything else goes through retrieval and may be refused.
- **Image or chart understanding.** Figures are searchable through their captions only; describing images with a
  model would invent facts.
- **OTSL table output from PaddleOCR-VL** (needs a converter) and layout detection from the `paddleocr` Python
  package. The OCR path reads whole pages as text.
- **Other formats** (DOCX, images), OCR-based tables for text PDFs, multi-page table merging, account deletion,
  password reset, email verification, billing.

## Biggest risks

1. **Silent extraction errors.** A misread table cell becomes a confidently cited wrong answer. Mitigation: the
   inspector, a "Needs review" queue for low-confidence extractions, and citations that show the source text. Not eliminated.
2. **Privacy of hosted LLMs.** With a hosted answer model the retrieved excerpts are sent to that provider.
   Embeddings and parsing stay local. A fully local LLM removes this at some cost in answer quality.
3. **Prompt injection through documents.** Excerpts are delimited and treated as data, output is validated, and
   the model has no tools or database access, but a small model can still be swayed into a wrong (cited) answer.
4. **Stateless JWT.** An access token cannot be revoked before it expires (15 minutes). Refresh tokens can be.
5. **Heuristic parsing** (font-size headings, gap-based tables) will fail on unusual layouts; scanned pages are
   only as good as the OCR.
6. **Single-instance assumptions:** in-memory rate limiting, in-process ingestion queue (lost on restart).

## Tests actually run

End to end against real Postgres, embedding server and browser: signup, duplicate signup (409), bad login (401),
session cookies, upload, ingestion, extracted chunks (heading paths, markdown table, caption, footnote),
cross-user access (404 on read and delete), edit, revert, empty edit (400), version replacement (old rows gone from
the database), non-PDF upload (400), off-topic refusal without a model call, small-talk rule, Row-Level Security
checks in SQL, chat sessions (create, rename, delete, clear all, edit and resend, regenerate), follow-up questions,
prompt injection planted in a document, the human-review flow, the full UI flow in a real browser, and the complete
`docker compose --profile gpu up` stack (model download, signup, upload, cited answer, refusal, delete) through the
gateway. There is no automated test suite yet.

## Chat sessions, history and the answering model

- **Sessions and history** live in Postgres (`chat_sessions`, `chat_messages` with a `role`, `message_retrievals` with rank, score and a `cited` flag), all under the same Row-Level Security as documents. Reloading restores a conversation and its citations. Answers that cite a document are deleted together with it ("deleted means gone").
- **Follow-ups** ("what about the annual fee for it?") are rewritten into a standalone search query from the previous turns' queries; the stored `search_query` shows what was searched.
- **Answering model and fallback.** `LLM_BASE_URL`/`LLM_API_KEY`/`LLM_MODEL` point at any OpenAI-compatible API (a hosted one such as NVIDIA, or the bundled local llama.cpp). `LLM_API_KEY` may hold several comma-separated keys, used round-robin to spread rate limits. If the primary model errors or is rate-limited, the backend automatically answers with the bundled local **Qwen3-4B-Instruct** (`LLM_FALLBACK_BASE_URL`); docker compose wires this up by default, so `docker compose --profile cpu up` (or `--profile gpu`) works with no keys at all.

## Known gaps

The follow-up rewrite can still pick the wrong referent with small models; there is no reranker; scanned-PDF tables lose their structure; the vLLM path is documented but was not run; mobile layout was not tested.

## Extraction confidence and human review

- Every chunk has a `confidence` (0..1) and a `reviewed` flag. Text-layer PDFs are read exactly (0.99); tables with irregular rows get a fixed 0.7; **OCR'd pages** (PaddleOCR-VL) get the geometric-mean token probability the model assigned to its own output, requested from llama.cpp as `logprobs`. Anything under 0.9 is flagged.
- Flagged chunks show up as "N to review" on the document and under "Needs review" in the data inspector, where the user can fix the text or press "Looks correct". Edits are re-embedded and answers citing them show an "edited by you" badge.
- Caveats: token probabilities are a proxy and are **not calibrated** against labelled data; the OCR logprob path was written but not yet run against a live PaddleOCR-VL server. If the server returns no probabilities the page stays flagged.
