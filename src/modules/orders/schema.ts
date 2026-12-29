import { z } from "zod";
import { cartQuoteSchema } from "@/modules/cart/schema";
import { catalogImage } from "@/modules/catalog/schema";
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
export const courierOrderUpdateSchema = z.strictObject({ status: z.enum(["ACCEPTED", "PICKED_UP"]) });
export type CourierOrderUpdate = z.output<typeof courierOrderUpdateSchema>["status"];

export const orderedItemsSchema = z.array(z.object({
  productId: z.string(),
  name: z.string(),
  quantity: z.number().int().positive(),
  sellingPriceMillimes: z.number().int().positive(),
  image: catalogImage.nullish(),
  ingredients: z.array(z.string()).optional(),
  harissaLevel: z.number().nullable(),
  removedIngredients: z.array(z.string()),
  supplementNames: z.array(z.string()),
  supplements: z.array(z.object({
    name: z.string(),
    sellingPriceMillimes: z.number().int().positive(),
  })).optional(),
}));
