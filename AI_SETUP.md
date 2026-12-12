# AI setup

Tool: Claude Code (in VS Code), working directly in the repo, with a persistent `CLAUDE.md` (see repo root)
carrying the non-negotiable rules (citations, isolation, untrusted documents). Sub-agents were used for web
research and for running the model benchmarks in parallel while the app was being built.

## Main prompts (paraphrased)
1. Read the take-home brief, list every user requirement and map each to a design decision.
2. Choose the stack options (vector search, embeddings, OCR/layout model, LLM) and justify with current sources;
   I decided the final picks (hybrid retrieval, self-hosted embeddings, PaddleOCR-VL with a CPU fallback,
   OpenAI-compatible LLM, RLS for isolation, JWT access + refresh).
3. Build the backend by feature module, then the inspector UI that lets a user correct extracted data.
4. Test end to end with real services and a browser, and report only what was actually verified.

## Where the AI was wrong, and how it was caught
**Models that no longer exist.** The AI proposed `meta/llama-3.3-70b-instruct` (chat) and
`nvidia/nv-embedqa-e5-v5` (embeddings) as defaults for the NVIDIA API, from memory. A real call returned
HTTP 410 "reached its end of life" for both, so the defaults were replaced after listing the live `/v1/models`.
Lesson recorded in `CLAUDE.md`: verify by running, not by typechecking.

Smaller catches found the same way:
- A hybrid-search SQL query (`FROM chunks c JOIN documents d ... , q LEFT JOIN sem ON sem.id = c.id`) typechecked
  but Postgres rejected it at runtime; fixed with an explicit `CROSS JOIN`.
- A `useEffect` returned `scrollIntoView(...)`, which returns a Promise in current Chrome; React crashed the chat
  page. Found by driving the real UI in a browser.
- Container start failures on Windows came from Git Bash rewriting `/models` paths, found by reading
  `docker logs` instead of assuming the model was at fault.
