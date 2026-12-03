import { z } from "zod";
const username = z
  .string()
  .min(3)
  .max(60)
  .regex(/^[a-zA-Z0-9._-]+$/)
  .transform((v) => v.toLowerCase());
export const password = z
  .string()
  .refine((v) => [...v].length >= 15, { message: "Minimal 15 karakter" })
  .refine((v) => Buffer.byteLength(v, "utf8") <= 72, {
    message: "Maksimal 72 byte UTF-8",
  });
export const registerInput = z.object({ username, password }).strict();
export const loginInput = z
  .object({
    username,
    password: z
      .string()
      .min(1)
      .refine((v) => Buffer.byteLength(v, "utf8") <= 72),
  })
  .strict();
export const updateUser = z
  .object({
    role: z.enum(["ADMIN", "TELLER", "CUSTOMER"]),
    customerId: z.number().int().positive().nullable(),
    isActive: z.number().int().min(0).max(1),
  })
  .strict();
