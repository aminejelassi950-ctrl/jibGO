import { json, parse, respond, reply } from "@/lib/api";
import { requireRole } from "@/modules/authorization/server";
import { roleChange, userId } from "@/modules/admin/schema";
import { changeRole } from "@/modules/admin/service";

export function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return respond(async () => {
    const actor = await requireRole("ADMIN");
    const change = await json(request, roleChange);
    return reply(await changeRole(actor.id, parse(userId, (await params).id), change));
  });
}
