import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import type { storeTypeSchema } from "./schema";
import type { z } from "zod";

const storeCard = {
  id: true, slug: true, name: true, type: true, description: true, logo: true, cover: true,
} satisfies Prisma.StoreSelect;

const productCard = {
  id: true, name: true, description: true, category: true, image: true, sellingPriceMillimes: true,
  ingredients: true, harissaDefault: true,
  supplements: {
    select: { slug: true, name: true, sellingPriceMillimes: true },
    orderBy: [{ sortOrder: "asc" }, { slug: "asc" }],
  },
} satisfies Prisma.ProductSelect;

export type CatalogStore = Prisma.StoreGetPayload<{ select: typeof storeCard }>;
export type CatalogProduct = Prisma.ProductGetPayload<{ select: typeof productCard }>;

export function listStores(type?: z.output<typeof storeTypeSchema>) {
  return db().store.findMany({ where: { published: true, type }, select: storeCard, orderBy: [{ name: "asc" }, { id: "asc" }] });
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
