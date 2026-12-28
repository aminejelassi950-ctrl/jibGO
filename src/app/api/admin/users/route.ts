import { type NextRequest } from "next/server";
import { parse, respond, reply } from "@/lib/api";
import { requireRole } from "@/modules/authorization/server";
import { userFilters } from "@/modules/admin/schema";
import { listUsers } from "@/modules/admin/service";

export function GET(request: NextRequest) {
  return respond(async () => {
    await requireRole("ADMIN");
    return reply(await listUsers(parse(userFilters, Object.fromEntries(request.nextUrl.searchParams))));
  });
}
