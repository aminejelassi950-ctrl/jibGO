import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import type { DeliveryOrderStatus } from "@/generated/prisma/client";
import { cancelCustomerOrder, findCourierOrder, listCourierOrders, listCustomerOrders, updateCourierOrder } from "@/modules/orders/service";

const url = process.env.TEST_DATABASE_URL;
const run = randomUUID();
const owner = `cancel-owner-${run}`;
const other = `cancel-other-${run}`;
const rider = `cancel-rider-${run}`;
const storeId = `cancel-store-${run}`;

beforeAll(async () => {
  if (!url) return;
  if (!new URL(url).pathname.endsWith("_test")) throw new Error("TEST_DATABASE_URL must end with _test");
  Object.assign(process.env, {
    DATABASE_URL: url, AUTH_URL: "http://localhost:3107", APP_ENV: "local",
    AUTH_SECRET: randomUUID(), MAIL_TRANSPORT: "file", MAIL_FROM: "mail@jibgo.test",
    AUTH_GOOGLE_ID: "", AUTH_GOOGLE_SECRET: "",
  });
  const now = new Date();
  for (const id of [owner, other, rider]) {
    await db().user.create({ data: {
      id, email: `${id}@jibgo.test`, firstName: "Test", lastName: "Order", phone: "+21620000000",
      emailVerified: now, termsAcceptedAt: now, privacyAcceptedAt: now,
      roles: { create: [{ role: id === rider ? "LIVREUR" : "CLIENT", approval: "APPROVED" }] },
    } });
  }
  await db().store.create({ data: { id: storeId, slug: storeId, name: "Restaurant de test", type: "RESTAURANT", published: true } });
});

afterAll(async () => {
  if (!url) return;
  const database = db();
  await database.deliveryOrder.deleteMany({ where: { storeId } });
  await database.store.deleteMany({ where: { id: storeId } });
  await database.user.deleteMany({ where: { id: { in: [owner, other, rider] } } });
  await database.$disconnect();
});

async function fixture(status: DeliveryOrderStatus = "PENDING") {
  const now = new Date();
  return db().deliveryOrder.create({ data: {
    userId: owner, storeId, storeName: "Restaurant de test", requestId: randomUUID(),
    phone: "+21620000000", latitude: 36.8, longitude: 10.2, items: [],
    subtotalMillimes: 10000n, serviceFeeMillimes: 500, deliveryFeeMillimes: 2000, totalMillimes: 12500n,
    status,
    ...(status !== "PENDING" ? { courierId: rider, acceptedAt: now } : {}),
    ...(status === "PICKED_UP" ? { pickedUpAt: now } : {}),
  } });
}

describe.skipIf(!url)("Customer order cancellation", () => {
  it("cancels an unassigned order, keeps it in history and removes it from available orders", async () => {
    const order = await fixture();
    expect(await cancelCustomerOrder(owner, order.id)).toEqual({ status: "CANCELLED" });
    const cancelled = await db().deliveryOrder.findUniqueOrThrow({ where: { id: order.id } });
    expect(cancelled).toMatchObject({ status: "CANCELLED", cancelledAt: expect.any(Date), totalMillimes: order.totalMillimes, courierId: null });
    expect(await listCustomerOrders(owner)).toContainEqual(expect.objectContaining({ id: order.id, status: "CANCELLED" }));
    expect(await listCourierOrders(rider)).not.toContainEqual(expect.objectContaining({ id: order.id }));
    await expect(updateCourierOrder(rider, order.id, "ACCEPTED")).rejects.toMatchObject({ status: 409 });
    expect(await cancelCustomerOrder(owner, order.id)).toEqual({ status: "CANCELLED" });
    expect((await db().deliveryOrder.findUniqueOrThrow({ where: { id: order.id } })).cancelledAt).toEqual(cancelled.cancelledAt);
  });

  it("lets the owner cancel an accepted order while showing cancellation to the assigned rider", async () => {
    const order = await fixture("ACCEPTED");
    expect(await cancelCustomerOrder(owner, order.id)).toEqual({ status: "CANCELLED" });
    expect(await listCourierOrders(rider)).toContainEqual(expect.objectContaining({ id: order.id, status: "CANCELLED" }));
    expect(await findCourierOrder(rider, order.id)).toMatchObject({ status: "CANCELLED", customer: null });
    for (const next of ["ACCEPTED", "PICKED_UP"] as const) {
      await expect(updateCourierOrder(rider, order.id, next)).rejects.toMatchObject({ status: 409 });
    }
  });

  it("rejects another customer's cancellation and a cancellation after pickup", async () => {
    const pending = await fixture();
    await expect(cancelCustomerOrder(other, pending.id)).rejects.toMatchObject({ status: 403 });
    await expect(cancelCustomerOrder(rider, pending.id)).rejects.toMatchObject({ status: 403 });
    expect((await db().deliveryOrder.findUniqueOrThrow({ where: { id: pending.id } })).status).toBe("PENDING");
    const pickedUp = await fixture("PICKED_UP");
    await expect(cancelCustomerOrder(owner, pickedUp.id)).rejects.toMatchObject({ status: 409 });
    expect((await db().deliveryOrder.findUniqueOrThrow({ where: { id: pickedUp.id } })).status).toBe("PICKED_UP");
  });

  it("allows only one of concurrent cancellation and pickup to win", async () => {
    const order = await fixture("ACCEPTED");
    const outcomes = await Promise.allSettled([
      cancelCustomerOrder(owner, order.id),
      updateCourierOrder(rider, order.id, "PICKED_UP"),
    ]);
    expect(outcomes.filter(({ status }) => status === "fulfilled")).toHaveLength(1);
    const stored = await db().deliveryOrder.findUniqueOrThrow({ where: { id: order.id } });
    expect(["CANCELLED", "PICKED_UP"]).toContain(stored.status);
    expect(Boolean(stored.cancelledAt)).not.toBe(Boolean(stored.pickedUpAt));
  });
});
