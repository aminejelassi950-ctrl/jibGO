import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { profileSelect } from "@/modules/users/repository";
import type { Pagination, UserFilters } from "./schema";

type RoleFilter = Prisma.UserRoleWhereInput;
type AdminUserWhere = Prisma.UserWhereInput;
const auditSelect = {
  id: true, action: true, changes: true, createdAt: true,
  actor: { select: { id: true, firstName: true, lastName: true } },
  target: { select: { id: true, firstName: true, lastName: true } },
} satisfies Prisma.AuditLogSelect;

export async function searchUsers({ q, role, status, approval, page, size }: UserFilters) {
  // Escape SQL LIKE metacharacters so search terms are treated literally.
  const search = q.replace(/[\\%_]/g, "\\$&");
  const digits = q.replace(/[^0-9]/g, "");
  const roleFilter: RoleFilter = { role, approval };
  const where: AdminUserWhere = {
    status,
    ...(role || approval ? { roles: { some: roleFilter } } : {}),
    ...(q ? {
      OR: [
        { name: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
        ...(digits ? [{ phone: { contains: digits.startsWith("00216") ? digits.slice(2) : digits } }] : []),
      ],
    } : {}),
  };
  return db().$transaction(async (tx) => {
    const users = await tx.user.findMany({
      where, orderBy: [{ createdAt: "desc" }, { id: "desc" }], skip: (page - 1) * size, take: size, select: profileSelect,
    });
    const total = await tx.user.count({ where });
    return [users, total] as const;
  }, { isolationLevel: "RepeatableRead" });
}

export async function searchAudit({ page, size }: Pagination, targetId?: string) {
  const where = targetId ? { targetId } : {};
  return db().$transaction(async (tx) => {
    const items = await tx.auditLog.findMany({
      where, orderBy: [{ createdAt: "desc" }, { id: "desc" }], skip: (page - 1) * size, take: size, select: auditSelect,
    });
    const total = await tx.auditLog.count({ where });
    return [items, total] as const;
  }, { isolationLevel: "RepeatableRead" });
}

export const activeAdmins = {
  status: "ACTIVE", emailVerified: { not: null },
  firstName: { not: null }, lastName: { not: null }, phone: { not: null },
  termsAcceptedAt: { not: null }, privacyAcceptedAt: { not: null },
  roles: { some: { role: "ADMIN", approval: "APPROVED" } },
} satisfies Prisma.UserWhereInput;

export async function lockAdminChanges(tx: Prisma.TransactionClient) {
  // Bootstrap and every account-status change share one transaction-scoped lock.
  await tx.$queryRaw`SELECT 1::int FROM pg_advisory_xact_lock(207782411)`;
}
