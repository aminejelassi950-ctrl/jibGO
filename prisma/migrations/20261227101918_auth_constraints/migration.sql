-- AddForeignKey
ALTER TABLE "VerificationToken" ADD CONSTRAINT "VerificationToken_identifier_fkey" FOREIGN KEY ("identifier") REFERENCES "User"("email") ON DELETE CASCADE ON UPDATE CASCADE;

-- Keep persisted identifiers canonical regardless of their application entry point.
ALTER TABLE "User"
  ADD CONSTRAINT "User_email_normalized" CHECK ("email" = lower(btrim("email")) AND length("email") <= 254),
  ADD CONSTRAINT "User_phone_tunisia" CHECK ("phone" IS NULL OR "phone" ~ '^[+]216[2-9][0-9]{7}$'),
  ADD CONSTRAINT "User_sessionVersion_nonnegative" CHECK ("sessionVersion" >= 0);

ALTER TABLE "UserRole"
  ADD CONSTRAINT "UserRole_client_approved" CHECK ("role" <> 'CLIENT' OR "approval" = 'APPROVED');
