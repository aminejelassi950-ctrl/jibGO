import { beforeAll,afterAll,describe,it,expect } from "vitest";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { changeMenu,merchantMenu,readPricing,updatePricing } from "@/modules/merchant/service";
import { quoteCart, quoteCartWithCosts } from "@/modules/cart/service";

const url=process.env.TEST_DATABASE_URL;
const ids:string[]=[];
let merchant:string, other:string, admin:string;
beforeAll(async()=>{
  if(!url)return;
  if(!new URL(url).pathname.endsWith("_test"))throw new Error("Dedicated test database required");
  Object.assign(process.env,{DATABASE_URL:url,AUTH_URL:"http://localhost:3107",APP_ENV:"local",AUTH_SECRET:randomUUID(),MAIL_TRANSPORT:"file",MAIL_FROM:"mail@jibgo.test"});
  for(const role of ["PROVIDER","PROVIDER","ADMIN"] as const){
    const user=await db().user.create({data:{email:randomUUID()+"@test.local",firstName:"Test",lastName:"Merchant",phone:"+21620000000",emailVerified:new Date(),termsAcceptedAt:new Date(),privacyAcceptedAt:new Date(),roles:{create:{role,approval:"APPROVED"}}}});
    ids.push(user.id);
  }
  [merchant,other,admin]=ids;
});
afterAll(async()=>{
  if(!url||!ids.length)return;
  await db().store.deleteMany({where:{ownerId:{in:ids}}});
  await db().user.deleteMany({where:{id:{in:ids}}});
  await db().$disconnect();
});
describe.skipIf(!url)("merchant menu end-to-end service",()=>{
  it("creates isolated draft, reuses options, computes client and order money, protects pricing",async()=>{
    const rules=await readPricing();
    await changeMenu(merchant,{action:"createStore",name:"Test Restaurant"});
    await db().store.update({where:{ownerId:merchant},data:{brandingRequired:false}});
    await changeMenu(other,{action:"createStore",name:"Other Restaurant"});
    await db().store.update({where:{ownerId:other},data:{brandingRequired:false}});
    await changeMenu(merchant,{action:"saveCategory",name:"Sandwichs"});
    const store=(await merchantMenu(merchant))!;
    const categoryId=store.menuCategories[0].id;
    await expect(changeMenu(other,{action:"saveCategory",id:categoryId,name:"Stolen"})).rejects.toMatchObject({status:404});
    await changeMenu(merchant,{action:"saveTemplate",name:"Sauces",ingredients:["Mayonnaise"],harissaDefault:50,supplements:[{name:"Fromage",slug:"fromage",storePriceMillimes:1500}]});
    await changeMenu(merchant,{action:"saveProduct",categoryId,name:"Thon",cost:6500,description:"Sandwich",available:true,ingredients:[],harissaDefault:null,supplements:[]});
    const menu=(await merchantMenu(merchant))!;
    await changeMenu(merchant,{action:"applyTemplate",categoryId,templateId:menu.optionTemplates[0].id});
    const product=(await merchantMenu(merchant))!.products[0];
    expect(product.ingredients).toEqual(["Mayonnaise"]);
    expect(product.supplements[0].storePriceMillimes).toBe(1500);
    expect(product).not.toHaveProperty("sellingPriceMillimes");
    await expect(changeMenu(other,{action:"availability",id:product.id,available:false})).rejects.toMatchObject({status:404});
    const cart={storeId:store.id,items:[{productId:product.id,quantity:1,customization:{removedIngredients:["Mayonnaise"],supplementSlugs:["fromage"],harissaLevel:0}}]};
    await expect(quoteCart(cart)).rejects.toMatchObject({status:409});
    await changeMenu(merchant,{action:"settings",name:"Test Restaurant",description:"",phone:"+21620000001",address:"Tunis",latitude:36.8,longitude:10.2,published:true});
    const quote=await quoteCartWithCosts(cart);
    expect(quote.restaurantCostMillimes).toBe(8000);
    expect(quote.subtotalMillimes).toBe(8000+rules.throughTen+rules.belowFour);
    expect(quote.lines[0].ingredients).toEqual([]);
    expect(await quoteCart(cart)).not.toHaveProperty("restaurantCostMillimes");
    await expect(updatePricing(merchant,{...rules,belowFour:900})).rejects.toMatchObject({status:403});
    try{
      await updatePricing(admin,{...rules,belowFour:900});
      expect((await quoteCart(cart)).subtotalMillimes).toBe(8000+rules.throughTen+900);
    }finally{await updatePricing(admin,rules);}
    await changeMenu(merchant,{action:"importProducts",products:[{category:"Boissons",name:"Eau",description:"",cost:1500,ingredients:[],harissaDefault:null,imageGenerated:false}]});
    expect((await merchantMenu(merchant))!.menuCategories.map(c=>c.name)).toEqual(["Sandwichs","Boissons"]);
  });
});
