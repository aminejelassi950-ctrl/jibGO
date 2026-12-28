-- CreateEnum
CREATE TYPE "StoreType" AS ENUM ('RESTAURANT', 'GROCERY');

-- CreateTable
CREATE TABLE "Store" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "StoreType" NOT NULL,
    "description" TEXT,
    "logo" TEXT,
    "cover" TEXT,
    "published" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Store_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Product" (
    "id" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "category" TEXT NOT NULL,
    "image" TEXT,
    "storePriceMillimes" INTEGER,
    "sellingPriceMillimes" INTEGER NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "available" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Store_slug_key" ON "Store"("slug");

-- CreateIndex
CREATE INDEX "Store_published_type_name_idx" ON "Store"("published", "type", "name");

-- CreateIndex
CREATE INDEX "Product_storeId_available_sortOrder_idx" ON "Product"("storeId", "available", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "Product_storeId_slug_key" ON "Product"("storeId", "slug");

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Prices are integer millimes. Preserve the advertised price and any known store cost.
ALTER TABLE "Product"
  ADD CONSTRAINT "Product_selling_price_range" CHECK ("sellingPriceMillimes" BETWEEN 1 AND 10000000),
  ADD CONSTRAINT "Product_store_price_range" CHECK (
    "storePriceMillimes" IS NULL OR "storePriceMillimes" BETWEEN 0 AND "sellingPriceMillimes"
  );
