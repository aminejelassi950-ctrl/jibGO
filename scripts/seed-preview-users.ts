import { db } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/modules/auth/password";

/** Only temporary preview databases; passwords are provided through deployment secrets. */
export async function seedPreviewUsers(database: ReturnType<typeof db>) {
  if (process.env.JIBGO_PREVIEW !== "true" || process.env.MAIL_TRANSPORT !== "disabled") return;
  const clientPassword = process.env.JIBGO_DEMO_CLIENT_PASSWORD;
  const courierPassword = process.env.JIBGO_DEMO_COURIER_PASSWORD;
  if (!clientPassword && !courierPassword) return;
  if (!clientPassword || !courierPassword || clientPassword.length < 12 || courierPassword.length < 12 || clientPassword === courierPassword) {
    console.warn("Legacy preview passwords are not configured correctly; leaving existing accounts unchanged.");
    return;
  }

  const accounts = [
    { email: "client@jibgo.test", firstName: "Client", password: clientPassword, courier: false, phone: "+21620000000" },
    { email: "livreur@jibgo.test", firstName: "Livreur", password: courierPassword, courier: true, phone: "+21620000001" },
  ] as const;

  await database.$transaction(async (tx) => {
    for (const account of accounts) {
      const existing = await tx.user.findUnique({ where: { email: account.email }, include: { roles: true, clientProfile: true, livreurProfile: true } });
      if (existing) {
        const expectedRoles = existing.roles.length === (account.courier ? 2 : 1)
          && existing.roles.every(grant => grant.approval === "APPROVED")
          && existing.roles.some(grant => grant.role === "CLIENT")
          && (!account.courier || existing.roles.some(grant => grant.role === "LIVREUR"));
        if (!existing.passwordHash || !existing.emailVerified || existing.status !== "ACTIVE" || !existing.clientProfile
            || (account.courier && !existing.livreurProfile) || !expectedRoles
            || !(await verifyPassword(existing.passwordHash, account.password))) {
          console.warn("A legacy preview email is already in use with a different account configuration; leaving it unchanged.");
          continue;
        }
        continue;
      }

      const now = new Date();
      const newUser = await tx.user.create({
        data: {
          email: account.email, firstName: account.firstName, lastName: "Demo", name: account.firstName + " Demo",
          phone: account.phone, passwordHash: await hashPassword(account.password),
          emailVerified: now, termsAcceptedAt: now, privacyAcceptedAt: now,
          clientProfile: { create: {} },
          roles: { create: account.courier
            ? [{ role: "CLIENT", approval: "APPROVED" }, { role: "LIVREUR", approval: "APPROVED" }]
            : [{ role: "CLIENT", approval: "APPROVED" }] },
          ...(account.courier ? { livreurProfile: { create: { vehicleType: "MOTORCYCLE" as const } } } : {}),
        },
      });
      if (account.courier) {
        await tx.auditLog.create({ data: { targetId: newUser.id, action: "ROLE_APPROVAL_CHANGED", changes: { role: "LIVREUR", approval: "APPROVED", source: "preview-seed" } } });
      }
    }
  });
  console.log("Preview demo accounts ready: client and livreur.");
}
