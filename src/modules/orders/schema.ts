import { z } from "zod";
import { cartQuoteSchema } from "@/modules/cart/schema";
import { productImage } from "@/modules/catalog/schema";
import { locationSchema } from "@/modules/location/schema";
import { phoneField } from "@/modules/users/schema";

export const deliveryOrderSchema = cartQuoteSchema.safeExtend({
  requestId: z.uuid(),
  phone: phoneField,
  location: locationSchema,
  expectedTotalMillimes: z.number().int().positive(),
});

export type DeliveryOrderInput = z.output<typeof deliveryOrderSchema>;

export const orderIdSchema = z.cuid();
export const customerOrderUpdateSchema = z.strictObject({ status: z.literal("CANCELLED") });
export const courierOrderUpdateSchema = z.discriminatedUnion("status", [
  z.strictObject({ status: z.literal("ACCEPTED") }),
  z.strictObject({ status: z.literal("PICKED_UP") }),
  z.strictObject({ status: z.literal("DELIVERED"), restaurantCostMillimes: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).optional() }),
]);
export type CourierOrderUpdate = z.output<typeof courierOrderUpdateSchema>["status"];

export const orderedItemsSchema = z.array(z.object({
  productId: z.string(),
  name: z.string(),
  quantity: z.number().int().positive(),
  sellingPriceMillimes: z.number().int().positive(),
  image: productImage.nullish(),
  ingredients: z.array(z.string()).optional(),
  harissaLevel: z.number().nullable(),
  removedIngredients: z.array(z.string()),
  supplementNames: z.array(z.string()),
  supplements: z.array(z.object({
    name: z.string(),
    sellingPriceMillimes: z.number().int().positive(),
  })).optional(),
}));
