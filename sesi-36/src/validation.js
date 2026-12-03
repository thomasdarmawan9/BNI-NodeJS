import { z } from "zod";
export const id = z.coerce
  .number()
  .int()
  .positive()
  .max(Number.MAX_SAFE_INTEGER);
export const amount = z
  .string()
  .regex(/^-?\d{1,13}(\.\d{1,2})?$/)
  .refine((v) => Number(v) > 0, {
    message: "Harus positif",
    params: { issue: "too_small" },
  });
export const customer = z
  .object({
    fullName: z.string().trim().min(2).max(100),
    email: z.email().max(150),
    phone: z.string().min(6).max(30).nullable(),
    segment: z.enum(["UMKM", "INDIVIDU", "KORPORASI"]),
    branchId: id,
  })
  .strict();
export const transfer = z
  .object({
    fromAccountId: id,
    toAccountId: id,
    amount,
    description: z.string().max(200).optional(),
  })
  .strict()
  .refine((v) => v.fromAccountId !== v.toAccountId, {
    path: ["toAccountId"],
    message: "Rekening harus berbeda",
  });
export const product = z
  .object({
    sellerId: id,
    sku: z.string().trim().min(1).max(50),
    productName: z.string().trim().min(2).max(100),
    price: amount,
    stock: z.number().int().min(0).max(1000000),
  })
  .strict();
const date = z.iso.date();
export const paging = z
  .object({
    page: z.coerce.number().int().min(1).max(1000000).default(1),
    pageSize: z.coerce.number().int().min(1).max(50).default(10),
    q: z.string().max(100).optional(),
    segment: z.enum(["UMKM", "INDIVIDU", "KORPORASI"]).optional(),
    from: date.optional(),
    to: date.optional(),
    category: z.enum(["TUNAI", "TRANSFER"]).optional(),
  })
  .strict()
  .refine((v) => !v.from || !v.to || v.from <= v.to, {
    path: ["to"],
    message: "Rentang tanggal terbalik",
  });
