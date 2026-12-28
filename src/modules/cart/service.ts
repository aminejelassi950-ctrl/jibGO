import { db } from "@/lib/db";
import { conflict } from "@/lib/errors";
import type { CartQuoteInput } from "./schema";

export async function quoteCart({ storeId, items }: CartQuoteInput) {
  const store = await db().store.findFirst({
    where: { id: storeId, published: true },
    select: {
      products: {
        where: { id: { in: items.map(({ productId }) => productId) }, available: true },
        select: { id: true, name: true, sellingPriceMillimes: true },
      },
    },
  });
  if (!store || store.products.length !== items.length) {
    throw conflict("Votre panier doit contenir uniquement des produits disponibles du même commerce.");
  }
  const quantities = new Map(items.map(({ productId, quantity }) => [productId, quantity]));
  const lines = store.products.map(({ id, name, sellingPriceMillimes }) => {
    const quantity = quantities.get(id)!;
    return { productId: id, name, quantity, sellingPriceMillimes, subtotalMillimes: quantity * sellingPriceMillimes };
  });
  return { lines, subtotalMillimes: lines.reduce((sum, line) => sum + line.subtotalMillimes, 0) };
}

export type CartQuote = Awaited<ReturnType<typeof quoteCart>>;
