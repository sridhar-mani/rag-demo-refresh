import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { migrate } from "./db/migrate.js";

async function main() {
  try {
    await migrate();
  } catch (err) {
    // Keep serving /health so a missing database is visible instead of a crash loop.
    console.error("migration failed:", err instanceof Error ? err.message : err);
  }
  createApp().listen(env.PORT, () => console.log(`backend listening on :${env.PORT}`));
}

void main();
