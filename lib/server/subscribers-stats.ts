import "server-only";
import { prisma } from "@/lib/prisma";
import { presignGetUrl, PRESIGN_TTL } from "@/lib/server/s3";
import { REGIONS, type Region } from "@/lib/profile-options";

export type WatchHrStats = {
  subscribers: number;
  /** Playbook bucket = audio podcasts. No audio playback tracking yet, so 0 for now. */
  audioHours: number;
  /** SOB bucket = video courses, from WatchProgress (which only tracks video lessons). */
  videoHours: number;
};

export async function getWatchHrStats(): Promise<WatchHrStats> {
  const [subscribers, videoAgg, audioAgg] = await Promise.all([
    prisma.user.count({ where: { role: "USER" } }),
    prisma.watchProgress.aggregate({ _sum: { currentSeconds: true } }),
    prisma.podcastProgress.aggregate({ _sum: { currentSeconds: true } }),
  ]);

  return {
    subscribers,
    audioHours: (audioAgg._sum.currentSeconds ?? 0) / 3600,
    videoHours: (videoAgg._sum.currentSeconds ?? 0) / 3600,
  };
}

function roundHr(hours: number): number {
  return Math.round(hours * 10) / 10;
}

export type WatchHrRow = {
  id: string;
  /** Video or podcast title. */
  name: string;
  industry: string;
  type: "Playbook" | "SOB";
  /** Admin edit page for the underlying video / podcast. */
  href: string;
  thumbnailUrl: string;
  watchHours: number;
  pctOfTotal: number;
};

/**
 * Watch hours per piece of content (each video / podcast episode).
 *  - SOB (video): WatchProgress seconds summed across all of a video's lessons.
 *  - Playbook (audio): PodcastProgress seconds per podcast episode.
 * Sorted by watch hours desc; % of total is share of the grand total across both buckets.
 */
export async function getWatchHrByContent(): Promise<WatchHrRow[]> {
  const [videoProgress, podcastProgress] = await Promise.all([
    prisma.watchProgress.findMany({
      select: {
        currentSeconds: true,
        lesson: {
          select: {
            video: {
              select: {
                id: true,
                titleLine1: true,
                titleLine2: true,
                thumbnailKey: true,
                industry: { select: { name: true } },
              },
            },
          },
        },
      },
    }),
    prisma.podcastProgress.findMany({
      select: {
        currentSeconds: true,
        podcast: {
          select: {
            id: true,
            title: true,
            thumbnailKey: true,
            industry: { select: { name: true } },
          },
        },
      },
    }),
  ]);

  type Acc = Omit<WatchHrRow, "id" | "watchHours" | "pctOfTotal" | "thumbnailUrl"> & {
    thumbnailKey: string;
    seconds: number;
  };
  const byKey = new Map<string, Acc>();

  for (const p of videoProgress) {
    const v = p.lesson.video;
    const key = `v:${v.id}`;
    const entry =
      byKey.get(key) ??
      {
        name: [v.titleLine1, v.titleLine2].filter(Boolean).join(" "),
        industry: v.industry.name,
        type: "SOB" as const,
        href: `/admin/videos/${v.id}`,
        thumbnailKey: v.thumbnailKey,
        seconds: 0,
      };
    entry.seconds += p.currentSeconds;
    byKey.set(key, entry);
  }

  for (const p of podcastProgress) {
    const pod = p.podcast;
    const key = `p:${pod.id}`;
    const entry =
      byKey.get(key) ??
      {
        name: pod.title,
        industry: pod.industry.name,
        type: "Playbook" as const,
        href: `/admin/podcasts/${pod.id}`,
        thumbnailKey: pod.thumbnailKey,
        seconds: 0,
      };
    entry.seconds += p.currentSeconds;
    byKey.set(key, entry);
  }

  const rows = [...byKey.values()]
    .filter((r) => r.seconds > 0)
    .sort((a, b) => b.seconds - a.seconds);

  const grandSeconds = rows.reduce((sum, r) => sum + r.seconds, 0);
  const counters = { Playbook: 0, SOB: 0 };

  return Promise.all(rows.map(async ({ seconds, thumbnailKey, ...r }) => {
    // Build the id before any await: every callback bumps the shared counter synchronously, so
    // reading it after an await would give all rows the final count (duplicate ids/React keys).
    counters[r.type] += 1;
    const prefix = r.type === "Playbook" ? "POB" : "SOB";
    const id = `#${prefix}-${String(counters[r.type]).padStart(3, "0")}`;
    return {
      ...r,
      id,
      thumbnailUrl: await presignGetUrl(thumbnailKey, PRESIGN_TTL.image),
      watchHours: roundHr(seconds / 3600),
      pctOfTotal: grandSeconds > 0 ? Math.round((seconds / grandSeconds) * 100) : 0,
    };
  }));
}

export type WatchHrMonthPoint = {
  month: string;
  total: number;
  playbook: number;
  sob: number;
};

/** Last 7 calendar months of watch hours, bucketed by lastWatchedAt / lastListenedAt. */
export async function getWatchHrMonthlySeries(): Promise<WatchHrMonthPoint[]> {
  const [videoProgress, podcastProgress] = await Promise.all([
    prisma.watchProgress.findMany({
      select: { currentSeconds: true, lastWatchedAt: true },
    }),
    prisma.podcastProgress.findMany({
      select: { currentSeconds: true, lastListenedAt: true },
    }),
  ]);

  const now = new Date();
  const makeBuckets = () => {
    const b: { key: string; label: string; seconds: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      b.push({ key: `${d.getFullYear()}-${d.getMonth()}`, label: d.toLocaleString("en-US", { month: "short" }), seconds: 0 });
    }
    return b;
  };

  const sobBuckets = makeBuckets();
  const pobBuckets = makeBuckets();
  const sobIndex = new Map(sobBuckets.map((b, i) => [b.key, i]));
  const pobIndex = new Map(pobBuckets.map((b, i) => [b.key, i]));

  for (const p of videoProgress) {
    const d = p.lastWatchedAt;
    const i = sobIndex.get(`${d.getFullYear()}-${d.getMonth()}`);
    if (i !== undefined) sobBuckets[i].seconds += p.currentSeconds;
  }
  for (const p of podcastProgress) {
    const d = p.lastListenedAt;
    const i = pobIndex.get(`${d.getFullYear()}-${d.getMonth()}`);
    if (i !== undefined) pobBuckets[i].seconds += p.currentSeconds;
  }

  return sobBuckets.map((b, i) => {
    const sob = roundHr(b.seconds / 3600);
    const playbook = roundHr(pobBuckets[i].seconds / 3600);
    return { month: b.label, sob, playbook, total: roundHr(sob + playbook) };
  });
}

export type DemographicsStats = {
  totalSubscribers: number;
  malePct: number;
  femalePct: number;
  ageBuckets: { label: string; pct: number }[];
  regionBuckets: { label: string; pct: number }[];
};

const AGE_LABELS = ["18-24", "25-34", "35-44", "> 45"] as const;
/** Regions chart: the busiest regions by name, everything else folded into "Others". */
const REGION_CHART_TOP = 4;

function ageBucket(year: number, now: Date): (typeof AGE_LABELS)[number] | null {
  const age = now.getFullYear() - year;
  if (age < 18) return null;
  if (age <= 24) return "18-24";
  if (age <= 34) return "25-34";
  if (age <= 44) return "35-44";
  return "> 45";
}

function pct(n: number, total: number): number {
  if (total === 0) return 0;
  return Math.round((n / total) * 100);
}

export async function getSubscriberDemographics(): Promise<DemographicsStats> {
  const users = await prisma.user.findMany({
    where: { role: "USER" },
    select: { gender: true, birthYear: true, region: true },
  });

  const total = users.length;
  const now = new Date();

  let male = 0;
  let female = 0;
  const ageCounts: Record<(typeof AGE_LABELS)[number], number> = {
    "18-24": 0,
    "25-34": 0,
    "35-44": 0,
    "> 45": 0,
  };
  const regionCounts = new Map<Region, number>();

  for (const u of users) {
    if (u.gender === "MALE") male += 1;
    else if (u.gender === "FEMALE") female += 1;

    if (u.birthYear) {
      const b = ageBucket(u.birthYear, now);
      if (b) ageCounts[b] += 1;
    }

    if (u.region) regionCounts.set(u.region, (regionCounts.get(u.region) ?? 0) + 1);
  }

  const ageTotal = Object.values(ageCounts).reduce((a, b) => a + b, 0);
  const regionTotal = [...regionCounts.values()].reduce((a, b) => a + b, 0);
  // Top named regions (ties keep the list order), then "Others" = OTHER + the rest.
  const ranked = REGIONS.filter((r) => r.value !== "OTHER")
    .map((r) => ({ label: r.label, n: regionCounts.get(r.value) ?? 0 }))
    .sort((a, b) => b.n - a.n);
  const top = ranked.slice(0, REGION_CHART_TOP);
  const othersN = regionTotal - top.reduce((a, r) => a + r.n, 0);

  return {
    totalSubscribers: total,
    malePct: pct(male, total),
    femalePct: pct(female, total),
    ageBuckets: AGE_LABELS.map((label) => ({ label, pct: pct(ageCounts[label], ageTotal) })),
    regionBuckets: [
      ...top.map(({ label, n }) => ({ label, pct: pct(n, regionTotal) })),
      { label: "Others", pct: pct(othersN, regionTotal) },
    ],
  };
}
