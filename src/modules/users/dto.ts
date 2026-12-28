import type { Profile } from "./repository";

export function isComplete(user: Pick<Profile, "firstName" | "lastName" | "phone" | "termsAcceptedAt" | "privacyAcceptedAt">) {
  return Boolean(user.firstName && user.lastName && user.phone && user.termsAcceptedAt && user.privacyAcceptedAt);
}

export function profileDto(user: Profile) {
  return {
    id: user.id, email: user.email, firstName: user.firstName, lastName: user.lastName,
    phone: user.phone, image: user.image, emailVerified: Boolean(user.emailVerified),
    status: user.status, onboardingComplete: isComplete(user), createdAt: user.createdAt.toISOString(),
    roles: user.roles, providerProfile: user.providerProfile, livreurProfile: user.livreurProfile,
  };
}

export type UserDto = ReturnType<typeof profileDto>;
