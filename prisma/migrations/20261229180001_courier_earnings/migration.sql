ALTER TABLE "DeliveryOrder"
  ADD COLUMN "deliveredAt" TIMESTAMP(3),
  ADD COLUMN "restaurantCostMillimes" BIGINT,
  ADD COLUMN "restaurantCostReported" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "courierCommissionMillimes" BIGINT,
  DROP CONSTRAINT "DeliveryOrder_dispatch_state",
  ADD CONSTRAINT "DeliveryOrder_dispatch_state" CHECK (
    ("status" = 'PENDING' AND "courierId" IS NULL AND "acceptedAt" IS NULL AND "pickedUpAt" IS NULL AND "cancelledAt" IS NULL AND "deliveredAt" IS NULL)
    OR ("status" = 'ACCEPTED' AND "courierId" IS NOT NULL AND "acceptedAt" IS NOT NULL AND "pickedUpAt" IS NULL AND "cancelledAt" IS NULL AND "deliveredAt" IS NULL)
    OR ("status" = 'PICKED_UP' AND "courierId" IS NOT NULL AND "acceptedAt" IS NOT NULL AND "pickedUpAt" IS NOT NULL
      AND "pickedUpAt" >= "acceptedAt" AND "cancelledAt" IS NULL AND "deliveredAt" IS NULL)
    OR ("status" = 'DELIVERED' AND "courierId" IS NOT NULL AND "acceptedAt" IS NOT NULL AND "pickedUpAt" IS NOT NULL
      AND "pickedUpAt" >= "acceptedAt" AND "cancelledAt" IS NULL AND "deliveredAt" IS NOT NULL AND "deliveredAt" >= "pickedUpAt")
    OR ("status" = 'CANCELLED' AND "pickedUpAt" IS NULL AND "cancelledAt" IS NOT NULL AND "deliveredAt" IS NULL
      AND (("courierId" IS NULL AND "acceptedAt" IS NULL) OR ("courierId" IS NOT NULL AND "acceptedAt" IS NOT NULL)))
  ),
  ADD CONSTRAINT "DeliveryOrder_financial_state" CHECK (
    ("restaurantCostMillimes" IS NULL OR ("restaurantCostMillimes" >= 0 AND "restaurantCostMillimes" <= "subtotalMillimes"))
    AND (NOT "restaurantCostReported" OR ("status" = 'DELIVERED' AND "restaurantCostMillimes" IS NOT NULL))
    AND (("status" = 'DELIVERED' AND "restaurantCostMillimes" IS NOT NULL AND "courierCommissionMillimes" IS NOT NULL
      AND "courierCommissionMillimes" >= 0 AND "courierCommissionMillimes" <= "subtotalMillimes" - "restaurantCostMillimes")
      OR ("status" <> 'DELIVERED' AND "courierCommissionMillimes" IS NULL))
  );
CREATE INDEX "DeliveryOrder_courierId_deliveredAt_idx" ON "DeliveryOrder"("courierId", "deliveredAt");
