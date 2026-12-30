import { merchantMenu } from "@/modules/merchant/service";
import { conflict } from "@/lib/errors";
import { localeFromCookieHeader } from "@/modules/i18n/locale";
import { json, reply, respond } from "@/lib/api";
import { requireMerchant } from "@/modules/authorization/server";
import { extractMenu, imagePagesSchema } from "@/modules/merchant/ai";
export const maxDuration = 120;
export function POST(request:Request) {
  return respond(async()=>{const user=await requireMerchant();const menu=await merchantMenu(user.id);if(!menu||menu.brandingRequired)throw conflict("Complétez la présentation et acceptez la commission avant publication.");const input=await json(request,imagePagesSchema,5_700_000);return reply(await extractMenu(user.id,input.pages,localeFromCookieHeader(request.headers.get("cookie"))));});
}
