import { json, parse, reply, respond } from "@/lib/api";
import { requireRole } from "@/modules/authorization/server";
import { courierOrderUpdateSchema, orderIdSchema } from "@/modules/orders/schema";
import { updateCourierOrder } from "@/modules/orders/service";

export function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return respond(async () => {
    const courier = await requireRole("LIVREUR");
    const id = parse(orderIdSchema, (await params).id);
    const input = await json(request, courierOrderUpdateSchema);
    return reply(await updateCourierOrder(courier.id, id, input.status, input.status === "DELIVERED" ? input.restaurantCostMillimes : undefined));
  });
}
