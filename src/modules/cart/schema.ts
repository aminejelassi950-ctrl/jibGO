import { z } from "zod";

export const maxCartLines = 40;
export const maxLineQuantity = 50;
export const cartLineSchema = z.strictObject({
  productId: z.cuid(),
  quantity: z.number().int().min(1).max(maxLineQuantity),
});

export const cartQuoteSchema = z.strictObject({
  storeId: z.cuid(),
  items: z.array(cartLineSchema).min(1).max(maxCartLines),
}).refine(({ items }) => new Set(items.map(({ productId }) => productId)).size === items.length,
  "Chaque produit doit apparaître une seule fois dans le panier.");

export type CartQuoteInput = z.output<typeof cartQuoteSchema>;
