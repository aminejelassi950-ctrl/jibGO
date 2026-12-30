import { db } from "@/lib/db";
import { currentUser } from "@/modules/authorization/server";
import { canManageRestaurant } from "@/modules/authorization/policy";
import { z } from "zod";

export async function GET(_request:Request,{params}:{params:Promise<{id:string;kind:string}>}){
  const {id,kind}=await params;
  if(!z.cuid().safeParse(id).success||!["logo","cover"].includes(kind))return new Response(null,{status:404});
  const store=await db().store.findUnique({where:{id},select:{published:true,ownerId:true,logoPhoto:true,coverPhoto:true}});
  const bytes=kind==="logo"?store?.logoPhoto:store?.coverPhoto;
  if(!store||!bytes)return new Response(null,{status:404});
  if(!store.published){
    const user=await currentUser();
    if(!user||!canManageRestaurant(user)||user.id!==store.ownerId)return new Response(null,{status:404});
  }
  return new Response(new Uint8Array(bytes),{headers:{"Content-Type":"image/webp","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
}
