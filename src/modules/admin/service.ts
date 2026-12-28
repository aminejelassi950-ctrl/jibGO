import { db } from "@/lib/db";
import { AppError, conflict, forbidden } from "@/lib/errors";
import type { Prisma } from "@/generated/prisma/client";
import { profileDto } from "@/modules/users/dto";
import { getProfile, lockUser, profileSelect } from "@/modules/users/repository";
import { hasRole } from "@/modules/authorization/policy";
import { activeAdmins, lockAdminChanges, searchAudit, searchUsers } from "./repository";
import type { Pagination, RoleChange, UserFilters } from "./schema";

const missing = () => new AppError(404, "NOT_FOUND", "Utilisateur introuvable.");

export async function listUsers(filters: UserFilters) {
  const [users, total] = await searchUsers(filters);
  return { items: users.map(profileDto), total, page: filters.page, size: filters.size };
}

export async function listAudit(pagination: Pagination, targetId?: string) {
  const [items, total] = await searchAudit(pagination, targetId);
  return { items: items.map((item) => ({ ...item, createdAt: item.createdAt.toISOString() })), total, ...pagination };
}

export async function userDetails(id: string) {
  const user = await getProfile(id);
  if (!user) throw missing();
  return profileDto(user);
}

async function adminMutation(actorId: string, targetId: string, mutate: (tx: Prisma.TransactionClient, target: Awaited<ReturnType<typeof userDetails>>) => Promise<void>) {
  return db().$transaction(async (tx) => {
    await lockAdminChanges(tx);
    const actor = await tx.user.findUnique({ where: { id: actorId }, select: profileSelect });
    if (!actor || !hasRole(profileDto(actor), "ADMIN")) throw forbidden();
    await lockUser(tx, targetId);
    const target = await tx.user.findUnique({ where: { id: targetId }, select: profileSelect });
    if (!target) throw missing();
    await mutate(tx, profileDto(target));
    return profileDto(await tx.user.findUniqueOrThrow({ where: { id: targetId }, select: profileSelect }));
  });
}

export function changeStatus(actorId: string, targetId: string, status: "ACTIVE" | "SUSPENDED") {
  return adminMutation(actorId, targetId, async (tx, target) => {
    if (status === target.status) return;
    if (status === "SUSPENDED" && hasRole(target, "ADMIN") && await tx.user.count({ where: activeAdmins }) <= 1) {
      throw conflict("Le dernier administrateur actif ne peut pas être suspendu.");
    }
    await tx.user.update({ where: { id: targetId }, data: { status, sessionVersion: { increment: 1 } } });
    await tx.auditLog.create({
      data: { actorId, targetId, action: "ACCOUNT_STATUS_CHANGED", changes: { from: target.status, to: status } },
    });
  });
}

export function changeRole(actorId: string, targetId: string, { role, approval }: RoleChange) {
  return adminMutation(actorId, targetId, async (tx, target) => {
    const grant = target.roles.find((item) => item.role === role);
    if (!grant || !target.emailVerified || !target.onboardingComplete) throw conflict("Cette demande doit être vérifiée avant traitement.");
    if (grant.approval === approval) return;
    const required = approval === "REVOKED" ? "APPROVED" : "PENDING";
    if (grant.approval !== required) throw conflict("Cette transition de rôle n’est pas autorisée.");
    await tx.userRole.update({ where: { userId_role: { userId: targetId, role } }, data: { approval } });
    await tx.auditLog.create({
      data: { actorId, targetId, action: "ROLE_APPROVAL_CHANGED", changes: { role, from: grant.approval, to: approval } },
    });
  });
}
