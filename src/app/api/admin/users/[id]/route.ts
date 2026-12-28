import { parse, respond, reply } from "@/lib/api";
import { requireRole } from "@/modules/authorization/server";
import { userId } from "@/modules/admin/schema";
import { userDetails } from "@/modules/admin/service";

export function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  return respond(async () => {
    await requireRole("ADMIN");
    return reply(await userDetails(parse(userId, (await params).id)));
  });
}
