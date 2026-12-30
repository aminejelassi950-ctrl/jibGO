import { json,reply,respond } from "@/lib/api";
import { requireMerchant } from "@/modules/authorization/server";
import { brandImproveSchema } from "@/modules/merchant/branding-schema";
import { improveBrandImage } from "@/modules/merchant/branding-ai";
export const maxDuration=120;
export function POST(request:Request){
  return respond(async()=>{
    const user=await requireMerchant();
    return reply({image:await improveBrandImage(user.id,await json(request,brandImproveSchema,450000))});
  });
}
