CREATE TYPE "DeliveryOrderStatus" AS ENUM ('PENDING', 'ACCEPTED', 'PICKED_UP');

ALTER TABLE "DeliveryOrder"
  ADD COLUMN "status" "DeliveryOrderStatus" NOT NULL DEFAULT 'PENDING',
  ADD COLUMN "courierId" TEXT,
  ADD COLUMN "acceptedAt" TIMESTAMP(3),
  ADD COLUMN "pickedUpAt" TIMESTAMP(3),
  ADD CONSTRAINT "DeliveryOrder_courierId_fkey" FOREIGN KEY ("courierId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "DeliveryOrder_dispatch_state" CHECK (
    ("status" = 'PENDING' AND "courierId" IS NULL AND "acceptedAt" IS NULL AND "pickedUpAt" IS NULL)
    OR ("status" = 'ACCEPTED' AND "courierId" IS NOT NULL AND "acceptedAt" IS NOT NULL AND "pickedUpAt" IS NULL)
    OR ("status" = 'PICKED_UP' AND "courierId" IS NOT NULL AND "acceptedAt" IS NOT NULL AND "pickedUpAt" IS NOT NULL
      AND "pickedUpAt" >= "acceptedAt")
  );

CREATE INDEX "DeliveryOrder_userId_createdAt_idx" ON "DeliveryOrder"("userId", "createdAt");
CREATE INDEX "DeliveryOrder_status_createdAt_idx" ON "DeliveryOrder"("status", "createdAt");
CREATE INDEX "DeliveryOrder_courierId_createdAt_idx" ON "DeliveryOrder"("courierId", "createdAt");
