import { json, parse, reply, respond } from "@/lib/api";
import { requireRole } from "@/modules/authorization/server";
import { customerOrderUpdateSchema, orderIdSchema } from "@/modules/orders/schema";
import { cancelCustomerOrder } from "@/modules/orders/service";

export function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return respond(async () => {
    const user = await requireRole("CLIENT");
    const id = parse(orderIdSchema, (await params).id);
    await json(request, customerOrderUpdateSchema);
    return reply(await cancelCustomerOrder(user.id, id));
  });
}
