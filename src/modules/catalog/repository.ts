import type { LocationPoint } from "@/modules/location/schema";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import type { storeTypeSchema } from "./schema";
import type { z } from "zod";

const storeCard = {
  id: true, slug: true, name: true, type: true, description: true, logo: true, cover: true,
} satisfies Prisma.StoreSelect;

const productCard = {
  id: true, name: true, description: true, category: true, image: true, sellingPriceMillimes: true,
  ingredients: true, harissaDefault: true, imageGenerated: true,
  supplements: {
    select: { slug: true, name: true, sellingPriceMillimes: true },
    orderBy: [{ sortOrder: "asc" }, { slug: "asc" }],
  },
} satisfies Prisma.ProductSelect;

export type CatalogStore = Prisma.StoreGetPayload<{ select: typeof storeCard }>;
export type CatalogProduct = Prisma.ProductGetPayload<{ select: typeof productCard }>;

export async function listStores(type?: z.output<typeof storeTypeSchema>, point?: LocationPoint | null): Promise<CatalogStore[]> {
  const where = { published: true, type };
  const orderBy = [{ name: "asc" as const }, { id: "asc" as const }];
  if (!point) return db().store.findMany({ where, select: storeCard, orderBy });
  const stores = await db().store.findMany({ where, select: { ...storeCard, latitude: true, longitude: true }, orderBy });
  const radians = (n: number) => n * Math.PI / 180;
  const distance = (store: typeof stores[number]) => {
    if (store.latitude === null || store.longitude === null) return Infinity;
    return Math.sin(radians(store.latitude - point.lat) / 2) ** 2
      + Math.cos(radians(point.lat)) * Math.cos(radians(store.latitude)) * Math.sin(radians(store.longitude - point.lng) / 2) ** 2;
  };
  // Sort by proximity without sending private pickup coordinates to customers.
  return stores.sort((a, b) => distance(a) - distance(b)).map(({ id, slug, name, type, description, logo, cover }) => ({ id, slug, name, type, description, logo, cover }));
}

export function findStore(slug: string) {
  return db().store.findFirst({
    where: { slug, published: true },
    select: {
      ...storeCard,
      phone: true, address: true, latitude: true, longitude: true,
      products: {
        where: { available: true },
        select: productCard,
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }, { id: "asc" }],
      },
    },
  });
}
