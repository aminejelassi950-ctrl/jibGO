import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { conflict } from "@/lib/errors";
import { cartLineKey, type CartQuoteInput } from "./schema";

const serviceFeeMillimes = 1_500;
const deliveryFeeMillimes = 2_000;

export async function quoteCartWithCosts({ storeId, items }: CartQuoteInput, reader: Pick<Prisma.TransactionClient, "store"> = db()) {
  const productIds = [...new Set(items.map(({ productId }) => productId))];
  const store = await reader.store.findFirst({
    where: { id: storeId, published: true },
    select: {
      name: true,
      products: {
        where: { id: { in: productIds }, available: true },
        select: {
          id: true, name: true, image: true, storePriceMillimes: true, sellingPriceMillimes: true, ingredients: true, harissaDefault: true,
          supplements: { select: { slug: true, name: true, storePriceMillimes: true, sellingPriceMillimes: true } },
        },
      },
    },
  });
  if (!store || store.products.length !== productIds.length) {
    throw conflict("Votre panier doit contenir uniquement des produits disponibles du même commerce.");
  }
  const products = new Map(store.products.map((product) => [product.id, product]));
  const lines = items.map((item) => {
    const { productId, quantity, customization } = item;
    const product = products.get(productId)!;
    const { harissaLevel, removedIngredients = [], supplementSlugs = [] } = customization ?? {};
    const supplements = product.supplements.filter(({ slug }) => supplementSlugs.includes(slug));
    if (supplements.length !== supplementSlugs.length ||
        (harissaLevel !== undefined && product.harissaDefault === null) ||
        removedIngredients.some((ingredient) => !product.ingredients.includes(ingredient))) {
      throw conflict("Certaines options de votre panier ne sont plus disponibles.");
    }
    const sellingPriceMillimes = supplements.reduce((price, option) => price + option.sellingPriceMillimes, product.sellingPriceMillimes);
    const costs = [product.storePriceMillimes, ...supplements.map((option) => option.storePriceMillimes)];
    const storeCostMillimes = costs.every((cost) => cost !== null)
      ? quantity * costs.reduce<number>((sum, cost) => sum + (cost ?? 0), 0)
      : null;
    return {
      storeCostMillimes,
      productId, name: product.name, quantity, sellingPriceMillimes,
      image: product.image,
      ingredients: product.ingredients.filter((ingredient) => !removedIngredients.includes(ingredient)),
      lineKey: cartLineKey(item),
      harissaLevel: harissaLevel ?? product.harissaDefault,
      removedIngredients,
      supplementNames: supplements.map(({ name }) => name),
      supplements: supplements.map(({ name, sellingPriceMillimes }) => ({ name, sellingPriceMillimes })),
      subtotalMillimes: quantity * sellingPriceMillimes,
    };
  });
  const subtotalMillimes = lines.reduce((sum, line) => sum + line.subtotalMillimes, 0);
  const restaurantCostMillimes = lines.every((line) => line.storeCostMillimes !== null)
    ? lines.reduce((sum, line) => sum + (line.storeCostMillimes ?? 0), 0)
    : null;
  return {
    restaurantCostMillimes, storeName: store.name,
    lines: lines.map(({ storeCostMillimes: _cost, ...line }) => { void _cost; return line; }),
    subtotalMillimes, serviceFeeMillimes, deliveryFeeMillimes,
    totalMillimes: subtotalMillimes + serviceFeeMillimes + deliveryFeeMillimes,
  };
}

export async function quoteCart(input: CartQuoteInput, reader: Pick<Prisma.TransactionClient, "store"> = db()) {
  const { restaurantCostMillimes: _cost, ...quote } = await quoteCartWithCosts(input, reader);
  void _cost;
  return quote;
}

export type CartQuote = Awaited<ReturnType<typeof quoteCart>>;
