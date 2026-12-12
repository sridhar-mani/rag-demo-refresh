import { pool } from "../../db/pool.js";

export type HealthReport = { status: "ok" | "degraded"; db: "up" | "down" };

export async function getHealth(): Promise<HealthReport> {
  try {
    await pool.query("select 1");
    return { status: "ok", db: "up" };
  } catch {
    return { status: "degraded", db: "down" };
  }
}
