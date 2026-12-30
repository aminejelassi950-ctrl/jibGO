import { commissionVersion } from "./branding-schema";
import { brandBytes,verifyBrandReview } from "./branding-review";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { AppError, conflict, forbidden } from "@/lib/errors";
import type { Prisma } from "@/generated/prisma/client";
import { initialPricing, sellingPrice, type MenuPricing } from "./pricing";
import { supplementsSchema, type MenuCommand, type MenuSupplement } from "./schema";

const selectMenu = {
  id: true, slug: true, name: true, description: true, phone: true, address: true,
  latitude: true, longitude: true, published: true, logo:true,cover:true,brandingRequired:true,commissionAcceptedAt:true,commissionConsentVersion:true,
  menuCategories: { select: { id: true, name: true, sortOrder: true }, orderBy: { sortOrder: "asc" } },
  optionTemplates: { select: { id: true, name: true, ingredients: true, harissaDefault: true, supplements: true }, orderBy: { name: "asc" } },
  products: { select: { id: true, name: true, category: true, description: true, image: true, available: true, storePriceMillimes: true,
    ingredients: true, harissaDefault: true, supplements: { select: { slug: true, name: true, storePriceMillimes: true }, orderBy: { sortOrder: "asc" } },
  }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] },
} satisfies Prisma.StoreSelect;

export async function merchantMenu(userId: string) {
  const menu = await db().store.findUnique({ where: { ownerId: userId }, select: selectMenu });
  if (!menu) return null;
  return { ...menu, commissionAcceptedAt:menu.commissionAcceptedAt?.toISOString()??null, optionTemplates: menu.optionTemplates.map((template) => ({ ...template, supplements: supplementsSchema.parse(template.supplements) })) };
}
export type MerchantMenu = NonNullable<Awaited<ReturnType<typeof merchantMenu>>>;

export async function readPricing(tx: Pick<Prisma.TransactionClient,"menuPricing"> = db()) {
  const values = await tx.menuPricing.findUnique({ where: { id: "default" }, select: { belowFour: true, throughTen: true, throughFifteen: true, aboveFifteen: true } });
  return values ?? initialPricing;
}
const notFound = () => new AppError(404, "NOT_FOUND", "Élément introuvable.");
function photoBytes(value: string) {
  const bytes = Buffer.from(value, "base64");
  if (bytes.length > 122880 || bytes.length < 20 || bytes.toString("ascii",0,4) !== "RIFF" || bytes.toString("ascii",8,12) !== "WEBP") {
    throw new AppError(400, "VALIDATION", "Photo WebP invalide ou trop volumineuse.");
  }
  return bytes;
}
async function setSupplements(tx: Prisma.TransactionClient, productId: string, supplements: MenuSupplement[], rules: MenuPricing) {
  await tx.productSupplement.deleteMany({ where: { productId } });
  if (supplements.length) await tx.productSupplement.createMany({
    data: supplements.map((option, sortOrder) => ({ ...option, productId, sortOrder, sellingPriceMillimes: sellingPrice(option.storePriceMillimes,rules) })),
  });
}

export async function changeMenu(userId: string, command: MenuCommand) {
  await db().$transaction(async (tx) => {
    // All merchant writes and pricing changes serialize on a single pricing row.
    await tx.$queryRaw`SELECT id FROM "MenuPricing" WHERE id = 'default' FOR UPDATE`;
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
    const account = await tx.user.findUnique({ where: { id: userId }, select: { status: true, emailVerified: true, firstName: true, lastName: true, phone: true, termsAcceptedAt: true, privacyAcceptedAt: true, roles: true } });
    if (!account || account.status !== "ACTIVE" || !account.emailVerified || !account.firstName || !account.lastName || !account.phone || !account.termsAcceptedAt || !account.privacyAcceptedAt ||
      !account.roles.some((role) => role.role === "PROVIDER" && (role.approval === "APPROVED"||role.approval==="PENDING"))) throw forbidden();
    const approved=account.roles.some(role=>role.role==="PROVIDER"&&role.approval==="APPROVED");

    const store = await tx.store.findUnique({ where: { ownerId: userId }, select: { id: true,published:true,brandingRequired:true,commissionAcceptedAt:true } });
    if(!approved&&store?.published)throw forbidden();
    if(command.action==="setupStore"){
      verifyBrandReview(userId,command,command.reviewToken);
      const logoPhoto=brandBytes(command.logo),coverPhoto=brandBytes(command.cover);
      const values={name:command.name,description:command.description,logoPhoto,coverPhoto,brandingRequired:false,
        commissionAcceptedAt:store?.commissionAcceptedAt??new Date(),commissionConsentVersion:commissionVersion};
      const id=store?.id??(await tx.store.create({data:{ownerId:userId,slug:"restaurant-"+randomUUID(),type:"RESTAURANT",published:false,...values},select:{id:true}})).id;
      await tx.store.update({where:{id},data:{...values,logo:"/api/catalog/store-photo/"+id+"/logo?v="+randomUUID(),cover:"/api/catalog/store-photo/"+id+"/cover?v="+randomUUID()}});
      return;
    }
    if (command.action === "createStore") {
      if (store) throw conflict("Vous avez déjà un commerce.");
      await tx.store.create({ data: { ownerId: userId, slug: "restaurant-" + randomUUID(), name: command.name, type: "RESTAURANT", published: false,brandingRequired:true } });
      return;
    }
    if (!store) throw notFound();
    if(store.brandingRequired)throw conflict("Complétez la présentation et acceptez la commission avant publication.");
    const storeId = store.id;
    const categories = await tx.menuCategory.findMany({ where: { storeId }, orderBy: { sortOrder: "asc" } });
    const findCategory = (id: string) => { const category = categories.find((c) => c.id === id); if (!category) throw notFound(); return category; };
    const rules = await readPricing(tx);
    if (command.action === "settings") {
      if(command.published&&!approved)throw forbidden();
      if(command.published&&store.brandingRequired)throw conflict("Complétez la présentation et acceptez la commission avant publication.");
      if (command.published && !(await tx.product.count({ where: { storeId, available: true } }))) throw conflict("Ajoutez au moins un produit disponible avant publication.");
      const { action: _action, ...data } = command; void _action;
      await tx.store.update({ where: { id: storeId }, data });
    } else if (command.action === "saveCategory") {
      if (categories.some((category) => category.name.toLowerCase() === command.name.toLowerCase() && category.id !== command.id)) throw conflict("Cette catégorie existe déjà.");
      if (command.id) {
        const old = findCategory(command.id);
        await tx.menuCategory.update({ where: { id: old.id }, data: { name: command.name } });
        await tx.product.updateMany({ where: { storeId, category: old.name }, data: { category: command.name } });
      } else {
        if (categories.length >= 50) throw conflict("Maximum 50 catégories.");
        await tx.menuCategory.create({ data: { storeId, name: command.name, sortOrder: categories.length } });
      }
    } else if (command.action === "moveCategory") {
      const old = findCategory(command.id);
      const index = categories.indexOf(old);
      const newIndex = index + (command.direction === "up" ? -1 : 1);
      if (newIndex < 0 || newIndex >= categories.length) return;
      const other = categories[newIndex];
      await tx.menuCategory.update({ where: { id: old.id }, data: { sortOrder: other.sortOrder } });
      await tx.menuCategory.update({ where: { id: other.id }, data: { sortOrder: old.sortOrder } });
      for (const [category, position] of [[old, other.sortOrder], [other, old.sortOrder]] as const) {
        const products = await tx.product.findMany({ where: { storeId, category: category.name }, orderBy: { sortOrder: "asc" }, select: { id: true } });
        for (const [i, product] of products.entries()) await tx.product.update({ where: { id: product.id }, data: { sortOrder: position * 1000 + i } });
      }
    } else if (command.action === "saveTemplate") {
      const { id, action: _action, ...data } = command; void _action;
      if (await tx.menuOptionTemplate.findFirst({ where: { storeId, name: data.name, ...(id ? { id: { not: id } } : {}) } })) throw conflict("Ce modèle existe déjà.");
      if (id) {
        const result = await tx.menuOptionTemplate.updateMany({ where: { id, storeId }, data });
        if (!result.count) throw notFound();
      } else {
        if (await tx.menuOptionTemplate.count({ where: { storeId } }) >= 30) throw conflict("Maximum 30 modèles.");
        await tx.menuOptionTemplate.create({ data: { storeId, ...data } });
      }
    } else if (command.action === "applyTemplate") {
      const category = findCategory(command.categoryId);
      const template = await tx.menuOptionTemplate.findFirst({ where: { id: command.templateId, storeId } });
      if (!template) throw notFound();
      const products = await tx.product.findMany({ where: { storeId, category: category.name }, select: { id: true, ingredients: true, harissaDefault: true, supplements: { select: { slug: true, name: true, storePriceMillimes: true } } } });
      const extra = supplementsSchema.parse(template.supplements);
      for (const p of products) {
        const ingredients = [...new Set([...p.ingredients, ...template.ingredients])];
        const supplements = [...new Map([...p.supplements.filter((s) => s.storePriceMillimes !== null).map((s) => ({ ...s, storePriceMillimes: s.storePriceMillimes! })), ...extra].map((s) => [s.slug,s])).values()];
        if (ingredients.length > 30 || supplements.length > 30) throw conflict("La catégorie dépasserait 30 options par produit.");
        await tx.product.update({ where: { id: p.id }, data: { ingredients, harissaDefault: template.harissaDefault ?? p.harissaDefault } });
        await setSupplements(tx,p.id,supplements,rules);
      }
    } else if (command.action === "importProducts") {
      if (command.products.length + await tx.product.count({ where: { storeId } }) > 500) throw conflict("Maximum 500 articles.");
      for (const product of command.products) {
        let category = categories.find(c=>c.name.toLowerCase() === product.category.toLowerCase());
        if (!category) {
          if (categories.length >= 50) throw conflict("Maximum 50 catégories.");
          category = await tx.menuCategory.create({ data: { storeId, name: product.category, sortOrder: categories.length } });
          categories.push(category);
        }
        const previous = await tx.product.aggregate({ where: { storeId, category: category.name }, _max: { sortOrder: true } });
        const { id } = await tx.product.create({ data: { storeId, slug: "article-" + randomUUID(), name: product.name,
          category: category.name, description: product.description || null, storePriceMillimes: product.cost,
          sellingPriceMillimes: sellingPrice(product.cost,rules), sortOrder: Math.max(category.sortOrder * 1000 - 1, previous._max.sortOrder ?? -1) + 1,
          ingredients: product.ingredients, harissaDefault: product.harissaDefault, available: true }, select: { id: true } });
        if (product.photo) await tx.product.update({ where: { id }, data: { photo: photoBytes(product.photo),
          image: "/api/catalog/photo/" + id + "?v=" + randomUUID(), imageGenerated: product.imageGenerated } });
      }
    } else if (command.action === "availability") {
      const result = await tx.product.updateMany({ where: { id: command.id, storeId }, data: { available: command.available } });
      if (!result.count) throw notFound();
    } else if (command.action === "saveProduct") {
      const category = findCategory(command.categoryId);
      const old = command.id ? await tx.product.findFirst({ where: { id: command.id, storeId }, select: { id: true, category: true, sortOrder: true } }) : null;
      if (command.id && !old) throw notFound();
      const products = await tx.product.findMany({ where: { storeId, category: category.name }, select: { sortOrder: true } });
      if (!old && await tx.product.count({ where: { storeId } }) >= 500) throw conflict("Maximum 500 articles.");
      const sortOrder = old?.category === category.name ? old.sortOrder : Math.max(category.sortOrder * 1000 - 1, ...products.map((p) => p.sortOrder)) + 1;
      const data = { name: command.name, description: command.description || null, category: category.name, sortOrder,
        storePriceMillimes: command.cost, sellingPriceMillimes: sellingPrice(command.cost,rules), available: command.available,
        ingredients: command.ingredients, harissaDefault: command.harissaDefault,
      };
      const { id } = old ? await tx.product.update({ where: { id: old.id }, data, select: { id: true } }) :
        await tx.product.create({ data: { ...data, storeId, slug: "article-" + randomUUID() }, select: { id: true } });
      if (command.photo !== undefined) {
        await tx.product.update({ where: { id }, data: { photo: command.photo ? photoBytes(command.photo) : null, imageGenerated: false, image: command.photo ? "/api/catalog/photo/" + id + "?v=" + randomUUID() : null } });
      }
      await setSupplements(tx,id,command.supplements,rules);
    }
  }, { timeout: 60_000 });
  return merchantMenu(userId);
}

export async function updatePricing(userId: string, rules: MenuPricing) {
  await db().$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "MenuPricing" WHERE id = 'default' FOR UPDATE`;
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
    const account = await tx.user.findUnique({ where: { id: userId }, select: { status: true, emailVerified: true, firstName: true, lastName: true, phone: true, termsAcceptedAt: true, privacyAcceptedAt: true, roles: true } });
    if (!account || account.status !== "ACTIVE" || !account.emailVerified || !account.firstName || !account.lastName || !account.phone || !account.termsAcceptedAt || !account.privacyAcceptedAt || !account.roles.some((r) => r.role === "ADMIN" && r.approval === "APPROVED")) throw forbidden();
    await tx.menuPricing.update({ where: { id: "default" }, data: rules });
    // Only merchant-managed catalog prices change; existing imports and order snapshots stay intact.
    await tx.$executeRaw`UPDATE "Product" p SET "sellingPriceMillimes" = p."storePriceMillimes" + CASE
      WHEN p."storePriceMillimes" < 4000 THEN ${rules.belowFour}::integer WHEN p."storePriceMillimes" <= 10000 THEN ${rules.throughTen}::integer
      WHEN p."storePriceMillimes" <= 15000 THEN ${rules.throughFifteen}::integer ELSE ${rules.aboveFifteen}::integer END
      FROM "Store" s WHERE p."storeId" = s.id AND s."ownerId" IS NOT NULL AND p."storePriceMillimes" IS NOT NULL`;
    await tx.$executeRaw`UPDATE "ProductSupplement" ps SET "sellingPriceMillimes" = ps."storePriceMillimes" + CASE
      WHEN ps."storePriceMillimes" < 4000 THEN ${rules.belowFour}::integer WHEN ps."storePriceMillimes" <= 10000 THEN ${rules.throughTen}::integer
      WHEN ps."storePriceMillimes" <= 15000 THEN ${rules.throughFifteen}::integer ELSE ${rules.aboveFifteen}::integer END
      FROM "Product" p JOIN "Store" s ON p."storeId" = s.id WHERE ps."productId" = p.id AND s."ownerId" IS NOT NULL AND ps."storePriceMillimes" IS NOT NULL`;
  });
  return readPricing();
}
