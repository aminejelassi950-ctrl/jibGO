import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { courierDayReport, shiftDay, tunisDate } from "@/modules/orders/earnings";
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

describe.skipIf(!url)("Courier delivery accounting", () => {
  it("only records completed deliveries, freezes the split, and excludes other couriers", async () => {
    const day = tunisDate();
    const order = await fixture("PICKED_UP");
    await db().deliveryOrder.update({ where: { id: order.id }, data: { restaurantCostMillimes: 7001n } });
    const before = await courierDayReport(rider, day);
    expect(before.orders.some((row) => row.id === order.id)).toBe(false);
    await expect(updateCourierOrder(other, order.id, "DELIVERED")).rejects.toMatchObject({ status: 403 });
    expect(await updateCourierOrder(rider, order.id, "DELIVERED", 10000)).toEqual({ status: "DELIVERED" });
    const stored = await db().deliveryOrder.findUniqueOrThrow({ where: { id: order.id } });
    expect(stored).toMatchObject({ restaurantCostMillimes: 7001n, courierCommissionMillimes: 1499n, restaurantCostReported: false, deliveredAt: expect.any(Date) });
    expect(await updateCourierOrder(rider, order.id, "DELIVERED")).toEqual({ status: "DELIVERED" });
    expect((await db().deliveryOrder.findUniqueOrThrow({ where: { id: order.id } })).deliveredAt).toEqual(stored.deliveredAt);
    const report = await courierDayReport(rider, tunisDate(stored.deliveredAt!));
    expect(report.orders.filter((row) => row.id === order.id)).toEqual([expect.objectContaining({ income: 3499, due: 2000, restaurant: 7001, cash: 12500 })]);
    expect((await courierDayReport(rider, shiftDay(day, -1))).orders.some((row) => row.id === order.id)).toBe(false);
    expect((await courierDayReport(other, day)).orders).toEqual([]);
    expect(await findCourierOrder(rider, order.id)).toMatchObject({ status: "DELIVERED", customer: null });
    await expect(cancelCustomerOrder(owner, order.id)).rejects.toMatchObject({ status: 409 });
  });

  it("requires a declared cost for older orders and refuses to complete an uncollected order", async () => {
    const uncollected = await fixture("ACCEPTED");
    await expect(updateCourierOrder(rider, uncollected.id, "DELIVERED", 8000)).rejects.toMatchObject({ status: 409 });
    const old = await fixture("PICKED_UP");
    await expect(updateCourierOrder(rider, old.id, "DELIVERED")).rejects.toMatchObject({ status: 409 });
    await expect(updateCourierOrder(rider, old.id, "DELIVERED", 10001)).rejects.toMatchObject({ status: 409 });
    expect(await updateCourierOrder(rider, old.id, "DELIVERED", 8000)).toEqual({ status: "DELIVERED" });
    expect(await db().deliveryOrder.findUniqueOrThrow({ where: { id: old.id } })).toMatchObject({ restaurantCostMillimes: 8000n, restaurantCostReported: true, courierCommissionMillimes: 1000n });
  });
});
