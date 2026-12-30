ALTER TABLE "Store"
  ADD COLUMN "logoPhoto" BYTEA,
  ADD COLUMN "coverPhoto" BYTEA,
  ADD COLUMN "brandingRequired" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "commissionAcceptedAt" TIMESTAMP(3),
  ADD COLUMN "commissionConsentVersion" TEXT;
