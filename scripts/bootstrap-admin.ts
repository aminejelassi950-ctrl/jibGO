import { config } from "dotenv";
import { z } from "zod";
import { db } from "@/lib/db";
import { hashPassword } from "@/modules/auth/password";
import { lockAdminChanges } from "@/modules/admin/repository";
import { normalizedEmail, nameField, phoneField } from "@/modules/users/schema";

config({ quiet: true });

const schema = z.object({
  ADMIN_EMAIL: normalizedEmail,
  ADMIN_PASSWORD: z.string().min(16).max(128),
  ADMIN_FIRST_NAME: nameField,
  ADMIN_LAST_NAME: nameField,
  ADMIN_PHONE: phoneField,
});

async function bootstrap() {
  const env = schema.safeParse(process.env);
  if (!env.success) {
    console.error("Set valid bootstrap variables:", env.error.issues.map(({ path }) => path.join(".")).join(", "));
    process.exitCode = 1;
    return;
  }
  const { ADMIN_EMAIL: email, ADMIN_PASSWORD: password, ADMIN_FIRST_NAME: firstName, ADMIN_LAST_NAME: lastName, ADMIN_PHONE: phone } = env.data;
  const now = new Date();
  const passwordHash = await hashPassword(password);
  const database = db();
  try {
    const result = await database.$transaction(async (tx) => {
      await lockAdminChanges(tx);
      const existing = await tx.user.findUnique({ where: { email }, include: { roles: true } });
      if (existing) {
        if (existing.status === "ACTIVE" && existing.emailVerified && existing.roles.some(({ role, approval }) => role === "ADMIN" && approval === "APPROVED")) {
          return "Administrator already configured.";
        }
        throw new Error("Bootstrap email is already in use.");
      }

      const admin = await tx.user.create({
        data: {
          email, firstName, lastName, name: `${firstName} ${lastName}`, phone, passwordHash,
          emailVerified: now, termsAcceptedAt: now, privacyAcceptedAt: now, clientProfile: { create: {} },
          roles: { create: [{ role: "ADMIN", approval: "APPROVED" }, { role: "CLIENT", approval: "APPROVED" }] },
        },
      });
      await tx.auditLog.create({ data: { actorId: admin.id, targetId: admin.id, action: "ADMIN_BOOTSTRAPPED" } });
      return "Administrator created.";
    });
    console.log(result);
  } catch {
    console.error("Bootstrap failed. Check database access and use a dedicated, unused administrator email.");
    process.exitCode = 1;
  } finally {
    await database.$disconnect();
  }
}

void bootstrap().catch(() => {
  console.error("Bootstrap failed. Check the application environment.");
  process.exitCode = 1;
});
