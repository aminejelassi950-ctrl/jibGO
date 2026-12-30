import { brandingSaveSchema } from "./branding-schema";
import { z } from "zod";
import { ingredientListSchema, harissaLevelSchema, storeSlugSchema } from "@/modules/catalog/schema";

const label = z.string().trim().min(1).max(120);
const category = label.max(80);
const id = z.cuid();
export const costSchema = z.number().int().min(1).max(9_900_000);
const supplement = z.strictObject({ slug: storeSlugSchema, name: label, storePriceMillimes: costSchema });
export const supplementsSchema = z.array(supplement).max(30).refine((items) => new Set(items.map((s) => s.slug)).size === items.length, "Suppléments en double.");
const options = {
  ingredients: ingredientListSchema,
  harissaDefault: harissaLevelSchema.nullable(),
  supplements: supplementsSchema,
};
export const photoSchema = z.string().max(165000).regex(/^[A-Za-z0-9+/]+={0,2}$/).nullable().optional();
export const productForm = z.strictObject({
  action: z.literal("saveProduct"), id: id.optional(), name: label, categoryId: id,
  description: z.string().trim().max(1000), cost: costSchema, available: z.boolean(),
  photo: photoSchema, ...options,
});
export const importedProduct = z.strictObject({ name: label, category, description: z.string().trim().max(1000), cost: costSchema,
  ingredients: ingredientListSchema, harissaDefault: harissaLevelSchema.nullable(), photo: photoSchema, imageGenerated: z.boolean() });
export const menuCommand = z.discriminatedUnion("action", [
  brandingSaveSchema,
  z.strictObject({ action: z.literal("createStore"), name: label }),
  z.strictObject({ action: z.literal("settings"), name: label, description: z.string().trim().max(1000),
    phone: z.e164(), address: z.string().trim().min(1).max(300),
    latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180), published: z.boolean() }),
  z.strictObject({ action: z.literal("saveCategory"), id: id.optional(), name: category }),
  z.strictObject({ action: z.literal("moveCategory"), id, direction: z.enum(["up","down"]) }),
  z.strictObject({ action: z.literal("saveTemplate"), id: id.optional(), name: label, ...options }),
  z.strictObject({ action: z.literal("applyTemplate"), categoryId: id, templateId: id }),
  productForm,
  z.strictObject({ action: z.literal("importProducts"), products: z.array(importedProduct).min(1).max(50) }),
  z.strictObject({ action: z.literal("availability"), id, available: z.boolean() }),
]);
export type MenuCommand = z.infer<typeof menuCommand>;
export type ProductForm = z.infer<typeof productForm>;
export type MenuSupplement = z.infer<typeof supplement>;
export const pricingSchema = z.strictObject({
  belowFour: z.number().int().min(0).max(100000), throughTen: z.number().int().min(0).max(100000),
  throughFifteen: z.number().int().min(0).max(100000), aboveFifteen: z.number().int().min(0).max(100000),
});
