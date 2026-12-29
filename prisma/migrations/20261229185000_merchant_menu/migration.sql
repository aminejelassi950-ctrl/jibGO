ALTER TABLE "Store" ADD COLUMN "ownerId" TEXT;
CREATE UNIQUE INDEX "Store_ownerId_key" ON "Store"("ownerId");
ALTER TABLE "Store" ADD CONSTRAINT "Store_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Product" ADD COLUMN "photo" BYTEA, ADD COLUMN "imageGenerated" BOOLEAN NOT NULL DEFAULT false;
CREATE TABLE "MenuCategory" (
  "id" TEXT NOT NULL, "storeId" TEXT NOT NULL, "name" TEXT NOT NULL, "sortOrder" INTEGER NOT NULL,
  CONSTRAINT "MenuCategory_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "MenuCategory_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "MenuCategory_storeId_name_key" ON "MenuCategory"("storeId", "name");
CREATE TABLE "MenuOptionTemplate" (
  "id" TEXT NOT NULL, "storeId" TEXT NOT NULL, "name" TEXT NOT NULL, "ingredients" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "harissaDefault" INTEGER, "supplements" JSONB NOT NULL,
  CONSTRAINT "MenuOptionTemplate_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "MenuOptionTemplate_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "MenuOptionTemplate_storeId_name_key" ON "MenuOptionTemplate"("storeId", "name");
CREATE TABLE "MenuPricing" (
  "id" TEXT NOT NULL, "belowFour" INTEGER NOT NULL DEFAULT 500, "throughTen" INTEGER NOT NULL DEFAULT 1000,
  "throughFifteen" INTEGER NOT NULL DEFAULT 1500, "aboveFifteen" INTEGER NOT NULL DEFAULT 2000,
  CONSTRAINT "MenuPricing_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "MenuPricing_nonnegative" CHECK ("belowFour" BETWEEN 0 AND 100000 AND "throughTen" BETWEEN 0 AND 100000 AND "throughFifteen" BETWEEN 0 AND 100000 AND "aboveFifteen" BETWEEN 0 AND 100000)
);
INSERT INTO "MenuPricing" ("id") VALUES ('default');
