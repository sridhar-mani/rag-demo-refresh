import type { PoolClient } from "pg";
import { pool } from "./pool.js";

export type Db = Pick<PoolClient, "query">;

/**
 * Runs `fn` in a transaction as the restricted `app_tenant` role with app.user_id set.
 * Row-Level Security on documents/chunks then hides every other user's rows at the database level,
 * even if a query forgets its WHERE clause. Fails closed: no user id -> no rows.
 */
export async function withUser<T>(userId: string, fn: (db: Db) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SET LOCAL ROLE app_tenant");
    await client.query("SELECT set_config('app.user_id', $1, true)", [userId]);
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
