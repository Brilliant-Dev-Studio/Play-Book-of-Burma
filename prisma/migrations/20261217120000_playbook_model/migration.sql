-- Playbooks become admin-managed rows (Admin → Playbooks) instead of a one-value enum,
-- and a video can now belong to several playbooks.

-- Every existing video was CEO_PLAYBOOK (the enum's only value); they are re-linked below.
ALTER TABLE "Video" DROP COLUMN "playbook";
DROP TYPE "Playbook";

CREATE TABLE "Playbook" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,
    "mobileLabel" TEXT,
    "showOnMobile" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Playbook_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Playbook_name_key" ON "Playbook"("name");
CREATE INDEX "Playbook_order_idx" ON "Playbook"("order");

CREATE TABLE "_PlaybookToVideo" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_PlaybookToVideo_AB_pkey" PRIMARY KEY ("A","B")
);

CREATE INDEX "_PlaybookToVideo_B_index" ON "_PlaybookToVideo"("B");

ALTER TABLE "_PlaybookToVideo" ADD CONSTRAINT "_PlaybookToVideo_A_fkey" FOREIGN KEY ("A") REFERENCES "Playbook"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "_PlaybookToVideo" ADD CONSTRAINT "_PlaybookToVideo_B_fkey" FOREIGN KEY ("B") REFERENCES "Video"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Seed the playbook that used to be hard-coded and keep every existing video in it.
-- Not shown on mobile yet: the "CEO" industry chip already exists; turn it on in Admin → Playbooks.
INSERT INTO "Playbook" ("id", "name", "order", "mobileLabel", "showOnMobile", "updatedAt")
VALUES ('ceo_playbook', 'CEO Playbook', 0, 'CEO', false, CURRENT_TIMESTAMP);

INSERT INTO "_PlaybookToVideo" ("A", "B")
SELECT 'ceo_playbook', "id" FROM "Video";
