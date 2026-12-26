/**
 * One-off backfill: submit MediaConvert transcode jobs for existing trailers
 * (Video.trailerKey) that don't have one yet, so the trailer player's Quality
 * menu works for the whole catalog, not just trailers uploaded from now on.
 *
 * Usage:
 *   npm run backfill:trailer-renditions -- --dry-run   # print the plan, submit nothing
 *   npm run backfill:trailer-renditions                # submit for real (idempotent —
 *                                                       # skips trailers that already have a job)
 *   npm run backfill:trailer-renditions -- --all       # force resubmission for every trailer
 *
 * Trailers still at the legacy `<PREFIX>/trailers/...` location are first
 * copied to `<PREFIX>/videos/trailers/...` (and Video.trailerKey updated):
 * the MediaConvert role is denied on `trailers/*` but allowed on `videos/*`.
 * The legacy object is left in place.
 *
 * Completion is picked up by the /api/admin/transcode/poll cron.
 *
 * Self-contained for the same reason as backfill-lesson-renditions.ts
 * (lib/server/* starts with `import "server-only"`, which throws in plain tsx).
 */
import { readFileSync } from "fs";
import { join } from "path";
import { PrismaClient } from "@prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import { CreateJobCommand, DescribeEndpointsCommand, MediaConvertClient } from "@aws-sdk/client-mediaconvert";
import { CopyObjectCommand, S3Client } from "@aws-sdk/client-s3";

function loadEnvFile(filename: string) {
  try {
    const lines = readFileSync(join(process.cwd(), filename), "utf-8").split("\n");
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      let val = trimmed.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) process.env[key] = val;
    }
  } catch {
    // skip
  }
}

loadEnvFile(".env");
loadEnvFile(".env.local");

const prisma = new PrismaClient({
  adapter: new PrismaNeon({
    connectionString: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL,
  }),
});

const DRY_RUN = process.argv.includes("--dry-run");
const FORCE_ALL = process.argv.includes("--all");
const BATCH_SIZE = 5;
const BATCH_PAUSE_MS = 4000;

// Kept in sync by hand with lib/server/mediaconvert.ts's RENDITION_LADDER —
// this script can't import that module (see file header).
const RENDITION_LADDER = [
  { quality: "Q_2160P" as const, height: 2160, maxBitrateKbps: 12_000, audioKbps: 192 },
  { quality: "Q_1080P" as const, height: 1080, maxBitrateKbps: 5_000, audioKbps: 128 },
  { quality: "Q_720P" as const, height: 720, maxBitrateKbps: 3_000, audioKbps: 128 },
  { quality: "Q_480P" as const, height: 480, maxBitrateKbps: 1_500, audioKbps: 128 },
  { quality: "Q_360P" as const, height: 360, maxBitrateKbps: 800, audioKbps: 96 },
];
type RenditionQuality = (typeof RENDITION_LADDER)[number]["quality"];

// Same cap as TRAILER_MAX_HEIGHT_PX in lib/server/mediaconvert.ts: trailers have no
// probed source height, so don't upscale into 2160p.
const TRAILER_MAX_HEIGHT_PX = 1080;

const BUCKET = process.env.AWS_S3_BUCKET ?? "";
const roleArn = process.env.MEDIACONVERT_ROLE_ARN;

function nameModifierFor(quality: RenditionQuality): string {
  return `_${quality.replace("Q_", "").toLowerCase()}`;
}
function baseFilename(sourceKey: string): string {
  return (sourceKey.split("/").pop() ?? sourceKey).replace(/\.[^.]+$/, "");
}
function renditionsFolder(sourceKey: string): string {
  const parts = sourceKey.split("/");
  parts.pop();
  return `${parts.join("/")}/renditions`;
}
function plannedRenditionKeys(sourceKey: string, sourceHeightPx?: number | null) {
  const folder = renditionsFolder(sourceKey);
  const base = baseFilename(sourceKey);
  return RENDITION_LADDER.filter((rung) => !sourceHeightPx || rung.height <= sourceHeightPx).map((rung) => ({
    quality: rung.quality,
    key: `${folder}/${base}${nameModifierFor(rung.quality)}.mp4`,
  }));
}

let cachedClient: MediaConvertClient | null = null;
let cachedEndpoint: string | null = process.env.MEDIACONVERT_ENDPOINT ?? null;

async function getClient(): Promise<MediaConvertClient> {
  if (cachedClient) return cachedClient;
  const credentials =
    process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY
      ? { accessKeyId: process.env.AWS_ACCESS_KEY_ID, secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY }
      : undefined;
  if (!cachedEndpoint) {
    const bootstrap = new MediaConvertClient({ region: process.env.AWS_REGION, credentials });
    const { Endpoints } = await bootstrap.send(new DescribeEndpointsCommand({}));
    const endpoint = Endpoints?.[0]?.Url;
    if (!endpoint) throw new Error("MediaConvert DescribeEndpoints returned no endpoint.");
    cachedEndpoint = endpoint;
  }
  cachedClient = new MediaConvertClient({ region: process.env.AWS_REGION, credentials, endpoint: cachedEndpoint });
  return cachedClient;
}

async function submitTranscodeJob(
  videoId: string,
  sourceKey: string,
  sourceHeightPx?: number | null,
): Promise<string> {
  if (!roleArn) throw new Error("MEDIACONVERT_ROLE_ARN is not configured.");
  const outputs = RENDITION_LADDER.filter((rung) => !sourceHeightPx || rung.height <= sourceHeightPx).map(
    (rung) => ({
      NameModifier: nameModifierFor(rung.quality),
      ContainerSettings: { Container: "MP4" as const },
      VideoDescription: {
        Height: rung.height,
        CodecSettings: {
          Codec: "H_264" as const,
          H264Settings: {
            RateControlMode: "QVBR" as const,
            MaxBitrate: rung.maxBitrateKbps * 1000,
            QvbrSettings: {
              QvbrQualityLevel: rung.height >= 1080 ? 9 : rung.height >= 720 ? 8 : rung.height >= 480 ? 7 : 6,
            },
          },
        },
      },
      AudioDescriptions: [
        {
          AudioSourceName: "Audio Selector 1",
          CodecSettings: {
            Codec: "AAC" as const,
            AacSettings: {
              Bitrate: rung.audioKbps * 1000,
              SampleRate: 48_000,
              CodingMode: "CODING_MODE_2_0" as const,
            },
          },
        },
      ],
    }),
  );

  const client = await getClient();
  const { Job } = await client.send(
    new CreateJobCommand({
      Role: roleArn,
      UserMetadata: { trailerVideoId: videoId },
      Settings: {
        Inputs: [
          {
            FileInput: `s3://${BUCKET}/${sourceKey}`,
            AudioSelectors: { "Audio Selector 1": { DefaultSelection: "DEFAULT" } },
          },
        ],
        OutputGroups: [
          {
            Name: "Renditions",
            OutputGroupSettings: {
              Type: "FILE_GROUP_SETTINGS",
              FileGroupSettings: { Destination: `s3://${BUCKET}/${renditionsFolder(sourceKey)}/` },
            },
            Outputs: outputs,
          },
        ],
      },
    }),
  );
  if (!Job?.Id) throw new Error("MediaConvert CreateJob returned no job id.");
  return Job.Id;
}

const LEGACY_TRAILER_PREFIX = "playbookofburma/trailers/";
const TRAILER_PREFIX = "playbookofburma/videos/trailers/";

let s3Client: S3Client | null = null;

/** Moves a legacy-location trailer under videos/ (copy + DB update); returns the key to transcode. */
async function ensureTranscodableKey(videoId: string, key: string): Promise<string> {
  if (!key.startsWith(LEGACY_TRAILER_PREFIX)) return key;
  const newKey = TRAILER_PREFIX + key.slice(LEGACY_TRAILER_PREFIX.length);
  s3Client ??= new S3Client({
    region: process.env.AWS_REGION,
    credentials:
      process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY
        ? { accessKeyId: process.env.AWS_ACCESS_KEY_ID, secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY }
        : undefined,
  });
  await s3Client.send(
    new CopyObjectCommand({
      Bucket: BUCKET,
      Key: newKey,
      CopySource: `${BUCKET}/${key.split("/").map(encodeURIComponent).join("/")}`,
    }),
  );
  await prisma.video.update({ where: { id: videoId }, data: { trailerKey: newKey } });
  console.log(`  ↪ ${videoId}: copied trailer to ${newKey}`);
  return newKey;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  const videos = await prisma.video.findMany({
    where: FORCE_ALL
      ? { trailerKey: { not: null } }
      : { trailerKey: { not: null }, trailerTranscodeJobId: null },
    select: { id: true, trailerKey: true },
    orderBy: { id: "asc" },
  });

  console.log(`Found ${videos.length} trailer(s) to ${DRY_RUN ? "plan for" : "submit"}.`);
  if (DRY_RUN) {
    videos.forEach((v) => console.log(`  - video ${v.id}: ${v.trailerKey}`));
    await prisma.$disconnect();
    return;
  }

  let submitted = 0;
  let failed = 0;

  for (let i = 0; i < videos.length; i += BATCH_SIZE) {
    const batch = videos.slice(i, i + BATCH_SIZE);
    await Promise.all(
      batch.map(async (video) => {
        try {
          const trailerKey = await ensureTranscodableKey(video.id, video.trailerKey!);
          const jobId = await submitTranscodeJob(video.id, trailerKey, TRAILER_MAX_HEIGHT_PX);
          const planned = plannedRenditionKeys(trailerKey, TRAILER_MAX_HEIGHT_PX);
          await prisma.$transaction([
            prisma.video.update({
              where: { id: video.id },
              data: { trailerTranscodeStatus: "PROCESSING", trailerTranscodeJobId: jobId, trailerTranscodeError: null },
            }),
            ...planned.map((p) =>
              prisma.trailerRendition.upsert({
                where: { videoId_quality: { videoId: video.id, quality: p.quality } },
                create: { videoId: video.id, quality: p.quality, videoKey: p.key, status: "PROCESSING" },
                update: { videoKey: p.key, status: "PROCESSING" },
              }),
            ),
          ]);
          console.log(`  ✓ ${video.id} → job ${jobId}`);
          submitted++;
        } catch (err) {
          console.error(`  ✗ ${video.id}:`, err instanceof Error ? err.message : err);
          await prisma.video
            .update({
              where: { id: video.id },
              data: {
                trailerTranscodeStatus: "FAILED",
                trailerTranscodeError: err instanceof Error ? err.message : String(err),
              },
            })
            .catch(() => {});
          failed++;
        }
      }),
    );
    if (i + BATCH_SIZE < videos.length) await sleep(BATCH_PAUSE_MS);
  }

  console.log(`Done. Submitted ${submitted}, failed ${failed}.`);
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
