-- AlterTable
ALTER TABLE "Video" ADD COLUMN     "trailerTranscodeError" TEXT,
ADD COLUMN     "trailerTranscodeJobId" TEXT,
ADD COLUMN     "trailerTranscodeStatus" "TranscodeStatus" NOT NULL DEFAULT 'PENDING';

-- CreateTable
CREATE TABLE "TrailerRendition" (
    "id" TEXT NOT NULL,
    "videoId" TEXT NOT NULL,
    "quality" "RenditionQuality" NOT NULL,
    "videoKey" TEXT NOT NULL,
    "status" "TranscodeStatus" NOT NULL DEFAULT 'PROCESSING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TrailerRendition_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TrailerRendition_status_idx" ON "TrailerRendition"("status");

-- CreateIndex
CREATE UNIQUE INDEX "TrailerRendition_videoId_quality_key" ON "TrailerRendition"("videoId", "quality");

-- AddForeignKey
ALTER TABLE "TrailerRendition" ADD CONSTRAINT "TrailerRendition_videoId_fkey" FOREIGN KEY ("videoId") REFERENCES "Video"("id") ON DELETE CASCADE ON UPDATE CASCADE;

