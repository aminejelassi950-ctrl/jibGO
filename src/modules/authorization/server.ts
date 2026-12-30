import { cache } from "react";
import { auth } from "@/auth";
import { forbidden, unauthenticated } from "@/lib/errors";
import { profileDto, type UserDto } from "@/modules/users/dto";
import { getProfile } from "@/modules/users/repository";
import { hasRole, canManageRestaurant } from "./policy";

export const currentUser = cache(async () => {
  const id = (await auth())?.user.id;
  if (!id) return null;
  const profile = await getProfile(id);
  if (!profile?.emailVerified || profile.status !== "ACTIVE") return null;
  return profileDto(profile);
});

export async function requireUser() {
  const user = await currentUser();
  if (!user) throw unauthenticated();
  return user;
}

export async function requireRole(role: UserDto["roles"][number]["role"]) {
  const user = await requireUser();
  if (!hasRole(user, role)) throw forbidden();
  return user;
}

export async function requireMerchant() {
  const user = await requireUser();
  if (!canManageRestaurant(user)) throw forbidden();
  return user;
}
