import { json, reply, respond } from "@/lib/api";
import { requireRole } from "@/modules/authorization/server";
import { menuCommand } from "@/modules/merchant/schema";
import { changeMenu, merchantMenu } from "@/modules/merchant/service";

export function GET() {
  return respond(async () => reply(await merchantMenu((await requireRole("PROVIDER")).id)));
}
export function POST(request: Request) {
  return respond(async () => {
    const user = await requireRole("PROVIDER");
    return reply(await changeMenu(user.id, await json(request, menuCommand, 8_500_000)));
  });
}
