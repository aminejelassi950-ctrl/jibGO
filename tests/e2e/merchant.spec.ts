import { expect, test } from "@playwright/test";
import { Client } from "pg";
import { hash } from "@node-rs/argon2";
import { issueBrandReview } from "../../src/modules/merchant/branding-review";
import { randomUUID } from "node:crypto";
const id="merchant-"+randomUUID();
const email=id+"@jibgo.test";
const password="Merchant-test-"+randomUUID();
async function fixture(create:boolean) {
  const c=new Client({connectionString:process.env.TEST_E2E_DATABASE_URL});
  await c.connect();
  try{
    if(!create){await c.query('DELETE FROM "Store" WHERE "ownerId"=$1',[id]);await c.query('DELETE FROM "User" WHERE id=$1',[id]);return;}
    await c.query('INSERT INTO "User" (id,email,"firstName","lastName",phone,"passwordHash","emailVerified","termsAcceptedAt","privacyAcceptedAt","updatedAt") VALUES ($1,$2,\'Merchant\',\'Test\',\'+21620000000\',$3,now(),now(),now(),now())',[id,email,await hash(password)]);
    await c.query('INSERT INTO "ProviderProfile" ("userId","businessName") VALUES ($1,\'Restaurant test\')',[id]);
    await c.query('INSERT INTO "UserRole" ("userId",role,approval,"updatedAt") VALUES ($1,\'PROVIDER\',\'APPROVED\',now())',[id]);
  }finally{await c.end();}
}
test.beforeAll(()=>fixture(true));
test.afterAll(()=>fixture(false));
function pdfFixture(){
  const content="BT /F1 24 Tf 40 120 Td (Sandwich test 6 DT) Tj ET";
  const objects=["<< /Type /Catalog /Pages 2 0 R >>","<< /Type /Pages /Kids [3 0 R] /Count 1 >>","<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>","<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>","<< /Length "+content.length+" >>\nstream\n"+content+"\nendstream"];
  let pdf="%PDF-1.4\n";const offsets=[0];
  for(const [i,obj] of objects.entries()){offsets.push(pdf.length);pdf+=`${i+1} 0 obj\n${obj}\nendobj\n`;}
  const xref=pdf.length;pdf+="xref\n0 "+offsets.length+"\n0000000000 65535 f \n"+offsets.slice(1).map(x=>String(x).padStart(10,"0")+" 00000 n \n").join("")+"trailer\n<< /Size "+offsets.length+" /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF";
  return Buffer.from(pdf);
}
test("merchant reviews mixed menu files and saves a pickup location",async({page,context})=>{
  await page.goto("/login");
  await page.locator('input[name="email"]').fill(email);
  await page.getByLabel("Mot de passe",{exact:true}).fill(password);
  await page.getByRole("button",{name:"Se connecter",exact:false}).click();
  await expect(page).toHaveURL(/provider\/dashboard/);
  await expect(page.getByRole("heading",{name:"Présentation du restaurant"})).toBeVisible();
  const sample=Buffer.from(await page.evaluate(()=>{
    const canvas=document.createElement("canvas");canvas.width=100;canvas.height=100;
    const ctx=canvas.getContext("2d")!;ctx.fillStyle="#008f72";ctx.fillRect(0,0,100,100);
    return canvas.toDataURL("image/png").split(",")[1];
  }),"base64");
  const brandFile={name:"restaurant.png",mimeType:"image/png",buffer:sample};
  await page.getByLabel("Courte description").fill("Restaurant de sandwichs à Tunis.");
  await page.getByLabel("Choisir le logo").setInputFiles(brandFile);
  await page.getByLabel("Choisir la couverture").setInputFiles({...brandFile,name:"cover.png"});
  await page.route("**/api/provider/branding/improve",async route=>{
    const input=route.request().postDataJSON();expect(input.kind).toBe("logo");
    await route.fulfill({json:{data:{image:input.image}}});
  });
  await page.getByRole("button",{name:"Améliorer le logo avec IA"}).click();
  await expect(page.getByRole("button",{name:"Utiliser cette amélioration"})).toBeVisible();
  await page.getByRole("button",{name:"Utiliser cette amélioration"}).click();
  await page.route("**/api/provider/branding/review",async route=>{
    const input=route.request().postDataJSON();
    expect(input.logo.length).toBeGreaterThan(30);expect(input.cover.length).toBeGreaterThan(30);
    const improved="Sandwichs préparés à Tunis.";
    await route.fulfill({json:{data:{improvedDescription:improved,logoFeedback:"Logo lisible",coverFeedback:"Couverture claire",warnings:[],reviewToken:issueBrandReview(id,input,improved,process.env.JIBGO_E2E_SECRET!)}}});
  });
  const next=page.getByRole("button",{name:"Enregistrer et importer mon menu"});
  await expect(next).toBeDisabled();
  await page.getByRole("button",{name:"Vérifier la présentation avec IA"}).click();
  await expect(page.getByText("Description proposée par IA")).toBeVisible();
  await page.getByRole("button",{name:"Utiliser cette description"}).click();
  await expect(next).toBeDisabled();
  await page.getByLabel("J’accepte que JIBGO ajoute une commission aux prix clients.").check();
  await next.click();
  await expect(page.getByText("Brouillon · invisible aux clients")).toBeVisible();
  const brand=(await (await page.request.get("/api/provider/menu")).json()).data;
  expect(brand.description).toBe("Sandwichs préparés à Tunis.");
  expect(brand.commissionAcceptedAt).toBeTruthy();
  expect(brand.commissionConsentVersion).toBe("2026-12-30-v1");
  expect(brand.logo).toContain("/api/catalog/store-photo/");
  expect((await page.request.get(brand.logo)).status()).toBe(200);
  const unauth=await page.context().browser()!.newContext({baseURL:"http://localhost:3107"});
  try{expect((await unauth.request.get(brand.logo)).status()).toBe(404);}finally{await unauth.close();}

  await expect(page.getByRole("button",{name:"Importer avec IA"})).toHaveAttribute("aria-pressed","true");
  await expect(page.getByRole("heading",{name:"Importer un menu avec l’IA"})).toBeVisible();
  await page.getByRole("button",{name:"Menu",exact:true}).click();
  await page.getByLabel("Nouvelle catégorie").fill("Sandwichs");
  await page.getByRole("button",{name:"Ajouter",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Sandwichs (0)"})).toBeVisible();
  await page.getByRole("button",{name:"Produit",exact:true}).click();
  await page.getByLabel("Nom",{exact:true}).fill("Thon");
  await page.getByLabel("Votre prix en DT").fill("6.500");
  await page.getByLabel("Sauces et ingrédients amovibles (un par ligne)").fill("Mayonnaise");
  await page.getByRole("button",{name:"Enregistrer le produit"}).click();
  await expect(page.getByText("6,500 DT · Disponible")).toBeVisible();
  await page.getByRole("button",{name:"Importer avec IA"}).click();
  const illustration=page.getByRole("img",{name:"Un restaurateur numérise son menu avec l’intelligence artificielle"});
  await expect(illustration).toBeVisible();
  await expect.poll(()=>illustration.evaluate((img:HTMLImageElement)=>img.complete&&img.naturalWidth>0)).toBe(true);
  const image=Buffer.from(await page.evaluate(()=>{
    const canvas=document.createElement("canvas");canvas.width=120;canvas.height=120;
    const ctx=canvas.getContext("2d")!;ctx.fillStyle="#00775f";ctx.fillRect(0,0,120,120);
    return canvas.toDataURL("image/png").split(",")[1];
  }),"base64");
  const pdf={name:"menu.pdf",mimeType:"application/pdf",buffer:pdfFixture()};
  const photo={name:"menu-photo.png",mimeType:"image/png",buffer:image};
  const input=page.locator('input[type="file"][multiple]');
  await expect(input).toHaveAttribute("multiple","");
  await expect(page.getByLabel("Prendre une photo")).toHaveAttribute("capture","environment");
  await input.setInputFiles(Array.from({length:5},(_,i)=>({...photo,name:"page-"+i+".png"})));
  await expect(page.getByRole("alert").filter({hasText:"4 pages au total"})).toBeVisible();
  await expect(page.getByRole("button",{name:"Analyser mon menu"})).toBeDisabled();
  await input.setInputFiles([pdf,photo]);
  await expect(page.getByRole("list",{name:"Fichiers sélectionnés"}).getByRole("listitem")).toHaveCount(2);
  await input.setInputFiles({...photo,name:"extra.png"});
  await expect(page.getByRole("list",{name:"Fichiers sélectionnés"}).getByRole("listitem")).toHaveCount(3);
  await page.getByRole("button",{name:"Retirer extra.png"}).click();
  await page.route("**/api/provider/menu/extract",async route=>{
    const data=route.request().postDataJSON();expect(data.pages).toHaveLength(2);
    for(const item of data.pages)expect(item).toContain("data:image/jpeg;base64,");
    await route.fulfill({json:{data:{products:[
      {name:"Sandwich PDF",category:"Sandwichs",description:"",source:"MENU_TEXT",priceMillimes:6000,ingredients:[],suggestedIngredients:[],harissaDefault:null,photo:null},
      {name:"Pizza photo",category:"Pizzas",description:"Pizza photographiée",source:"DISH_PHOTO",priceMillimes:null,ingredients:[],suggestedIngredients:["Tomate","Olives"],harissaDefault:null,photo:{page:1,x:0,y:0,w:1,h:1}}
    ],warnings:[]}}});
  });
  await page.getByRole("button",{name:"Analyser mon menu (2)"}).click();
  await expect(page.getByText("2 article(s) détecté(s), à vérifier")).toBeVisible({timeout:25000});
  await expect(page.getByRole("img",{name:"Photo proposée"})).toHaveAttribute("src",/^data:image\/webp;base64,/);
  await expect(page.getByText("Plat reconnu sur photo")).toBeVisible();
  const dish=page.locator("article").filter({hasText:"Plat reconnu sur photo"});
  await expect(dish.getByLabel("Ingrédients (un par ligne)")).toHaveValue("Tomate\nOlives");
  await expect(dish.getByLabel("Prix restaurant (DT)")).toHaveValue("");
  const importButton=page.getByRole("button",{name:"Ajouter au menu brouillon (2)"});
  await expect(importButton).toBeDisabled();
  await dish.getByLabel("Ingrédients (un par ligne)").fill("Olives\nPoivrons");
  await dish.getByLabel("J’ai vérifié le plat, sa description et les ingrédients amovibles.").check();
  await importButton.click();
  await expect(page.getByRole("alert").filter({hasText:"Vérifiez le prix de Pizza photo."})).toBeVisible();
  await dish.getByLabel("Prix restaurant (DT)").fill("9.000");
  await importButton.click();
  await expect(page.getByRole("status")).toHaveText("Modifications enregistrées.");
  await page.getByRole("button",{name:"Menu",exact:true}).click();
  await expect(page.getByText("Sandwich PDF",{exact:true})).toBeVisible();
  await expect(page.getByText("6,000 DT · Disponible")).toBeVisible();
  await expect(page.getByText("Pizza photo",{exact:true})).toBeVisible();
  const stored=(await (await page.request.get("/api/provider/menu")).json()).data.products.find((p:{name:string})=>p.name==="Pizza photo");
  expect(stored.ingredients).toEqual(["Olives","Poivrons"]);
  expect(stored.storePriceMillimes).toBe(9000);
  expect(stored.image).toContain("/api/catalog/photo/");

  await context.setGeolocation({latitude:36.875,longitude:10.338,accuracy:8});
  await context.grantPermissions(["geolocation"],{origin:"http://localhost:3107"});
  await page.route("https://maps.googleapis.com/maps/api/js?*",route=>route.fulfill({
    contentType:"application/javascript",
    body:`
      const ready = google.maps.__ib__;
      class TestMap {
        constructor(host,{center}) {
          this.host=host;this.panTo(center);this.setZoom(15);
          const pin=document.createElement("button");pin.type="button";pin.textContent="Choisir un point de test";
          pin.onclick=()=>this.click?.({latLng:{toJSON:()=>({lat:36.8881,lng:10.3321})}});host.append(pin);
        }
        panTo(point){this.center=point;this.host.dataset.center=JSON.stringify(point);}
        setCenter(point){this.panTo(point);}
        setZoom(zoom){this.host.dataset.zoom=String(zoom);}
        getCenter(){return{toJSON:()=>this.center};}
        addListener(_name,cb){this.click=cb;return{remove:()=>{this.click=null;}};}
      }
      google.maps.importLibrary=async name=>name==="maps"?{Map:TestMap}:{AdvancedMarkerElement:class{}};
      ready();
    `
  }));
  await page.getByRole("button",{name:"Établissement"}).click();
  await expect(page.getByRole("button",{name:"Enregistrer",exact:true})).toBeDisabled();
  await page.getByLabel("Téléphone (ex. +21612345678)").fill("+21620000000");
  await page.getByLabel("Adresse de retrait").fill("Adresse test, La Marsa");
  const map=page.getByRole("region",{name:"Carte Google Maps"});
  await map.getByRole("button",{name:"Choisir un point de test"}).click();
  await expect(map).toHaveAttribute("data-center",'{"lat":36.8881,"lng":10.3321}');
  await page.getByRole("button",{name:"Utiliser ma position actuelle"}).click();
  await expect(map).toHaveAttribute("data-center",'{"lat":36.875,"lng":10.338}');
  await expect(map).toHaveAttribute("data-zoom","18");
  expect((await (await page.request.get("/api/provider/menu")).json()).data.latitude).toBeNull();
  await page.getByRole("button",{name:"Enregistrer",exact:true}).click();
  await expect.poll(async()=> (await (await page.request.get("/api/provider/menu")).json()).data.latitude).toBe(36.875);
  await page.reload();
  await expect(page.getByRole("button",{name:"Importer avec IA"})).toHaveAttribute("aria-pressed","true");
  await page.getByRole("button",{name:"Établissement"}).click();
  await expect(map).toHaveAttribute("data-center",'{"lat":36.875,"lng":10.338}');
  await page.getByRole("combobox",{name:"Langue"}).selectOption("en");
  await expect(page.getByRole("heading",{name:"Restaurant space"})).toBeVisible();
  await page.getByRole("button",{name:"Import with AI"}).click();
  await expect(page.getByRole("heading",{name:"Import a menu with AI"})).toBeVisible();
  await page.getByRole("combobox",{name:"Language"}).selectOption("tn");
  await expect(page.getByRole("heading",{name:"Espace resto"})).toBeVisible();
  await expect(page.getByRole("button",{name:"Importi bel IA"})).toBeVisible();
  await page.reload();
  await expect(page.getByRole("combobox",{name:"Lou8a"})).toHaveValue("tn");
});
