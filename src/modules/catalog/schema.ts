import { z } from "zod";

export const storeTypeSchema = z.enum(["RESTAURANT", "GROCERY"]);
export const storeSlugSchema = z.string().max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const storeTypeLabels = { RESTAURANT: "Restaurant", GROCERY: "Épicerie" } as const;
const millimes = z.number().int().min(0).max(10_000_000);
const catalogImage = z.string().max(240).regex(/^\/catalog\/(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.(?:webp|png|jpe?g)$/);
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
  if (salePrice === undefined || salePrice <= 0 || salePrice > 10_000_000 || salePrice < (storePrice ?? 0)) {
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
const productImport = z.strictObject({
  slug: storeSlugSchema,
  name: text.max(120),
  category: text.max(80),
  description: text.max(1_000).nullable().optional(),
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
  logo: catalogImage.nullable().optional(),
  cover: catalogImage.nullable().optional(),
  published: z.boolean().optional(),
  products: z.array(productImport).max(1_000),
}).superRefine(({ products }, ctx) => {
  const used = new Set<string>();
  products.forEach(({ slug }, index) => {
    if (used.has(slug)) ctx.addIssue({ code: "custom", path: ["products", index, "slug"], message: "Duplicate product slug." });
    used.add(slug);
  });
});
