import { db } from "@/lib/db";

export const findCredentials = (email: string) => db().user.findUnique({
  where: { email },
  select: { id: true, email: true, name: true, passwordHash: true, emailVerified: true, status: true, sessionVersion: true },
});

export const findResetOwner = (digest: string) => db().passwordResetToken.findUnique({
  where: { digest }, select: { userId: true },
});
