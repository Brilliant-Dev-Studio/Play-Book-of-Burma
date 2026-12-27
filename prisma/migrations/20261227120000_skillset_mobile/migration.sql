-- Skillsets can now be shown as category chips in the mobile app (Admin → Skillsets).
ALTER TABLE "Skillset" ADD COLUMN "mobileLabel" TEXT;
ALTER TABLE "Skillset" ADD COLUMN "showOnMobile" BOOLEAN NOT NULL DEFAULT false;
