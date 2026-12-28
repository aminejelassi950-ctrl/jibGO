import { createHash, randomBytes } from "node:crypto";
import type { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { invalidToken } from "@/lib/errors";
import { createProfiles, lockUser } from "@/modules/users/repository";
import { checkPassword, hashPassword } from "./password";
import { findCredentials, findResetOwner } from "./repository";
import type { registerSchema, verifySchema } from "./schema";

const digestOf = (token: string) => createHash("sha256").update(token).digest("hex");
const createToken = (minutes: number) => {
  const token = randomBytes(32).toString("hex");
  return { token, digest: digestOf(token), expires: new Date(Date.now() + minutes * 60_000) };
};

export async function register(input: z.output<typeof registerSchema>) {
  const passwordHash = await hashPassword(input.password);
  const { token, digest, expires } = createToken(60 * 24);
  const acceptedAt = new Date();

  try {
    await db().$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: input.email, passwordHash, firstName: input.firstName, lastName: input.lastName,
          phone: input.phone, name: `${input.firstName} ${input.lastName}`,
          termsAcceptedAt: acceptedAt, privacyAcceptedAt: acceptedAt,
        },
      });
      await createProfiles(tx, user.id, input);
      await tx.verificationToken.create({ data: { identifier: input.email, token: digest, expires } });
    });
    return token;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return null;
    throw error;
  }
}

export async function authenticate(email: string, password: string) {
  const user = await findCredentials(email);
  const validPassword = await checkPassword(password, user?.passwordHash);
  if (!validPassword || !user?.emailVerified || user.status !== "ACTIVE") return null;
  return { id: user.id, email: user.email, name: user.name, sessionVersion: user.sessionVersion };
}

export async function verifyEmail(input: z.output<typeof verifySchema>) {
  const digest = digestOf(input.token);
  const attempt = await db().verificationToken.findUnique({ where: { token: digest } });
  const user = attempt && await findCredentials(attempt.identifier);
  if (!attempt || attempt.expires <= new Date() || !user?.passwordHash || !await checkPassword(input.password, user.passwordHash)) {
    throw invalidToken();
  }

  await db().$transaction(async (tx) => {
    await lockUser(tx, user.id);
    const consumed = await tx.verificationToken.deleteMany({
      where: { identifier: user.email, token: digest, expires: { gt: new Date() } },
    });
    if (consumed.count !== 1) throw invalidToken();
    const updated = await tx.user.updateMany({
      where: { id: user.id, emailVerified: null, passwordHash: user.passwordHash },
      data: { emailVerified: new Date() },
    });
    if (updated.count !== 1) throw invalidToken();
  });
}

export async function issuePasswordReset(email: string) {
  const user = await findCredentials(email);
  if (!user?.passwordHash || user.status !== "ACTIVE") return null;
  const { token, digest, expires } = createToken(30);
  await db().passwordResetToken.upsert({
    where: { userId: user.id },
    create: { userId: user.id, digest, expiresAt: expires },
    update: { digest, expiresAt: expires },
  });
  return token;
}

export async function resetPassword(token: string, password: string) {
  const digest = digestOf(token);
  const owner = await findResetOwner(digest);
  if (!owner) throw invalidToken();

  const passwordHash = await hashPassword(password);
  await db().$transaction(async (tx) => {
    await lockUser(tx, owner.userId);
    const user = await tx.user.findUniqueOrThrow({ where: { id: owner.userId } });
    if (!user.passwordHash || user.status !== "ACTIVE") throw invalidToken();
    const used = await tx.passwordResetToken.deleteMany({
      where: { userId: user.id, digest, expiresAt: { gt: new Date() } },
    });
    if (used.count !== 1) throw invalidToken();

    // Repossessing an unverified email also discards provisional signup data.
    if (!user.emailVerified) {
      await tx.verificationToken.deleteMany({ where: { identifier: user.email } });
      await tx.providerProfile.deleteMany({ where: { userId: user.id } });
      await tx.livreurProfile.deleteMany({ where: { userId: user.id } });
      await tx.clientProfile.deleteMany({ where: { userId: user.id } });
      await tx.userRole.deleteMany({ where: { userId: user.id } });
    }
    await tx.user.update({
      where: { id: user.id },
      data: {
        passwordHash, sessionVersion: { increment: 1 }, emailVerified: user.emailVerified ?? new Date(),
        ...(user.emailVerified ? {} : { firstName: null, lastName: null, name: null, phone: null, termsAcceptedAt: null, privacyAcceptedAt: null }),
      },
    });
  });
}
