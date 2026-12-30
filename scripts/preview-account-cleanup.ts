import { createHash } from "node:crypto";
import { z } from "zod";
import { db } from "@/lib/db";

// One-time operator maintenance, never exposed through HTTP.
// A short-lived request plus an atomic consumed marker prevents deleting a
// newly registered account on a later cold start.
const requestSchema=z.strictObject({email:z.email().max(254),nonce:z.uuid(),expiresAt:z.number().int()});
type Result =
  | { status:"disabled"|"invalid"|"processed"|"missing"|"deleted" }
  | { status:"blocked"; customerOrders:number; courierOrders:number; stores:number; admins:number };

export async function cleanupPreviewAccount(database:ReturnType<typeof db>,raw=process.env.JIBGO_PREVIEW_ACCOUNT_CLEANUP):Promise<Result>{
  if(!raw||process.env.JIBGO_PREVIEW!=="true"||process.env.MAIL_TRANSPORT!=="disabled")return {status:"disabled"};
  let request:z.infer<typeof requestSchema>;
  try{
    request=requestSchema.parse(JSON.parse(raw));
  }catch{return {status:"invalid"};}
  const now=Date.now();
  if(request.expiresAt<=now||request.expiresAt>now+30*60_000||request.email.toLowerCase()!==request.email)return {status:"invalid"};
  if(["restaurant@test.com","client@test.com","livreur@test.com","client@jibgo.test","livreur@jibgo.test"].includes(request.email))return {status:"invalid"};
  const key=createHash("sha256").update("preview-account-cleanup:"+request.nonce).digest("hex");
  return database.$transaction(async tx=>{
    if(await tx.rateLimit.findUnique({where:{key},select:{key:true}}))return {status:"processed"} as const;
    await tx.rateLimit.create({data:{key,hits:1,expiresAt:new Date(request.expiresAt+86400000)}});
    // Lock the exact user row so a concurrent order or store creation can't
    // turn an otherwise safe account deletion into a destructive cascade.
    const users=await tx.$queryRaw<{id:string}[]>`SELECT id FROM "User" WHERE email = ${request.email} FOR UPDATE`;
    if(users.length!==1)return {status:"missing"} as const;
    const {id}=users[0];
    const customerOrders=await tx.deliveryOrder.count({where:{userId:id}});
    const courierOrders=await tx.deliveryOrder.count({where:{courierId:id}});
    const stores=await tx.store.count({where:{ownerId:id}});
    const admins=await tx.userRole.count({where:{userId:id,role:"ADMIN"}});
    if(customerOrders||courierOrders||stores||admins)return {status:"blocked",customerOrders,courierOrders,stores,admins} as const;
    const result=await tx.user.deleteMany({where:{id,email:request.email}});
    if(result.count!==1||await tx.user.count({where:{email:request.email}})!==0)throw new Error("Account cleanup verification failed.");
    return {status:"deleted"} as const;
  },{isolationLevel:"Serializable",maxWait:15000,timeout:35000});
}

export async function runPreviewAccountCleanup(database:ReturnType<typeof db>){
  try{
    const result=await cleanupPreviewAccount(database);
    if(result.status!=="disabled")console.log("Preview account cleanup:",JSON.stringify(result));
  }catch{
    // Do not reveal private account details or interrupt normal app startup.
    console.warn("Preview account cleanup failed without confirmation.");
  }
}
