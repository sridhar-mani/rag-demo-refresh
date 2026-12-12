import { z } from "zod";

export type User = { id: string; email: string };
export type UserRecord = User & { passwordHash: string };

export const credentialsSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address").max(254),
  password: z.string().min(8, "Password must be at least 8 characters").max(128, "Password is too long"),
});
export type Credentials = z.infer<typeof credentialsSchema>;
