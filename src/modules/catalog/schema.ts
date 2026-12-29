import { z } from "zod";
import { locationSchema } from "@/modules/location/schema";

export const storeTypeSchema = z.enum(["RESTAURANT", "GROCERY"]);
export const storeSlugSchema = z.string().max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const storeTypeLabels = { RESTAURANT: "Restaurant", GROCERY: "Épicerie" } as const;
export const drinkCategory = "Boissons";
export const maxSellingPriceMillimes = 10_000_000;
export const maxSelectedSupplements = 12;
const millimes = z.number().int().min(0).max(maxSellingPriceMillimes);
export const catalogImage = z.string().max(240).regex(/^\/catalog\/(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.(?:webp|png|jpe?g)$/);
export const productImage = z.union([catalogImage, z.string().regex(/^\/api\/catalog\/photo\/c[a-z0-9]+\?v=[a-f0-9-]{36}$/)]);
const priceSchema = z.strictObject({
  storePriceMillimes: millimes.nullable().optional(),
  commissionMillimes: millimes.optional(),
  sellingPriceMillimes: millimes.optional(),
}).transform((input, ctx) => {
  const storePrice = input.storePriceMillimes;
  const commission = input.commissionMillimes;
  const suppliedSalePrice = input.sellingPriceMillimes;
  if (commission !== undefined && storePrice == null) {
    ctx.addIssue({ code: "custom", message: "A commission amount requires a store price." });
    return z.NEVER;
  }
  const calculatedSalePrice = commission !== undefined && storePrice != null ? storePrice + commission : undefined;
  const salePrice = suppliedSalePrice ?? calculatedSalePrice;
  if (salePrice === undefined || salePrice <= 0 || salePrice > maxSellingPriceMillimes || salePrice < (storePrice ?? 0)) {
    ctx.addIssue({ code: "custom", message: "Supply a valid selling price or a store price plus commission." });
    return z.NEVER;
  }
  if (suppliedSalePrice !== undefined && calculatedSalePrice !== undefined && suppliedSalePrice !== calculatedSalePrice) {
    ctx.addIssue({ code: "custom", message: "Selling price must equal store price plus commission." });
    return z.NEVER;
  }
  return { storePriceMillimes: storePrice, sellingPriceMillimes: salePrice };
});

const text = z.string().trim().min(1);
export const harissaLevelSchema = z.number().int().min(0).max(100);
export const ingredientListSchema = z.array(text.max(120)).max(30)
  .refine((ingredients) => new Set(ingredients).size === ingredients.length, "Duplicate ingredient.");
const supplementImport = z.strictObject({
  slug: storeSlugSchema,
  name: text.max(120),
  price: priceSchema,
});
const productImport = z.strictObject({
  slug: storeSlugSchema,
  name: text.max(120),
  category: text.max(80),
  description: text.max(1_000).nullable().optional(),
  ingredients: ingredientListSchema.optional(),
  harissaDefault: harissaLevelSchema.nullable().optional(),
  supplementSlugs: z.array(storeSlugSchema).max(30).optional(),
  image: catalogImage.nullable().optional(),
  available: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(10_000).optional(),
  price: priceSchema,
});

export const catalogImportSchema = z.strictObject({
  slug: storeSlugSchema,
  name: text.max(120),
  type: storeTypeSchema,
  description: text.max(1_000).nullable().optional(),
  phone: z.e164().nullable().optional(),
  address: text.max(300).nullable().optional(),
  location: locationSchema.nullable().optional(),
  logo: catalogImage.nullable().optional(),
  cover: catalogImage.nullable().optional(),
  published: z.boolean().optional(),
  supplements: z.array(supplementImport).max(30).optional(),
  products: z.array(productImport).max(1_000),
}).superRefine(({ products, supplements }, ctx) => {
  const supplementSlugs = new Set(supplements?.map(({ slug }) => slug));
  if (supplements && supplementSlugs.size !== supplements.length) {
    ctx.addIssue({ code: "custom", path: ["supplements"], message: "Duplicate supplement slug." });
  }
  const used = new Set<string>();
  products.forEach(({ slug, supplementSlugs: selection }, index) => {
    if (used.has(slug)) ctx.addIssue({ code: "custom", path: ["products", index, "slug"], message: "Duplicate product slug." });
    used.add(slug);
    if (selection && (new Set(selection).size !== selection.length || selection.some((slug) => !supplementSlugs.has(slug)))) {
      ctx.addIssue({ code: "custom", path: ["products", index, "supplementSlugs"], message: "Use unique slugs from the store supplements." });
    }
  });
});
