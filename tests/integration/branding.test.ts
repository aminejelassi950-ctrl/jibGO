import { beforeAll,afterAll,describe,it,expect } from "vitest";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { changeMenu,merchantMenu } from "@/modules/merchant/service";
import { issueBrandReview } from "@/modules/merchant/branding-review";
import { brandingSaveSchema } from "@/modules/merchant/branding-schema";
const url=process.env.TEST_DATABASE_URL;
const ids:string[]=[];
const photo="UklGRkoAAABXRUJQVlA4ID4AAAAwAwCdASooAB4APm02l0ikIqIhJWgAgA2JZwDPZA8KmggAAP7tBy4MttUn//U4//6nH//U4/rPxhjz4QAAAA==";
let pending:string,other:string;
beforeAll(async()=>{
  if(!url)return;
  if(!new URL(url).pathname.endsWith("_test"))throw Error("Dedicated test database required");
  Object.assign(process.env,{DATABASE_URL:url,AUTH_URL:"http://localhost:3107",AUTH_SECRET:randomUUID(),APP_ENV:"local",MAIL_TRANSPORT:"file",MAIL_FROM:"mail@jibgo.test"});
  for(let i=0;i<2;i++){
    const user=await db().user.create({data:{email:randomUUID()+"@test.local",firstName:"Test",lastName:"Brand",phone:"+21620000000",emailVerified:new Date(),termsAcceptedAt:new Date(),privacyAcceptedAt:new Date(),roles:{create:{role:"PROVIDER",approval:"PENDING"}}}});
    ids.push(user.id);
  }
  [pending,other]=ids;
});
afterAll(async()=>{
  if(!url||!ids.length)return;
  await db().store.deleteMany({where:{ownerId:{in:ids}}});
  await db().user.deleteMany({where:{id:{in:ids}}});
  await db().$disconnect();
});
describe.skipIf(!url)("restaurant onboarding branding",()=>{
  it("requires real AI review token and consent, binds it to owner and images, and protects publishing",async()=>{
    const input={name:"Tunis Test",description:"Restaurant test à Tunis",logo:photo,cover:photo};
    const improved="Restaurant traditionnel à Tunis.";
    const token=issueBrandReview(pending,input,improved);
    expect(brandingSaveSchema.safeParse({action:"setupStore",...input,reviewToken:token,acceptCommission:false}).success).toBe(false);
    await expect(changeMenu(other,{action:"setupStore",...input,reviewToken:token,acceptCommission:true})).rejects.toMatchObject({status:400});
    await expect(changeMenu(pending,{action:"setupStore",...input,name:"Changed",reviewToken:token,acceptCommission:true})).rejects.toMatchObject({status:400});
    expect(await merchantMenu(pending)).toBeNull();
    const menu=(await changeMenu(pending,{action:"setupStore",...input,description:improved,reviewToken:token,acceptCommission:true}))!;
    expect(menu.description).toBe(improved);
    expect(menu.brandingRequired).toBe(false);
    expect(menu.commissionAcceptedAt).toBeTruthy();
    expect(menu.commissionConsentVersion).toBe("2026-12-30-v1");
    expect(menu.logo).toContain("/api/catalog/store-photo/");
    expect(menu.published).toBe(false);
    await changeMenu(pending,{action:"importProducts",products:[{name:"Sandwich",category:"Sandwichs",description:"",cost:6000,ingredients:[],harissaDefault:null,imageGenerated:false}]});
    const settings={action:"settings" as const,name:menu.name,description:improved,phone:"+21620000000",address:"Tunis",latitude:36.8,longitude:10.2,published:true};
    await expect(changeMenu(pending,settings)).rejects.toMatchObject({status:403});
    await db().userRole.update({where:{userId_role:{userId:pending,role:"PROVIDER"}},data:{approval:"APPROVED"}});
    expect((await changeMenu(pending,settings))?.published).toBe(true);
    expect(await merchantMenu(other)).toBeNull();
  });
});
