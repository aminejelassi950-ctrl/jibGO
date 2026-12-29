import { expect, test } from "@playwright/test";
import { Client } from "pg";
import { hash } from "@node-rs/argon2";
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
test("merchant edits draft menu and reviews parsed PDF before importing",async({page})=>{
  await page.goto("/login");
  await page.locator('input[name="email"]').fill(email);
  await page.getByLabel("Mot de passe",{exact:true}).fill(password);
  await page.getByRole("button",{name:"Se connecter",exact:false}).click();
  await expect(page).toHaveURL(/provider\/dashboard/);
  await page.getByRole("button",{name:"Créer mon menu"}).click();
  await expect(page.getByText("Brouillon · invisible aux clients")).toBeVisible();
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
  await page.route("**/api/provider/menu/extract",async route=>{
    const data=route.request().postDataJSON();expect(data.pages).toHaveLength(1);expect(data.pages[0]).toContain("data:image/jpeg;base64,");
    await route.fulfill({json:{data:{products:[{name:"Sandwich PDF",category:"Sandwichs",description:"",priceMillimes:6000,ingredients:[],harissaDefault:null,photo:null}],warnings:[]}}});
  });
  await page.locator('input[type="file"]').setInputFiles({name:"menu.pdf",mimeType:"application/pdf",buffer:pdfFixture()});
  await page.getByRole("button",{name:"Analyser mon menu"}).click();
  await expect(page.getByText("1 article(s) détecté(s), à vérifier")).toBeVisible({timeout:25000});
  await page.getByRole("button",{name:"Ajouter au menu brouillon (1)"}).click();
  await expect(page.getByRole("status")).toHaveText("Modifications enregistrées.");
  await page.getByRole("button",{name:"Menu",exact:true}).click();
  await expect(page.getByText("Sandwich PDF",{exact:true})).toBeVisible();
  await expect(page.getByText("6,000 DT · Disponible")).toBeVisible();
});
