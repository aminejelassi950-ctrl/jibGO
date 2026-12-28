import { json, reply, respond } from "@/lib/api";
import { requireRole } from "@/modules/authorization/server";
import { deliveryOrderSchema } from "@/modules/orders/schema";
import { listCustomerOrders, placeOrder } from "@/modules/orders/service";

export function GET() {
  return respond(async () => {
    const user = await requireRole("CLIENT");
    return reply(await listCustomerOrders(user.id));
  });
}

export function POST(request: Request) {
  return respond(async () => {
    const user = await requireRole("CLIENT");
    const input = await json(request, deliveryOrderSchema, 768 * 1024);
    return reply(await placeOrder(user.id, input), 201);
  });
}
