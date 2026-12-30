import { merchantMenu } from "@/modules/merchant/service";
import { conflict } from "@/lib/errors";
import { json, reply, respond } from "@/lib/api";
import { requireMerchant } from "@/modules/authorization/server";
import { generateFoodImage,imageGenerationSchema } from "@/modules/merchant/ai";
export const maxDuration = 120;
export function POST(request:Request) {
  return respond(async()=>{const user=await requireMerchant();const menu=await merchantMenu(user.id);if(!menu||menu.brandingRequired)throw conflict("Complétez la présentation et acceptez la commission avant publication.");const input=await json(request,imageGenerationSchema);return reply({image:await generateFoodImage(user.id,input)});});
}
