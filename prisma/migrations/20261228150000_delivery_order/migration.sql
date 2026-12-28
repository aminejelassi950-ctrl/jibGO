CREATE TABLE "DeliveryOrder" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "storeId" TEXT NOT NULL,
  "requestId" TEXT NOT NULL,
  "storeName" TEXT NOT NULL,
  "phone" TEXT NOT NULL,
  "latitude" DOUBLE PRECISION NOT NULL,
  "longitude" DOUBLE PRECISION NOT NULL,
  "items" JSONB NOT NULL,
  "subtotalMillimes" BIGINT NOT NULL,
  "serviceFeeMillimes" INTEGER NOT NULL,
  "deliveryFeeMillimes" INTEGER NOT NULL,
  "totalMillimes" BIGINT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "DeliveryOrder_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "DeliveryOrder_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "DeliveryOrder_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "DeliveryOrder_coordinates_range" CHECK ("latitude" BETWEEN -90 AND 90 AND "longitude" BETWEEN -180 AND 180),
  CONSTRAINT "DeliveryOrder_total" CHECK (
    "subtotalMillimes" > 0 AND "serviceFeeMillimes" >= 0 AND "deliveryFeeMillimes" >= 0
    AND "totalMillimes" = "subtotalMillimes" + "serviceFeeMillimes" + "deliveryFeeMillimes"
  )
);

CREATE UNIQUE INDEX "DeliveryOrder_userId_requestId_key" ON "DeliveryOrder"("userId", "requestId");
CREATE INDEX "DeliveryOrder_storeId_createdAt_idx" ON "DeliveryOrder"("storeId", "createdAt");
