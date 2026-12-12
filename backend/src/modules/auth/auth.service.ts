import { env } from "../../config/env.js";
import { HttpError } from "../../shared/http-error.js";
import { refreshTokenRepository, userRepository } from "./auth.repository.js";
import { DUMMY_HASH, hashPassword, verifyPassword } from "./password.js";
import { hashRefreshToken, newRefreshToken, signAccessToken } from "./token.js";
import type { Credentials, User } from "./user.domain.js";

export type Session = { user: User; accessToken: string; refreshToken: string };

async function startSession(user: User): Promise<Session> {
  const refreshToken = newRefreshToken();
  const expires = new Date(Date.now() + env.REFRESH_TOKEN_DAYS * 86_400_000);
  await refreshTokenRepository.insert(user.id, hashRefreshToken(refreshToken), expires);
  return { user, accessToken: await signAccessToken(user.id), refreshToken };
}

export const authService = {
  async signup({ email, password }: Credentials): Promise<Session> {
    const user = await userRepository.create(email, await hashPassword(password));
    if (!user) throw HttpError.conflict("An account with this email already exists");
    return startSession(user);
  },

  async login({ email, password }: Credentials): Promise<Session> {
    const record = await userRepository.findByEmail(email);
    const ok = await verifyPassword(password, record?.passwordHash ?? DUMMY_HASH);
    if (!record || !ok) throw HttpError.unauthorized("Invalid email or password");
    return startSession({ id: record.id, email: record.email });
  },

  /** Rotates the refresh token: the presented one is spent, a new pair is issued. */
  async refresh(refreshToken: string | undefined): Promise<Session> {
    if (!refreshToken) throw HttpError.unauthorized();
    const userId = await refreshTokenRepository.consume(hashRefreshToken(refreshToken));
    const user = userId ? await userRepository.findById(userId) : null;
    if (!user) throw HttpError.unauthorized("Session expired, please sign in again");
    return startSession(user);
  },

  async logout(refreshToken: string | undefined): Promise<void> {
    if (refreshToken) await refreshTokenRepository.deleteByHash(hashRefreshToken(refreshToken));
  },

  async me(userId: string): Promise<User> {
    const user = await userRepository.findById(userId);
    if (!user) throw HttpError.unauthorized();
    return user;
  },
};
