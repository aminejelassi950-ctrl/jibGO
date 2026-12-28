import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import type { NewProfile, ProfessionalApplication } from "./schema";

export const profileSelect = {
  id: true, email: true, firstName: true, lastName: true, phone: true, image: true,
  emailVerified: true, termsAcceptedAt: true, privacyAcceptedAt: true, status: true, createdAt: true,
  roles: { select: { role: true, approval: true }, orderBy: { role: "asc" } },
  providerProfile: { select: { businessName: true } },
  livreurProfile: { select: { vehicleType: true } },
} satisfies Prisma.UserSelect;

export type Profile = Prisma.UserGetPayload<{ select: typeof profileSelect }>;

export const getProfile = (id: string) => db().user.findUnique({ where: { id }, select: profileSelect });

export async function lockUser(tx: Prisma.TransactionClient, id: string) {
  await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${id} FOR UPDATE`;
}

export async function applyProfessionalRole(tx: Prisma.TransactionClient, userId: string, application: ProfessionalApplication) {
  if (application.role === "PROVIDER") {
    const { businessName } = application;
    await tx.providerProfile.upsert({ where: { userId }, create: { userId, businessName }, update: { businessName } });
  } else {
    const { vehicleType } = application;
    await tx.livreurProfile.upsert({ where: { userId }, create: { userId, vehicleType }, update: { vehicleType } });
  }
  const { role } = application;
  await tx.userRole.upsert({
    where: { userId_role: { userId, role } }, create: { userId, role, approval: "PENDING" }, update: { approval: "PENDING" },
  });
  await tx.auditLog.create({ data: { action: "ROLE_APPLIED", actorId: userId, targetId: userId, changes: { role } } });
}

export async function createProfiles(tx: Prisma.TransactionClient, userId: string, input: NewProfile) {
  await tx.clientProfile.create({ data: { userId } });
  await tx.userRole.create({ data: { userId, role: "CLIENT", approval: "APPROVED" } });
  if (input.role === "PROVIDER" && input.businessName) {
    await applyProfessionalRole(tx, userId, { role: input.role, businessName: input.businessName });
  }
  if (input.role === "LIVREUR" && input.vehicleType) {
    await applyProfessionalRole(tx, userId, { role: input.role, vehicleType: input.vehicleType });
  }
}
