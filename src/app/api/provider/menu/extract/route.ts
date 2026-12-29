import { localeFromCookieHeader } from "@/modules/i18n/locale";
import { json, reply, respond } from "@/lib/api";
import { requireRole } from "@/modules/authorization/server";
import { extractMenu, imagePagesSchema } from "@/modules/merchant/ai";
export const maxDuration = 120;
export function POST(request:Request) {
  return respond(async()=>{const user=await requireRole("PROVIDER");const input=await json(request,imagePagesSchema,5_700_000);return reply(await extractMenu(user.id,input.pages,localeFromCookieHeader(request.headers.get("cookie"))));});
}
