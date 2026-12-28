import { z } from "zod";
import { approvals, roles, statuses } from "@/modules/users/schema";

const page = { page: z.coerce.number().int().min(1).max(10_000).default(1), size: z.coerce.number().int().min(1).max(50).default(20) };
export const paginationSchema = z.object(page);
export const userFilters = z.object({
  ...page,
  q: z.string().trim().max(120).default(""),
  role: z.enum(roles).optional(),
  status: z.enum(statuses).optional(),
  approval: z.enum(approvals).optional(),
});
export const userId = z.cuid();
export const statusChange = z.strictObject({ status: z.enum(["ACTIVE", "SUSPENDED"]) });
export const roleChange = z.strictObject({
  role: z.enum(["PROVIDER", "LIVREUR"]),
  approval: z.enum(["APPROVED", "REJECTED", "REVOKED"]),
});
export type UserFilters = z.output<typeof userFilters>;
export type Pagination = z.output<typeof paginationSchema>;
export type RoleChange = z.output<typeof roleChange>;
