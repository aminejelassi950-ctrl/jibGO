import { json, parse, respond, reply } from "@/lib/api";
import { requireRole } from "@/modules/authorization/server";
import { statusChange, userId } from "@/modules/admin/schema";
import { changeStatus } from "@/modules/admin/service";

export function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return respond(async () => {
    const actor = await requireRole("ADMIN");
    const { status } = await json(request, statusChange);
    return reply(await changeStatus(actor.id, parse(userId, (await params).id), status));
  });
}
