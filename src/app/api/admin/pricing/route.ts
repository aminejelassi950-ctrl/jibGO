import { json, reply, respond } from "@/lib/api";
import { requireRole } from "@/modules/authorization/server";
import { pricingSchema } from "@/modules/merchant/schema";
import { updatePricing } from "@/modules/merchant/service";
export function POST(request: Request) {
  return respond(async () => reply(await updatePricing((await requireRole("ADMIN")).id, await json(request, pricingSchema))));
}
