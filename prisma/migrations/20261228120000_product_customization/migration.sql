ALTER TABLE "Product"
  ADD COLUMN "ingredients" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "harissaDefault" INTEGER,
  ADD CONSTRAINT "Product_harissa_default_range" CHECK ("harissaDefault" BETWEEN 0 AND 100);

CREATE TABLE "ProductSupplement" (
  "productId" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "storePriceMillimes" INTEGER,
  "sellingPriceMillimes" INTEGER NOT NULL,
  "sortOrder" INTEGER NOT NULL,

  CONSTRAINT "ProductSupplement_pkey" PRIMARY KEY ("productId", "slug"),
  CONSTRAINT "ProductSupplement_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ProductSupplement_selling_price_range" CHECK ("sellingPriceMillimes" BETWEEN 1 AND 10000000),
  CONSTRAINT "ProductSupplement_store_price_range" CHECK (
    "storePriceMillimes" IS NULL OR "storePriceMillimes" BETWEEN 0 AND "sellingPriceMillimes"
  )
);
