import { api } from "@/lib/api";
import { API_PATHS } from "@/lib/paths";
import type { User } from "@/lib/types";

export const authService = {
  me: () => api.get<User>(API_PATHS.auth.me),
  signup: (email: string, password: string) => api.post<User>(API_PATHS.auth.signup, { email, password }),
  login: (email: string, password: string) => api.post<User>(API_PATHS.auth.login, { email, password }),
  logout: () => api.post<void>(API_PATHS.auth.logout),
};
