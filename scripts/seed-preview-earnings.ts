import { db } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/modules/auth/password";
import { shiftDay, tunisDate, tunisDayBounds } from "@/modules/orders/earnings";

// Intentionally predictable credentials for the disposable preview only.
// Never run with real customer data or enable this seed in production.
export async function seedPreviewEarnings(database: ReturnType<typeof db>) {
  if (process.env.JIBGO_PREVIEW !== "true" || process.env.MAIL_TRANSPORT !== "disabled") return;
  // Run after the Benkay catalog has been imported.
  const store = await database.store.findUnique({
    where: { slug: "benkay" },
    select: { id: true, name: true, products: { where: { available: true }, orderBy: { sellingPriceMillimes: "asc" }, take: 3, select: { id: true, name: true, sellingPriceMillimes: true, image: true } } },
  });
  if (!store || store.products.length < 3) return;
  const accounts = [
    { email: "client@test.com", firstName: "Client", courier: false, phone: "+21620000002" },
    { email: "livreur@test.com", firstName: "Livreur", courier: true, phone: "+21620000003" },
  ] as const;
  await database.$transaction(async (tx) => {
    const ids: string[] = [];
    for (const account of accounts) {
      const existing = await tx.user.findUnique({ where: { email: account.email }, include: { roles: true, clientProfile: true, livreurProfile: true } });
      if (existing) {
        // Never overwrite or add roles to an existing account.
        const exactRoles = existing.roles.length === (account.courier ? 2 : 1) &&
          existing.roles.every(({ role, approval }) => approval === "APPROVED" && (role === "CLIENT" || (account.courier && role === "LIVREUR")));
        if (existing.lastName !== "Test Preview" || !existing.passwordHash || !exactRoles || existing.status !== "ACTIVE" ||
            !existing.clientProfile || (account.courier && !existing.livreurProfile) ||
            !(await verifyPassword(existing.passwordHash, account.email))) {
          console.warn("A test email is already in use; skipping earnings seed without changing existing accounts.");
          return;
        }
        ids.push(existing.id);
        continue;
      }
      const now = new Date();
      const user = await tx.user.create({
        data: { email: account.email, firstName: account.firstName, lastName: "Test Preview",
          name: account.firstName + " Test Preview", phone: account.phone, passwordHash: await hashPassword(account.email),
          emailVerified: now, termsAcceptedAt: now, privacyAcceptedAt: now, clientProfile: { create: {} },
          roles: { create: account.courier ? [{ role: "CLIENT", approval: "APPROVED" }, { role: "LIVREUR", approval: "APPROVED" }] : [{ role: "CLIENT", approval: "APPROVED" }] },
          ...(account.courier ? { livreurProfile: { create: { vehicleType: "MOTORCYCLE" } } } : {}),
        },
      });
      ids.push(user.id);
      if (account.courier) await tx.auditLog.create({ data: { targetId: user.id, action: "ROLE_APPROVAL_CHANGED", changes: { role: "LIVREUR", approval: "APPROVED", source: "preview-earnings-seed" } } });
    }
    const [userId, courierId] = ids;
    const now = new Date();
    const today = tunisDate(now);
    const offsets = [0, 0, 0, 0, 1, 1, 2, 2, 4, 7];
    for (const [index, offset] of offsets.entries()) {
      const product = store.products[index % store.products.length];
      const quantity = 2 + index % 3;
      const subtotal = BigInt(product.sellingPriceMillimes * quantity);
      // Synthetic commission of 1.2–4 DT, only on these marked demo orders.
      const commission = BigInt(Math.min(Number(subtotal), 1200 + index % 4 * 800));
      const deliveryFeeMillimes = 2000, serviceFeeMillimes = 1500;
      const deliveredAt = new Date(Math.min(now.getTime() - (index + 1) * 1000,
        tunisDayBounds(shiftDay(today, -offset)).gte.getTime() + (11 + index % 7) * 3600000));
      const requestId = "00000000-0000-4000-8000-" + String(index + 1).padStart(12, "0");
      await tx.deliveryOrder.upsert({
        where: { userId_requestId: { userId, requestId } },
        update: {},
        create: { requestId, userId, courierId, storeId: store.id, storeName: store.name + " (démo)",
          phone: "+21620000002", latitude: 36.85, longitude: 10.25,
          items: [{ productId: product.id, name: product.name, image: product.image, quantity,
            sellingPriceMillimes: product.sellingPriceMillimes, harissaLevel: null, removedIngredients: [], supplementNames: [] }],
          subtotalMillimes: subtotal, restaurantCostMillimes: subtotal - commission,
          courierCommissionMillimes: commission / 2n,
          deliveryFeeMillimes, serviceFeeMillimes, totalMillimes: subtotal + BigInt(deliveryFeeMillimes + serviceFeeMillimes),
          status: "DELIVERED", deliveredAt, pickedUpAt: new Date(deliveredAt.getTime() - 15 * 60000),
          acceptedAt: new Date(deliveredAt.getTime() - 30 * 60000), createdAt: new Date(deliveredAt.getTime() - 35 * 60000),
        },
      });
    }
  });
  console.log("Preview earnings test accounts and sample deliveries ready.");
}
