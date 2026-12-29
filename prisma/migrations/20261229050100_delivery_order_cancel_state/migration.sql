ALTER TABLE "DeliveryOrder"
  ADD COLUMN "cancelledAt" TIMESTAMP(3),
  DROP CONSTRAINT "DeliveryOrder_dispatch_state",
  ADD CONSTRAINT "DeliveryOrder_dispatch_state" CHECK (
    ("status" = 'PENDING' AND "courierId" IS NULL AND "acceptedAt" IS NULL AND "pickedUpAt" IS NULL AND "cancelledAt" IS NULL)
    OR ("status" = 'ACCEPTED' AND "courierId" IS NOT NULL AND "acceptedAt" IS NOT NULL AND "pickedUpAt" IS NULL AND "cancelledAt" IS NULL)
    OR ("status" = 'PICKED_UP' AND "courierId" IS NOT NULL AND "acceptedAt" IS NOT NULL AND "pickedUpAt" IS NOT NULL
      AND "pickedUpAt" >= "acceptedAt" AND "cancelledAt" IS NULL)
    OR ("status" = 'CANCELLED' AND "pickedUpAt" IS NULL AND "cancelledAt" IS NOT NULL
      AND (("courierId" IS NULL AND "acceptedAt" IS NULL) OR ("courierId" IS NOT NULL AND "acceptedAt" IS NOT NULL)))
  );
