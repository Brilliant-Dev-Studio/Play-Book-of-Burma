-- Mobile app category chips are now managed from Admin → Industries.
ALTER TABLE "Industry" ADD COLUMN "mobileLabel" TEXT;
ALTER TABLE "Industry" ADD COLUMN "showOnMobile" BOOLEAN NOT NULL DEFAULT false;

-- Keep the chips the app showed before (hard-coded: CEO, Retail, Technology) visible.
UPDATE "Industry" SET "showOnMobile" = true WHERE "name" IN ('CEO', 'Retail', 'Technology');
