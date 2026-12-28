import { reply, respond } from "@/lib/api";
import { requireRole } from "@/modules/authorization/server";
import { listCourierOrders } from "@/modules/orders/service";

export function GET() {
  return respond(async () => {
    const courier = await requireRole("LIVREUR");
    return reply(await listCourierOrders(courier.id));
  });
}
