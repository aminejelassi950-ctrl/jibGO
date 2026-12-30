import "dotenv/config";
import { access, readFile } from "node:fs/promises";
import { join } from "node:path";
import { db } from "@/lib/db";
import { catalogImportSchema } from "@/modules/catalog/schema";
import { seedPreviewEarnings } from "./seed-preview-earnings";
import { seedPreviewMerchant } from "./seed-preview-merchant";
import { runPreviewAccountCleanup } from "./preview-account-cleanup";
import { seedPreviewUsers } from "./seed-preview-users";

async function main() {
  const file = process.argv[2];
  if (!file) throw new Error("Usage: pnpm catalog:import path/to/store.json");
  const parsed = catalogImportSchema.safeParse(JSON.parse(await readFile(file, "utf8")));
  if (!parsed.success) {
    throw new Error(parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("\n"));
  }

  const { products, supplements, location, ...input } = parsed.data;
  const assets = new Set([input.logo, input.cover, ...products.map(({ image }) => image)]);
  await Promise.all([...assets].map(async (asset) => {
    if (!asset) return;
    await access(join(process.cwd(), "public", asset.slice(1))).catch(() => {
      throw new Error(`Catalog image is missing: ${asset}`);
    });
  }));

  const database = db();
  let stage = "merchant-preview-seed";
  try {
    await runPreviewAccountCleanup(database);
    await seedPreviewMerchant(database);
    stage = "catalog-write";
    await database.$transaction(async (tx) => {
      const storeData = {
        ...input,
        latitude: location === null ? null : location?.lat,
        longitude: location === null ? null : location?.lng,
      };
      const store = await tx.store.upsert({
        where: { slug: input.slug }, create: storeData, update: storeData, select: { id: true },
      });
      for (const { price, supplementSlugs, ...product } of products) {
        const data = { ...product, ...price };
        const { id } = await tx.product.upsert({
          where: { storeId_slug: { storeId: store.id, slug: product.slug } },
          create: { storeId: store.id, ...data }, update: data, select: { id: true },
        });
        if (supplements || supplementSlugs) {
          const options = (supplements ?? []).filter(({ slug }) => !supplementSlugs || supplementSlugs.includes(slug));
          await tx.productSupplement.deleteMany({ where: { productId: id } });
          if (options.length) {
            await tx.productSupplement.createMany({
              data: options.map(({ price, ...option }, sortOrder) => ({ productId: id, ...option, ...price, sortOrder })),
            });
          }
        }
      }
    }, { maxWait: 15_000, timeout: 120_000 });
    stage = "legacy-preview-users";
    await seedPreviewUsers(database);
    stage = "preview-earnings";
    if (input.slug === "benkay") await seedPreviewEarnings(database);
  } catch (error) {
    const code = typeof error === "object" && error !== null && "code" in error && typeof error.code === "string" && /^P[0-9]{4}$/.test(error.code) ? error.code : "unknown";
    console.error("Catalog startup failed:", stage, code);
    throw new Error("The catalog import could not be saved. Check database access and existing store-price constraints.");
  } finally {
    await database.$disconnect();
  }
  console.log(`Saved ${input.name} and ${products.length} product(s).`);
}

void main().catch((error: unknown) => {
  console.error(error instanceof SyntaxError ? "Invalid catalog JSON." : (error instanceof Error ? error.message : "Catalog import failed."));
  process.exitCode = 1;
});
