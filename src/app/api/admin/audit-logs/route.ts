import { type NextRequest } from "next/server";
import { parse, respond, reply } from "@/lib/api";
import { requireRole } from "@/modules/authorization/server";
import { paginationSchema } from "@/modules/admin/schema";
import { listAudit } from "@/modules/admin/service";

export function GET(request: NextRequest) {
  return respond(async () => {
    await requireRole("ADMIN");
    return reply(await listAudit(parse(paginationSchema, Object.fromEntries(request.nextUrl.searchParams))));
  });
}
