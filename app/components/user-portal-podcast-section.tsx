"use client";

import { PlayCircle } from "@/app/components/play-circle";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { formatPlayerClock } from "@/lib/format-duration";
import type { HomePodcastGroup, UserPortalPodcastItem } from "@/lib/server/podcasts";
import { usePodcastPlayer } from "@/app/user-portal/podcast-player-context";

/** "1h 4m" / "38m" — compact total length shown before playback starts. */
function formatShortHrsMins(totalSeconds: number): string {
  const mins = Math.max(0, Math.round(totalSeconds / 60));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h > 0) return m > 0 ? `${h}h ${m}m` : `${h}h`;
  return `${Math.max(1, m)}m`;
}

export function PodcastPlayerRow({ item }: { item: UserPortalPodcastItem }) {
  const player = usePodcastPlayer();
  const isCurrent = player.current?.id === item.id;
  const isPlaying = isCurrent && player.isPlaying;
  const currentSec = isCurrent ? player.currentSec : 0;
  const durationSec = isCurrent && player.durationSec ? player.durationSec : item.durationSeconds || 0;

  const [expanded, setExpanded] = useState(false);
  const [isClamped, setIsClamped] = useState(false);
  const descRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const el = descRef.current;
    if (!el) return;
    // Temporarily remove clamp to measure true full height vs clamped height
    el.style.webkitLineClamp = "unset";
    const fullH = el.scrollHeight;
    el.style.webkitLineClamp = "";
    setIsClamped(fullH > el.clientHeight + 2);
  }, [item.description]);

  function toggle() {
    player.playItem(item);
  }

  function seek(e: React.MouseEvent<HTMLDivElement>) {
    if (!isCurrent || !durationSec) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    player.seekTo(ratio * durationSec);
  }

  const pct = durationSec > 0 ? Math.min(100, (currentSec / durationSec) * 100) : 0;
  const totalSecForLabel = durationSec > 0 ? durationSec : item.durationSeconds || 0;
  const timeLabel =
    isCurrent && (isPlaying || currentSec > 0)
      ? `${formatPlayerClock(currentSec)} / ${formatPlayerClock(totalSecForLabel)}`
      : formatShortHrsMins(totalSecForLabel);

  return (
    <article className="flex flex-col gap-5 sm:flex-row sm:items-start sm:gap-7">
      <div className="group w-full max-w-87.5 shrink-0 rounded-2xl border border-white/12 p-1.25 shadow-[0_14px_44px_rgba(0,0,0,0.45)] transition-colors hover:border-white/25 sm:w-87.5">
        <div className="relative aspect-360/230 w-full overflow-hidden rounded-xl bg-white/5">
          <Link
            href={`/user-portal/audio/${item.id}`}
            className="absolute inset-0 z-0 block"
            aria-label={`Open ${item.title}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={item.thumbnailUrl}
              alt=""
              className="absolute inset-0 h-full w-full rounded-xl object-cover object-center opacity-90 transition-transform duration-500 ease-out origin-center scale-[1.18] group-hover:scale-[1.26] group-hover:opacity-100 motion-reduce:scale-[1.18] motion-reduce:transition-none motion-reduce:group-hover:scale-[1.18]"
            />
          </Link>
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              toggle();
            }}
            aria-label={isPlaying ? "Pause" : "Play"}
            className="absolute left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-coral focus-visible:ring-offset-2 focus-visible:ring-offset-transparent"
          >
            <PlayCircle
              size="card"
              frosted="strong"
              playing={isPlaying}
              revealOnHover={!isPlaying}
            />
          </button>
        </div>
      </div>

      <div className="flex min-w-0 flex-1 flex-col pt-0 sm:pt-2">
        <Link
          href={`/user-portal/audio/${item.id}`}
          className="text-xl font-semibold tracking-tight text-white transition-colors hover:text-coral focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral"
        >
          {item.title}
        </Link>
        <p
          ref={descRef}
          className={`mt-2 max-w-[80ch] font-yati text-base leading-relaxed text-white/85 ${
            expanded ? "" : "line-clamp-5"
          }`}
        >
          {item.description}
        </p>
        {(isClamped || expanded) && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="mt-1 self-start text-sm font-semibold text-coral underline decoration-coral/70 underline-offset-4 hover:decoration-coral"
          >
            {expanded ? "Show less" : "Read more"}
          </button>
        )}

        {/* Minimal pill player: play/pause, progress bar, time. */}
        <div className="mt-5 flex w-full max-w-xs items-center gap-3 rounded-full bg-zinc-900 py-2 pl-4 pr-5">
          <button
            type="button"
            onClick={toggle}
            aria-label={isPlaying ? "Pause" : "Play"}
            className="shrink-0 text-white transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral"
          >
            <svg viewBox="0 0 24 24" fill="currentColor" className="h-6 w-6" aria-hidden>
              {isPlaying ? (
                <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" />
              ) : (
                <path d="M7 4.8v14.4a.8.8 0 0 0 1.2.7l11.4-7.2a.8.8 0 0 0 0-1.4L8.2 4.1a.8.8 0 0 0-1.2.7z" />
              )}
            </svg>
          </button>

          <div
            onClick={seek}
            className="relative h-2 flex-1 cursor-pointer overflow-hidden rounded-full bg-white/25"
            role="progressbar"
            aria-label="Playback progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(pct)}
          >
            <div className="h-full rounded-full bg-white" style={{ width: `${pct}%` }} />
          </div>

          <span className="shrink-0 text-sm font-medium tabular-nums text-white">
            {timeLabel}
          </span>
        </div>
      </div>
    </article>
  );
}

// First few episodes inline; "See All (N)" reveals the rest.
const PODCAST_LIMIT = 5;

export function UserPortalPodcastSection({
  groups,
}: {
  groups: HomePodcastGroup[];
}) {
  const labels = useMemo(() => groups.map((g) => g.label), [groups]);
  const [activeTab, setActiveTab] = useState<string>(labels[0] ?? "");
  const [showAll, setShowAll] = useState(false);

  const activeGroup = groups.find((g) => g.label === activeTab) ?? groups[0];
  const allItems = activeGroup?.items ?? [];
  const visibleItems = showAll ? allItems : allItems.slice(0, PODCAST_LIMIT);
  const hiddenCount = allItems.length - PODCAST_LIMIT;

  if (groups.length === 0) {
    return (
      <section className="mt-12 sm:mt-14 md:mt-16">
        <h2 className="text-left text-xl font-semibold tracking-tight text-white sm:text-3xl">
          Listen to Story of Burma Podcast with No Ads
        </h2>
        <div className="mt-8 rounded-2xl border border-white/10 bg-white/4 py-12 text-center text-white/55">
          No podcasts published yet.
        </div>
      </section>
    );
  }

  return (
    <section className="mt-12 sm:mt-14 md:mt-16">
      <h2 className="text-left text-xl font-semibold tracking-tight text-white sm:text-3xl">
        Listen to Story of Burma Podcast with No Ads
      </h2>

      {/* Same tab size/weights as the video "Popular | Newly added" tabs. */}
      <div className="mt-5 flex flex-wrap items-center gap-0 text-[15px] sm:mt-6 sm:text-base">
        {labels.map((label, i) => (
          <span key={label} className="flex items-center">
            {i > 0 && (
              <span className="mx-3 h-4 w-px shrink-0 bg-white/30 sm:mx-4" aria-hidden />
            )}
            <button
              type="button"
              onClick={() => { setActiveTab(label); setShowAll(false); }}
              className={`transition-[color,font-weight] ${
                activeTab === label
                  ? "font-black text-white"
                  : "font-normal text-mist hover:text-white/90"
              }`}
            >
              {label}
            </button>
          </span>
        ))}
      </div>

      <div className="mt-6 space-y-10 sm:mt-8 sm:space-y-12">
        {visibleItems.map((item) => (
          <PodcastPlayerRow key={item.id} item={item} />
        ))}
      </div>

      {hiddenCount > 0 && (
        <button
          type="button"
          onClick={() => setShowAll((v) => !v)}
          aria-expanded={showAll}
          className="mt-8 text-sm font-semibold text-white transition-opacity hover:opacity-75"
        >
          {showAll ? "Show less" : `See All (${allItems.length})`}
        </button>
      )}
    </section>
  );
}
