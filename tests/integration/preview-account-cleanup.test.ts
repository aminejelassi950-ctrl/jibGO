import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { cleanupPreviewAccount } from "../../scripts/preview-account-cleanup";

const url=process.env.TEST_DATABASE_URL;
const emails:string[]=[];
const storeIds:string[]=[];
let previousPreview:string|undefined,previousMail:string|undefined;
function request(email:string,nonce=randomUUID()){return JSON.stringify({email,nonce,expiresAt:Date.now()+60000});}

beforeAll(async()=>{
  if(!url)return;
  if(!new URL(url).pathname.endsWith("_test"))throw new Error("Dedicated test database required");
  Object.assign(process.env,{DATABASE_URL:url,AUTH_URL:"http://localhost:3107",APP_ENV:"local",AUTH_SECRET:randomUUID(),MAIL_TRANSPORT:"file",MAIL_FROM:"mail@jibgo.test"});
  previousPreview=process.env.JIBGO_PREVIEW;previousMail=process.env.MAIL_TRANSPORT;
  await db().$connect();
  process.env.JIBGO_PREVIEW="true";process.env.MAIL_TRANSPORT="disabled";
});
afterAll(async()=>{
  if(!url)return;
  await db().deliveryOrder.deleteMany({where:{storeId:{in:storeIds}}});
  await db().store.deleteMany({where:{id:{in:storeIds}}});
  await db().user.deleteMany({where:{email:{in:emails}}});
  if(previousPreview===undefined)delete process.env.JIBGO_PREVIEW;else process.env.JIBGO_PREVIEW=previousPreview;
  if(previousMail===undefined)delete process.env.MAIL_TRANSPORT;else process.env.MAIL_TRANSPORT=previousMail;
  await db().$disconnect();
});
async function makeUser(role:"CLIENT"|"ADMIN"="CLIENT"){
  const email=randomUUID()+"@test.local";emails.push(email);
  return db().user.create({data:{email,firstName:"Preview",roles:{create:{role,approval:"APPROVED"}},clientProfile:{create:{}}}});
}
describe.skipIf(!url)("one-time preview account cleanup",()=>{
  it("deletes exactly one account and cascades its login/profile records; a replay never deletes a replacement",async()=>{
    const user=await makeUser(),other=await makeUser();
    await db().account.create({data:{userId:user.id,type:"oauth",provider:"google",providerAccountId:randomUUID()}});
    await db().userLocation.create({data:{userId:user.id,latitude:36.8,longitude:10.2}});
    const raw=request(user.email);
    expect(await cleanupPreviewAccount(db(),raw)).toEqual({status:"deleted"});
    expect(await db().user.findUnique({where:{email:user.email}})).toBeNull();
    expect(await db().account.count({where:{userId:user.id}})).toBe(0);
    expect(await db().userLocation.count({where:{userId:user.id}})).toBe(0);
    expect(await db().clientProfile.count({where:{userId:user.id}})).toBe(0);
    expect(await db().user.findUnique({where:{id:other.id}})).not.toBeNull();
    await db().user.create({data:{email:user.email}});
    expect(await cleanupPreviewAccount(db(),raw)).toEqual({status:"processed"});
    expect(await db().user.findUnique({where:{email:user.email}})).not.toBeNull();
  });
  it("refuses admin and owned-store deletion",async()=>{
    const admin=await makeUser("ADMIN"),owner=await makeUser();
    const store=await db().store.create({data:{slug:randomUUID(),name:"Fixture",type:"RESTAURANT",ownerId:owner.id}});storeIds.push(store.id);
    expect(await cleanupPreviewAccount(db(),request(admin.email))).toMatchObject({status:"blocked",admins:1});
    expect(await cleanupPreviewAccount(db(),request(owner.email))).toMatchObject({status:"blocked",stores:1});
    expect(await db().user.count({where:{id:{in:[admin.id,owner.id]}}})).toBe(2);
  });
  it("refuses to delete an account with an order",async()=>{
    const user=await makeUser();
    const store=await db().store.create({data:{slug:randomUUID(),name:"Fixture order",type:"RESTAURANT"}});storeIds.push(store.id);
    await db().deliveryOrder.create({data:{userId:user.id,storeId:store.id,requestId:randomUUID(),storeName:"Fixture order",phone:"+21620000000",latitude:36.8,longitude:10.2,items:[{name:"Test",quantity:1}],subtotalMillimes:1000n,serviceFeeMillimes:1500,deliveryFeeMillimes:2000,totalMillimes:4500n}});
    expect(await cleanupPreviewAccount(db(),request(user.email))).toMatchObject({status:"blocked",customerOrders:1});
    expect(await db().user.findUnique({where:{id:user.id}})).not.toBeNull();
  });
  it("does not touch an account outside preview or on an expired request",async()=>{
    const user=await makeUser();
    process.env.JIBGO_PREVIEW="false";
    try{expect(await cleanupPreviewAccount(db(),request(user.email))).toEqual({status:"disabled"});}
    finally{process.env.JIBGO_PREVIEW="true";}
    expect(await cleanupPreviewAccount(db(),JSON.stringify({email:user.email,nonce:randomUUID(),expiresAt:Date.now()-1000}))).toEqual({status:"invalid"});
    expect(await db().user.findUnique({where:{id:user.id}})).not.toBeNull();
  });
});
