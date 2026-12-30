import { json, reply, respond } from "@/lib/api";
import { requireMerchant } from "@/modules/authorization/server";
import { menuCommand } from "@/modules/merchant/schema";
import { changeMenu, merchantMenu } from "@/modules/merchant/service";

export function GET() {
  return respond(async () => reply(await merchantMenu((await requireMerchant()).id)));
}
export function POST(request: Request) {
  return respond(async () => {
    const user = await requireMerchant();
    return reply(await changeMenu(user.id, await json(request, menuCommand, 8_500_000)));
  });
}
