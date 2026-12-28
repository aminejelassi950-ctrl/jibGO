import { db } from "@/lib/db";
import { conflict, forbidden } from "@/lib/errors";
import { isComplete, profileDto } from "./dto";
import { applyProfessionalRole, createProfiles, lockUser, profileSelect } from "./repository";
import type { NewProfile, ProfileUpdate, ProfessionalApplication } from "./schema";

export async function updateProfile(userId: string, input: ProfileUpdate | NewProfile) {
  return db().$transaction(async (tx) => {
    await lockUser(tx, userId);
    const user = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: profileSelect });
    if (user.status !== "ACTIVE" || !user.emailVerified) throw forbidden();
    const complete = isComplete(user);
    const data = { firstName: input.firstName, lastName: input.lastName, phone: input.phone, name: `${input.firstName} ${input.lastName}` };
    if (!complete && !("role" in input)) throw conflict("Terminez la configuration de votre compte.");
    if (complete && "role" in input) throw conflict("Votre profil est déjà configuré.");
    if (!complete && "role" in input) {
      const acceptedAt = new Date();
      await tx.user.update({ where: { id: userId }, data: { ...data, termsAcceptedAt: acceptedAt, privacyAcceptedAt: acceptedAt } });
      await createProfiles(tx, userId, input);
      return profileDto(await tx.user.findUniqueOrThrow({ where: { id: userId }, select: profileSelect }));
    }

    return profileDto(await tx.user.update({ where: { id: userId }, data, select: profileSelect }));
  });
}

export async function submitApplication(userId: string, input: ProfessionalApplication) {
  return db().$transaction(async (tx) => {
    await lockUser(tx, userId);
    const profile = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: profileSelect });
    if (profile.status !== "ACTIVE" || !profile.emailVerified || !isComplete(profile)) throw forbidden();
    const grant = profile.roles.find(({ role }) => role === input.role);
    if (grant?.approval === "PENDING" || grant?.approval === "APPROVED") {
      throw conflict("Vous avez déjà une demande active pour ce rôle.");
    }
    await applyProfessionalRole(tx, userId, input);
    return profileDto(await tx.user.findUniqueOrThrow({ where: { id: userId }, select: profileSelect }));
  });
}
