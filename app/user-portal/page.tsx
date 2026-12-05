import { prisma } from "@/lib/prisma";
import { displayDurationLabel } from "@/lib/format-duration";
import { presignGetUrl, PRESIGN_TTL } from "@/lib/server/s3";
import { requireSession } from "@/lib/server/auth-helpers";
import { getHomePodcastGroups } from "@/lib/server/podcasts";
import { getUserPortalFilterGroups } from "@/lib/server/user-portal-filters";
import {
  UserPortalClient,
  type ContinueWatchingItem,
  type NewlyAddedItem,
} from "./user-portal-client";

/**
 * `?industry=…` / `?skillset=…` (from the home hero's "Pick the Industry" / "Pick the Skillsets"
 * lists) pre-tick those sidebar filters. Unknown names are ignored.
 */
export default async function UserPortalPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { industry, skillset } = await searchParams;
  const asList = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? [v] : []);
  const requested = { Industry: asList(industry), Skillsets: asList(skillset) };
  const session = await requireSession();
  const [videos, filterGroups, progressRows, podcasts] = await Promise.all([
    prisma.video.findMany({
      where: { status: "PUBLISHED" },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      select: {
        id: true,
        titleLine1: true,
        titleLine2: true,
        thumbnailKey: true,
        durationLabel: true,
        durationSeconds: true,
        playbook: true,
        instructor: { select: { name: true, title: true } },
        industry: { select: { name: true } },
        skillset: { select: { name: true } },
      },
    }),
    getUserPortalFilterGroups(),
    prisma.watchProgress.findMany({
      where: {
        userId: session.uid,
        completedAt: null,
        currentSeconds: { gt: 0 },
      },
      orderBy: { lastWatchedAt: "desc" },
      take: 8,
      select: {
        lessonId: true,
        currentSeconds: true,
        durationSeconds: true,
        lesson: {
          select: {
            order: true,
            title: true,
            durationLabel: true,
            durationSeconds: true,
            video: {
              select: {
                id: true,
                titleLine1: true,
                thumbnailKey: true,
                instructor: { select: { name: true } },
                lessons: { select: { id: true } },
              },
            },
          },
        },
      },
    }),
    getHomePodcastGroups(),
  ]);

  const playbookLabels: Record<string, string> = { CEO_PLAYBOOK: "CEO Playbook" };

  const mapVideo = async (v: (typeof videos)[number]): Promise<NewlyAddedItem> => ({
    id: v.id,
    titleLine1: v.titleLine1,
    titleLine2: v.titleLine2 ?? "",
    instructorName: v.instructor.name,
    instructorTitle: v.instructor.title,
    duration: displayDurationLabel(v.durationLabel, v.durationSeconds),
    thumbnailUrl: await presignGetUrl(v.thumbnailKey, PRESIGN_TTL.image),
    playbook: playbookLabels[v.playbook] ?? v.playbook,
    industry: v.industry.name,
    skillset: v.skillset.name,
  });

  const allPlaybooks = await Promise.all(videos.map(mapVideo));
  const newlyAdded = allPlaybooks.slice(0, 15);

  const continueWatching: ContinueWatchingItem[] = await Promise.all(
    progressRows.map(async (r) => {
      const pct =
        r.durationSeconds > 0
          ? Math.min(100, Math.round((r.currentSeconds / r.durationSeconds) * 100))
          : 0;
      return {
        videoId: r.lesson.video.id,
        lessonId: r.lessonId,
        thumbnailUrl: await presignGetUrl(
          r.lesson.video.thumbnailKey,
          PRESIGN_TTL.image,
        ),
        durationLabel: displayDurationLabel(
          r.lesson.durationLabel,
          r.lesson.durationSeconds,
        ),
        progressPct: pct,
        author: r.lesson.video.instructor.name,
        subtitle: `${r.lesson.video.titleLine1} | Lesson ${r.lesson.order + 1} of ${r.lesson.video.lessons.length}`,
      };
    }),
  );

  return (
    <UserPortalClient
      newlyAdded={newlyAdded}
      allPlaybooks={allPlaybooks}
      filterGroups={filterGroups}
      initialSelected={filterGroups.flatMap((g) =>
        (requested[g.heading as keyof typeof requested] ?? []).filter((name) => g.options.includes(name)),
      )}
      continueWatching={continueWatching}
      podcasts={podcasts}
    />
  );
}
