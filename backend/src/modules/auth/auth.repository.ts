import { pool } from "../../db/pool.js";
import type { User, UserRecord } from "./user.domain.js";

type UserRow = { id: string; email: string; password_hash: string };
const toRecord = (r: UserRow): UserRecord => ({ id: r.id, email: r.email, passwordHash: r.password_hash });

export const userRepository = {
  async findByEmail(email: string): Promise<UserRecord | null> {
    const { rows } = await pool.query<UserRow>("SELECT id, email, password_hash FROM users WHERE lower(email) = lower($1)", [email]);
    return rows[0] ? toRecord(rows[0]) : null;
  },
  async findById(id: string): Promise<User | null> {
    const { rows } = await pool.query<UserRow>("SELECT id, email, password_hash FROM users WHERE id = $1", [id]);
    return rows[0] ? { id: rows[0].id, email: rows[0].email } : null;
  },
  /** Returns null if the email is already taken (unique index), so signup races cannot create duplicates. */
  async create(email: string, passwordHash: string): Promise<User | null> {
    const { rows } = await pool.query<UserRow>(
      "INSERT INTO users (email, password_hash) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING id, email, password_hash",
      [email, passwordHash],
    );
    return rows[0] ? { id: rows[0].id, email: rows[0].email } : null;
  },
};

export const refreshTokenRepository = {
  async insert(userId: string, tokenHash: string, expiresAt: Date): Promise<void> {
    await pool.query("INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)", [userId, tokenHash, expiresAt]);
  },
  /** Atomically consumes a valid token (rotation): a token can be used exactly once. */
  async consume(tokenHash: string): Promise<string | null> {
    const { rows } = await pool.query<{ user_id: string }>(
      "DELETE FROM refresh_tokens WHERE token_hash = $1 AND expires_at > now() RETURNING user_id",
      [tokenHash],
    );
    return rows[0]?.user_id ?? null;
  },
  async deleteByHash(tokenHash: string): Promise<void> {
    await pool.query("DELETE FROM refresh_tokens WHERE token_hash = $1", [tokenHash]);
  },
  async purgeExpired(): Promise<void> {
    await pool.query("DELETE FROM refresh_tokens WHERE expires_at < now()");
  },
};
