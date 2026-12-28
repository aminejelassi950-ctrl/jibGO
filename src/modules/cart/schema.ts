import { z } from "zod";
import { harissaLevelSchema, ingredientListSchema, maxSelectedSupplements, storeSlugSchema } from "@/modules/catalog/schema";

export const maxCartLines = 40;
export const maxLineQuantity = 50;
const customizationSchema = z.strictObject({
  harissaLevel: harissaLevelSchema.optional(),
  removedIngredients: ingredientListSchema.optional(),
  supplementSlugs: z.array(storeSlugSchema).max(maxSelectedSupplements)
    .refine((slugs) => new Set(slugs).size === slugs.length, "Un supplément ne peut être ajouté qu’une fois.")
    .optional(),
});
export type CartCustomization = z.output<typeof customizationSchema>;

export const cartLineSchema = z.strictObject({
  productId: z.cuid(),
  quantity: z.number().int().min(1).max(maxLineQuantity),
  customization: customizationSchema.optional(),
});

export function cartLineKey({ productId, customization }: Pick<z.output<typeof cartLineSchema>, "productId" | "customization">) {
  return JSON.stringify([
    productId,
    customization?.harissaLevel ?? null,
    customization?.removedIngredients?.toSorted() ?? [],
    customization?.supplementSlugs?.toSorted() ?? [],
  ]);
}

export const cartQuoteSchema = z.strictObject({
  storeId: z.cuid(),
  items: z.array(cartLineSchema).min(1).max(maxCartLines),
}).refine(({ items }) => new Set(items.map(cartLineKey)).size === items.length,
  "Chaque configuration doit apparaître une seule fois dans le panier.");

export type CartQuoteInput = z.output<typeof cartQuoteSchema>;
