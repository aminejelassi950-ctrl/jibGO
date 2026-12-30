import type { UserDto } from "@/modules/users/dto";

type Role = UserDto["roles"][number]["role"];

export function hasRole(user: UserDto, role: Role) {
  return user.status === "ACTIVE" && user.emailVerified && user.onboardingComplete
    && user.roles.some((grant) => grant.role === role && grant.approval === "APPROVED");
}

export function canManageRestaurant(user: UserDto) {
  return user.status === "ACTIVE" && user.emailVerified && user.onboardingComplete
    && user.roles.some(grant => grant.role === "PROVIDER" && (grant.approval === "PENDING" || grant.approval === "APPROVED"));
}

export function destination(user: UserDto) {
  if (!user.onboardingComplete) return "/onboarding";
  if (hasRole(user, "ADMIN")) return "/admin";
  if (hasRole(user, "PROVIDER")) return "/provider/dashboard";
  if (hasRole(user, "LIVREUR")) return "/livreur/commandes";
  if (canManageRestaurant(user)) return "/provider/dashboard";
  if (user.roles.some(({ role, approval }) => role !== "CLIENT" && approval === "PENDING")) return "/account";
  return "/";
}
