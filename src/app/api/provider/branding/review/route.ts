import { json,reply,respond } from "@/lib/api";
import { requireMerchant } from "@/modules/authorization/server";
import { localeFromCookieHeader } from "@/modules/i18n/locale";
import { brandingReviewSchema } from "@/modules/merchant/branding-schema";
import { reviewBranding } from "@/modules/merchant/branding-ai";
export const maxDuration=120;
export function POST(request:Request){
  return respond(async()=>{
    const user=await requireMerchant();
    return reply(await reviewBranding(user.id,await json(request,brandingReviewSchema,900000),localeFromCookieHeader(request.headers.get("cookie"))));
  });
}
