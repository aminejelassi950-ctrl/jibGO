import { db } from "@/lib/db";
import { forbidden } from "@/lib/errors";
import { lockUser } from "@/modules/users/repository";
import type { LocationPoint } from "./schema";

const coordinates = { latitude: true, longitude: true };
const pointFrom = ({ latitude: lat, longitude: lng }: { latitude: number; longitude: number }): LocationPoint => ({ lat, lng });

export async function getLocation(userId: string) {
  const location = await db().userLocation.findUnique({ where: { userId }, select: coordinates });
  return location ? pointFrom(location) : null;
}

export async function setLocation(userId: string, point: LocationPoint | null) {
  return db().$transaction(async (tx) => {
    await lockUser(tx, userId);
    const user = await tx.user.findUnique({ where: { id: userId }, select: { status: true, emailVerified: true } });
    if (user?.status !== "ACTIVE" || !user.emailVerified) throw forbidden();

    if (!point) {
      await tx.userLocation.deleteMany({ where: { userId } });
      return null;
    }

    const data = { latitude: point.lat, longitude: point.lng };
    const saved = await tx.userLocation.upsert({
      where: { userId }, select: coordinates, create: { userId, ...data }, update: data,
    });
    return pointFrom(saved);
  });
}
