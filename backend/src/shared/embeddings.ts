import { EMBEDDING_DIM, env } from "../config/env.js";

const BATCH = 8;

async function embedBatch(input: string[]): Promise<number[][]> {
  const res = await fetch(`${env.EMBEDDINGS_URL}/embeddings`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model: env.EMBEDDINGS_MODEL, input }),
    signal: AbortSignal.timeout(120_000),
  });
  if (!res.ok) throw new Error(`Embedding server returned ${res.status}`);
  const json = (await res.json()) as { data: { embedding: number[]; index: number }[] };
  const vectors = json.data.sort((a, b) => a.index - b.index).map((d) => d.embedding);
  if (vectors.length !== input.length || vectors.some((v) => v.length !== EMBEDDING_DIM))
    throw new Error(`Embedding model must return ${EMBEDDING_DIM}-dimensional vectors`);
  return vectors;
}

export async function embedPassages(texts: string[]): Promise<number[][]> {
  const out: number[][] = [];
  for (let i = 0; i < texts.length; i += BATCH) out.push(...(await embedBatch(texts.slice(i, i + BATCH))));
  return out;
}

/** Queries get an instruction prefix (Qwen3-Embedding is trained that way); passages do not. */
export async function embedQuery(question: string): Promise<number[]> {
  const [v] = await embedBatch([env.EMBEDDINGS_QUERY_PREFIX + question]);
  return v;
}
