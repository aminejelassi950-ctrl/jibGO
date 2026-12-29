import { json, reply, respond } from "@/lib/api";
import { requireRole } from "@/modules/authorization/server";
import { generateFoodImage,imageGenerationSchema } from "@/modules/merchant/ai";
export const maxDuration = 120;
export function POST(request:Request) {
  return respond(async()=>{const user=await requireRole("PROVIDER");const input=await json(request,imageGenerationSchema);return reply({image:await generateFoodImage(user.id,input)});});
}
