import { db } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/modules/auth/password";
import { changeMenu, merchantMenu } from "@/modules/merchant/service";

export async function seedPreviewMerchant(database:ReturnType<typeof db>) {
  if(process.env.JIBGO_PREVIEW!=="true"||process.env.MAIL_TRANSPORT!=="disabled")return;
  const email="restaurant@test.com";
  const password=process.env.JIBGO_DEMO_PROVIDER_PASSWORD;
  if(!password||password.length<12)return;
  let user=await database.user.findUnique({where:{email},include:{roles:true,providerProfile:true}});
  if(user){
    if(user.lastName!=="Test Preview"||!user.passwordHash||user.status!=="ACTIVE"||
      user.roles.length!==2||!user.roles.every(r=>r.approval==="APPROVED"&&(r.role==="CLIENT"||r.role==="PROVIDER"))||!user.providerProfile){
      console.warn("Preview merchant email already in use; not modifying it.");return;
    }
    if(!(await verifyPassword(user.passwordHash,password))){
      // Only rotate the intentionally disposable account created by this seed.
      // Other accounts, privileges, menus, orders and AI quota counters stay unchanged.
      const marker=await database.auditLog.findFirst({where:{targetId:user.id,action:"ROLE_APPROVAL_CHANGED",changes:{path:["source"],equals:"preview-merchant-seed"}},select:{id:true}});
      if(!marker||password!==email||user.firstName!=="Restaurant"||user.providerProfile.businessName!=="Restaurant démo JIBGO"){
        console.warn("Preview merchant credentials differ; not modifying this account.");return;
      }
      const updated=await database.user.updateMany({where:{id:user.id,passwordHash:user.passwordHash,status:"ACTIVE"},data:{passwordHash:await hashPassword(password),sessionVersion:{increment:1}}});
      if(updated.count!==1)throw new Error("Preview merchant password changed concurrently.");
      console.log("Preview merchant login reset.");
    }
  }else{
    const now=new Date();
    user=await database.user.create({data:{email,name:"Restaurant Test Preview",firstName:"Restaurant",lastName:"Test Preview",
      phone:"+21620000004",passwordHash:await hashPassword(password),emailVerified:now,termsAcceptedAt:now,privacyAcceptedAt:now,
      clientProfile:{create:{}},providerProfile:{create:{businessName:"Restaurant démo JIBGO"}},roles:{create:[{role:"CLIENT",approval:"APPROVED"},{role:"PROVIDER",approval:"APPROVED"}]},
      auditTargetEvents:{create:{action:"ROLE_APPROVAL_CHANGED",changes:{role:"PROVIDER",approval:"APPROVED",source:"preview-merchant-seed"}}}},include:{roles:true,providerProfile:true}});
  }
  // Preserve restaurant edits across deploys. Seed only a new merchant store.
  if(await merchantMenu(user.id))return;
  await changeMenu(user.id,{action:"createStore",name:"Restaurant démo JIBGO"});
  await database.store.update({where:{ownerId:user.id},data:{brandingRequired:false}});
  await changeMenu(user.id,{action:"saveTemplate",name:"Sauces et extras sandwichs",ingredients:["Mayonnaise","Salade méchouia","Olives"],harissaDefault:50,
    supplements:[{slug:"fromage",name:"Fromage",storePriceMillimes:1500},{slug:"oeuf",name:"Œuf",storePriceMillimes:1000}]});
  await changeMenu(user.id,{action:"importProducts",products:[
    {name:"Sandwich thon",category:"Sandwichs",description:"Thon, salade, olives",cost:6500,ingredients:["Mayonnaise","Salade méchouia","Olives"],harissaDefault:50,imageGenerated:false},
    {name:"Sandwich escalope",category:"Sandwichs",description:"Escalope grillée",cost:11000,ingredients:["Mayonnaise","Salade méchouia"],harissaDefault:50,imageGenerated:false},
    {name:"Bouteille d’eau",category:"Boissons",description:"50 cl",cost:1500,ingredients:[],harissaDefault:null,imageGenerated:false},
  ]});
  const menu=await merchantMenu(user.id);
  if(menu)await changeMenu(user.id,{action:"applyTemplate",categoryId:menu.menuCategories.find(c=>c.name==="Sandwichs")!.id,templateId:menu.optionTemplates[0].id});
  console.log("Preview merchant account and draft menu ready.");
}
