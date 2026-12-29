import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { conflict, forbidden } from "@/lib/errors";
import { hasRole } from "@/modules/authorization/policy";
import { quoteCartWithCosts } from "@/modules/cart/service";
import { catalogImage } from "@/modules/catalog/schema";
import { profileDto } from "@/modules/users/dto";
import { lockUser, profileSelect } from "@/modules/users/repository";
import { orderedItemsSchema, type CourierOrderUpdate, type DeliveryOrderInput } from "./schema";

const cardSelect = {
  id: true, storeName: true, status: true, totalMillimes: true, createdAt: true,
  store: { select: { logo: true } },
} satisfies Prisma.DeliveryOrderSelect;
const recentFirst = [{ createdAt: "desc" }, { id: "desc" }] satisfies Prisma.DeliveryOrderOrderByWithRelationInput[];

function orderCard(order: Prisma.DeliveryOrderGetPayload<{ select: typeof cardSelect }>) {
  return {
    id: order.id, storeName: order.storeName, status: order.status, store: { logo: order.store.logo },
    totalMillimes: Number(order.totalMillimes),
    createdAt: order.createdAt.toISOString(),
  };
}

export type OrderCard = ReturnType<typeof orderCard>;

export function placeOrder(userId: string, input: DeliveryOrderInput) {
  return db().$transaction(async (tx) => {
    await lockUser(tx, userId);
    const user = await tx.user.findUnique({ where: { id: userId }, select: profileSelect });
    if (!user || !hasRole(profileDto(user), "CLIENT")) throw forbidden();

    const existing = await tx.deliveryOrder.findUnique({
      where: { userId_requestId: { userId, requestId: input.requestId } },
      select: { id: true, storeId: true },
    });
    if (existing) {
      if (existing.storeId !== input.storeId) throw conflict("Cette commande concerne un autre commerce.");
      return { id: existing.id };
    }

    const quote = await quoteCartWithCosts(input, tx);
    if (quote.totalMillimes !== input.expectedTotalMillimes) {
      throw conflict("Le prix du panier a changé. Vérifiez le nouveau total avant de confirmer.");
    }

    return tx.deliveryOrder.create({
      data: {
        userId, storeId: input.storeId, requestId: input.requestId, storeName: quote.storeName,
        phone: input.phone, latitude: input.location.lat, longitude: input.location.lng,
        items: quote.lines.map(({ productId, name, image, quantity, sellingPriceMillimes, ingredients, harissaLevel, removedIngredients, supplementNames, supplements }) => ({
          productId, name, image, quantity, sellingPriceMillimes, ingredients, harissaLevel, removedIngredients, supplementNames, supplements,
        })),
        subtotalMillimes: BigInt(quote.subtotalMillimes),
        restaurantCostMillimes: quote.restaurantCostMillimes === null ? null : BigInt(quote.restaurantCostMillimes),
        serviceFeeMillimes: quote.serviceFeeMillimes, deliveryFeeMillimes: quote.deliveryFeeMillimes,
        totalMillimes: BigInt(quote.totalMillimes),
      },
      select: { id: true },
    });
  });
}

export function findOrderReceipt(userId: string, id: string) {
  return db().deliveryOrder.findFirst({
    where: { id, userId },
    select: { id: true, storeName: true, status: true, phone: true, latitude: true, longitude: true, totalMillimes: true, createdAt: true },
  });
}

export async function listCustomerOrders(userId: string) {
  const orders = await db().deliveryOrder.findMany({ where: { userId }, select: cardSelect, orderBy: recentFirst });
  return orders.map(orderCard);
}

export function cancelCustomerOrder(userId: string, id: string) {
  return db().$transaction(async (tx) => {
    await lockUser(tx, userId);
    const user = await tx.user.findUnique({ where: { id: userId }, select: profileSelect });
    if (!user || !hasRole(profileDto(user), "CLIENT")) throw forbidden();

    // Status and ownership are checked atomically against a concurrent courier pickup.
    const changed = await tx.deliveryOrder.updateMany({
      where: { id, userId, status: { in: ["PENDING", "ACCEPTED"] }, pickedUpAt: null },
      data: { status: "CANCELLED", cancelledAt: new Date() },
    });
    if (changed.count) return { status: "CANCELLED" as const };

    const existing = await tx.deliveryOrder.findFirst({ where: { id, userId }, select: { status: true } });
    if (!existing) throw forbidden();
    if (existing.status === "CANCELLED") return { status: "CANCELLED" as const };
    throw conflict("La commande a déjà été récupérée et ne peut plus être annulée.");
  });
}

function courierScope(courierId: string): Prisma.DeliveryOrderWhereInput {
  return { OR: [{ status: "PENDING", courierId: null }, { courierId }] };
}

export async function listCourierOrders(courierId: string) {
  const orders = await db().deliveryOrder.findMany({
    where: courierScope(courierId),
    select: { ...cardSelect, store: { select: { logo: true, address: true } } },
    orderBy: recentFirst,
  });
  return orders.map((order) => ({ ...orderCard(order), pickupAddress: order.store.address }));
}

export type CourierOrderCard = Awaited<ReturnType<typeof listCourierOrders>>[number];

export async function findCourierOrder(courierId: string, id: string) {
  const order = await db().deliveryOrder.findFirst({
    where: { id, ...courierScope(courierId) },
    select: {
      ...cardSelect, courierId: true, items: true, phone: true, latitude: true, longitude: true,
      storeId: true, acceptedAt: true, pickedUpAt: true, deliveredAt: true,
      restaurantCostMillimes: true, restaurantCostReported: true, courierCommissionMillimes: true,
      subtotalMillimes: true, serviceFeeMillimes: true, deliveryFeeMillimes: true,
      store: { select: { name: true, logo: true, address: true, phone: true, latitude: true, longitude: true } },
    },
  });
  if (!order) return null;
  const items = orderedItemsSchema.safeParse(order.items).data ?? [];
  const missingDetails = new Set(items.filter((item) => !item.image || item.ingredients === undefined).map(({ productId }) => productId));
  const catalogue = missingDetails.size ? await db().product.findMany({
    where: { storeId: order.storeId, id: { in: [...missingDetails] } },
    select: { id: true, image: true, ingredients: true },
  }) : [];
  const byId = new Map(catalogue.map((product) => [product.id, product]));

  return {
    ...orderCard(order),
    pickup: order.store,
    acceptedAt: order.acceptedAt,
    pickedUpAt: order.pickedUpAt,
    deliveredAt: order.deliveredAt,
    restaurantCostMillimes: order.courierId === courierId && order.restaurantCostMillimes !== null ? Number(order.restaurantCostMillimes) : null,
    restaurantCostReported: order.restaurantCostReported,
    courierCommissionMillimes: order.courierCommissionMillimes === null ? null : Number(order.courierCommissionMillimes),
    subtotalMillimes: Number(order.subtotalMillimes),
    serviceFeeMillimes: order.serviceFeeMillimes,
    deliveryFeeMillimes: order.deliveryFeeMillimes,
    items: items.map((item) => {
      const product = byId.get(item.productId);
      return {
        ...item,
        image: item.image ?? catalogImage.safeParse(product?.image).data ?? null,
        menuIngredients: item.ingredients === undefined
          ? product?.ingredients.filter((ingredient) => !item.removedIngredients.includes(ingredient))
          : undefined,
      };
    }),
    customer: order.courierId === courierId && ["ACCEPTED", "PICKED_UP"].includes(order.status) ? { phone: order.phone, lat: order.latitude, lng: order.longitude } : null,
  };
}

export type CourierOrder = NonNullable<Awaited<ReturnType<typeof findCourierOrder>>>;

export function updateCourierOrder(courierId: string, id: string, status: CourierOrderUpdate, reportedCostMillimes?: number) {
  return db().$transaction(async (tx) => {
    await lockUser(tx, courierId);
    const user = await tx.user.findUnique({ where: { id: courierId }, select: profileSelect });
    if (!user || !hasRole(profileDto(user), "LIVREUR")) throw forbidden();

    if (status === "DELIVERED") {
      const order = await tx.deliveryOrder.findFirst({
        where: { id, courierId },
        select: { status: true, subtotalMillimes: true, restaurantCostMillimes: true },
      });
      if (!order || (order.status !== "PICKED_UP" && order.status !== "DELIVERED")) {
        throw conflict("Vous devez récupérer cette commande avant de confirmer sa livraison.");
      }
      if (order.status === "DELIVERED") return { status: order.status };
      if (order.restaurantCostMillimes === null && (reportedCostMillimes === undefined ||
          !Number.isSafeInteger(reportedCostMillimes) || reportedCostMillimes < 0 ||
          BigInt(reportedCostMillimes) > order.subtotalMillimes)) {
        throw conflict("Indiquez le montant payé au commerce, compris entre zéro et le sous-total.");
      }
      const restaurantCost = order.restaurantCostMillimes ?? BigInt(reportedCostMillimes!);
      const courierCommission = (order.subtotalMillimes - restaurantCost) / 2n;
      const delivered = await tx.deliveryOrder.updateMany({
        where: { id, courierId, status: "PICKED_UP" },
        data: { status, deliveredAt: new Date(), restaurantCostMillimes: restaurantCost,
          restaurantCostReported: order.restaurantCostMillimes === null, courierCommissionMillimes: courierCommission },
      });
      if (delivered.count) return { status };
      throw conflict("Cette commande ne peut plus être livrée.");
    }

    const changed = status === "ACCEPTED"
      ? await tx.deliveryOrder.updateMany({
        where: { id, status: "PENDING", courierId: null },
        data: { status, courierId, acceptedAt: new Date() },
      })
      : await tx.deliveryOrder.updateMany({
        where: { id, status: "ACCEPTED", courierId },
        data: { status, pickedUpAt: new Date() },
      });
    if (changed.count) return { status };

    const assigned = await tx.deliveryOrder.findFirst({ where: { id, courierId }, select: { status: true } });
    if (assigned && assigned.status !== "CANCELLED" && (status === "ACCEPTED" || (assigned.status === "PICKED_UP" || assigned.status === "DELIVERED"))) return assigned;
    if (assigned?.status === "CANCELLED") throw conflict("Cette commande a été annulée par le client.");
    throw conflict(status === "ACCEPTED" ? "Cette commande n’est plus disponible." : "Vous devez accepter cette commande avant le retrait.");
  });
}
