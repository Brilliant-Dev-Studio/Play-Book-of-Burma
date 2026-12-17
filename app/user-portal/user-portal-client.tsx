"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { UserPortalShell } from "@/app/components/user-portal-shell";
import type { FilterGroup } from "@/app/components/user-portal-sidebar";
import { UserPortalPodcastSection } from "@/app/components/user-portal-podcast-section";
import {
  IconChevronLeft,
  IconChevronRight,
} from "@/app/components/carousel-chevrons";
import type { HomePodcastGroup } from "@/lib/server/podcasts";
import { PlayCircle } from "@/app/components/play-circle";

const LOOP_COPIES = 3;

function CarouselEdgeMasks() {
  return (
    <>
      <div
        className="pointer-events-none absolute inset-y-0 left-0 z-10 w-4 bg-[linear-gradient(90deg,rgba(0,0,0,0.85)_0%,rgba(0,0,0,0.5)_40%,transparent_100%)] sm:w-8 md:w-12 lg:w-24"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute inset-y-0 right-0 z-10 w-4 bg-[linear-gradient(270deg,rgba(0,0,0,0.85)_0%,rgba(0,0,0,0.5)_40%,transparent_100%)] sm:w-8 md:w-12 lg:w-24"
        aria-hidden
      />
    </>
  );
}

export type NewlyAddedItem = {
  id: string;
  thumbnailUrl: string;
  titleLine1: string;
  titleLine2: string;
  instructorName: string;
  instructorTitle: string;
  duration: string;
  /** Names of the playbooks (Admin → Playbooks) this video is in. */
  playbooks: string[];
  industry: string;
  skillset: string;
};

export type ContinueWatchingItem = {
  videoId: string;
  lessonId: string;
  thumbnailUrl: string;
  durationLabel: string;
  progressPct: number;
  author: string;
  subtitle: string;
};


function filterPlaybooks(
  items: NewlyAddedItem[],
  selected: Set<string>,
  filterGroups: FilterGroup[],
): NewlyAddedItem[] {
  if (selected.size === 0) return items;
  const optionsByGroup = new Map<string, Set<string>>();
  for (const g of filterGroups) {
    const sel = g.options.filter((o) => selected.has(o));
    if (sel.length > 0) optionsByGroup.set(g.heading, new Set(sel));
  }
  if (optionsByGroup.size === 0) return items;
  return items.filter((v) => {
    for (const [heading, opts] of optionsByGroup) {
      const values =
        heading === "Industry"
          ? [v.industry]
          : heading === "Skillsets"
            ? [v.skillset]
            : heading === "Playbook"
              ? v.playbooks
              : [];
      if (!values.some((value) => opts.has(value))) return false;
    }
    return true;
  });
}

export function UserPortalClient({
  newlyAdded,
  allPlaybooks,
  filterGroups,
  initialSelected = [],
  continueWatching,
  podcasts,
}: {
  newlyAdded: NewlyAddedItem[];
  allPlaybooks: NewlyAddedItem[];
  filterGroups: FilterGroup[];
  /** Filter options ticked on arrival (e.g. an industry picked on the home hero). */
  initialSelected?: string[];
  continueWatching: ContinueWatchingItem[];
  podcasts: HomePodcastGroup[];
}) {
  const [selected, setSelected] = useState<Set<string>>(() => new Set(initialSelected));

  const hasActiveFilter = selected.size > 0;
  const filteredPlaybooks = filterPlaybooks(allPlaybooks, selected, filterGroups);

  return (
    <UserPortalShell
      filterGroups={filterGroups}
      selected={selected}
      onSelectedChange={setSelected}
    >
      <main className="mx-auto flex min-h-0 w-full max-w-7xl flex-1 flex-col px-4 py-10 sm:px-6 sm:py-12 lg:px-10 lg:py-14">
        {hasActiveFilter ? (
          <FilteredPlaybooksSection items={filteredPlaybooks} />
        ) : (
          <>
            <NewlyAddedSection items={newlyAdded} />
            <WatchAllPlaybooksSection items={allPlaybooks} />
            <ContinuesWatchingSection items={continueWatching} />
            <UserPortalPodcastSection groups={podcasts} />
          </>
        )}
      </main>
    </UserPortalShell>
  );
}

function useInfiniteScroller(itemCount: number, cardSelector: string) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const loopingRef = useRef(false);
  const buttonScrollRef = useRef(false);

  const measureSetWidth = () => {
    const el = scrollerRef.current;
    if (!el) return 0;
    const sets = el.querySelectorAll<HTMLElement>("[data-loop-set]");
    if (sets.length < 2) return sets[0]?.offsetWidth ?? 0;
    return sets[1]!.offsetLeft - sets[0]!.offsetLeft;
  };

  const measureCardStep = () => {
    const el = scrollerRef.current;
    if (!el) return 360;
    const card = el.querySelector<HTMLElement>(cardSelector);
    if (!card) return Math.min(360, el.clientWidth * 0.85);
    const gapSource = card.parentElement ?? el;
    const gap = Number.parseFloat(getComputedStyle(gapSource).gap || "0") || 16;
    return card.offsetWidth + gap;
  };

  const setScrollLeftInstant = (left: number) => {
    const el = scrollerRef.current;
    if (!el) return;
    loopingRef.current = true;
    const prev = el.style.scrollBehavior;
    el.style.scrollBehavior = "auto";
    el.scrollLeft = left;
    el.style.scrollBehavior = prev;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        loopingRef.current = false;
      });
    });
  };

  const normalizeLoopPosition = () => {
    const el = scrollerRef.current;
    if (!el || loopingRef.current || buttonScrollRef.current) return;
    const setWidth = measureSetWidth();
    if (setWidth <= 0) return;
    if (el.scrollLeft >= setWidth * 2 - 2) {
      setScrollLeftInstant(el.scrollLeft - setWidth);
      return;
    }
    if (el.scrollLeft <= 2) {
      setScrollLeftInstant(el.scrollLeft + setWidth);
    }
  };

  const resetToMiddleStart = () => {
    const setWidth = measureSetWidth();
    if (setWidth <= 0) return;
    setScrollLeftInstant(setWidth);
  };

  useLayoutEffect(() => {
    if (itemCount === 0) return;
    resetToMiddleStart();
    const id = window.requestAnimationFrame(() => resetToMiddleStart());
    return () => window.cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemCount]);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el || itemCount === 0) return;

    const onScroll = () => normalizeLoopPosition();
    el.addEventListener("scroll", onScroll, { passive: true });
    const onResize = () => resetToMiddleStart();
    window.addEventListener("resize", onResize);
    return () => {
      el.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemCount]);

  const scrollByDir = useCallback(
    (dir: -1 | 1) => {
      const el = scrollerRef.current;
      if (!el) return;

      const setWidth = measureSetWidth();
      if (setWidth > 0 && el.scrollLeft < 4) {
        setScrollLeftInstant(setWidth);
      }

      const step = measureCardStep();
      const from = el.scrollLeft < 4 && setWidth > 0 ? setWidth : el.scrollLeft;
      const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
      const target = Math.max(0, Math.min(maxScroll, from + dir * step));

      if (Math.abs(target - el.scrollLeft) < 1) {
        if (setWidth > 0) {
          const wrapped = dir === 1 ? from - setWidth : from + setWidth;
          setScrollLeftInstant(Math.max(0, Math.min(maxScroll, wrapped)));
          window.requestAnimationFrame(() => scrollByDir(dir));
        }
        return;
      }

      buttonScrollRef.current = true;
      el.scrollTo({ left: target, behavior: "smooth" });

      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        buttonScrollRef.current = false;
        normalizeLoopPosition();
        el.removeEventListener("scrollend", finish);
      };
      el.addEventListener("scrollend", finish, { once: true });
      window.setTimeout(finish, 500);
    },
    [cardSelector],
  );

  return { scrollerRef, scrollByDir };
}

function NewlyAddedSection({ items }: { items: NewlyAddedItem[] }) {
  const { scrollerRef, scrollByDir } = useInfiniteScroller(
    items.length,
    "[data-card]",
  );

  return (
    <section>
      <div className="mb-5 flex items-end justify-between gap-3 sm:mb-8 sm:gap-4">
        <div className="@container min-w-0 flex-1">
          {/* One line from sm up: size follows this column's width (container query) so the
              sentence — ~22.7em wide in this font — always fits beside the arrows, whether the
              filter sidebar is open or closed. Phones (too narrow for one line) wrap.
              The font has no bold-italic file, so weight comes from a thin same-colour stroke
              (font-bold would be faux-bolded by the browser and smear). */}
          <h2 className="font-hero-display text-[1.5rem] font-normal italic [-webkit-text-stroke:0.025em_currentColor] leading-[1.15] text-white text-balance sm:overflow-hidden sm:text-ellipsis sm:whitespace-nowrap sm:text-[clamp(1rem,4.2cqw,3.25rem)] md:leading-[1.12]">
            If you dream big, will you give us 15 mins a day to change your life?
          </h2>
          <p className="mt-1.5 text-sm font-medium text-white/85 sm:mt-2 sm:text-lg sm:text-white">
            Newly Added to your playbooks
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            aria-label="Scroll left"
            onClick={() => scrollByDir(-1)}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/6 text-white/90 transition-colors hover:bg-white/12 sm:h-11 sm:w-11"
          >
            <IconChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            aria-label="Scroll right"
            onClick={() => scrollByDir(1)}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/10 text-white transition-colors hover:bg-white/16 sm:h-11 sm:w-11"
          >
            <IconChevronRight className="h-5 w-5" />
          </button>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-white/4 py-16 text-center text-white/55">
          No published videos yet.
        </div>
      ) : (
        <div className="relative">
          <div
            ref={scrollerRef}
            className="overflow-x-auto overscroll-x-contain touch-pan-x pb-2 [-ms-overflow-style:none] scrollbar-none [&::-webkit-scrollbar]:hidden"
          >
            <div className="flex w-max gap-4 pr-4 sm:gap-5 sm:pr-6 lg:pr-10">
              {Array.from({ length: LOOP_COPIES }, (_, copy) => (
                <div
                  key={copy}
                  data-loop-set
                  className="flex snap-x snap-mandatory gap-4 sm:gap-5"
                >
                  {items.map((item) => (
                    <PlaybookVideoCard
                      key={`${copy}-${item.id}`}
                      {...item}
                      showNewBadge
                      layout="carousel"
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>
          <CarouselEdgeMasks />
        </div>
      )}
    </section>
  );
}

function WatchAllPlaybooksSection({ items }: { items: NewlyAddedItem[] }) {
  const { scrollerRef, scrollByDir } = useInfiniteScroller(
    items.length,
    "[data-card]",
  );

  return (
    <section className="mt-12 sm:mt-14 md:mt-16">
      <div className="mb-5 flex items-end justify-between gap-4 sm:mb-6">
        <h2 className="text-lg font-bold tracking-tight text-white sm:text-2xl md:text-3xl">
          Watch All the Playbooks
        </h2>
        {items.length > 0 ? (
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              aria-label="Scroll left"
              onClick={() => scrollByDir(-1)}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/6 text-white/90 transition-colors hover:bg-white/12 sm:h-11 sm:w-11"
            >
              <IconChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              aria-label="Scroll right"
              onClick={() => scrollByDir(1)}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/10 text-white transition-colors hover:bg-white/16 sm:h-11 sm:w-11"
            >
              <IconChevronRight className="h-5 w-5" />
            </button>
          </div>
        ) : null}
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-white/4 py-16 text-center text-white/55">
          No published videos yet.
        </div>
      ) : (
        <div className="relative">
          <div
            ref={scrollerRef}
            className="overflow-x-auto overscroll-x-contain touch-pan-x pb-2 [-ms-overflow-style:none] scrollbar-none [&::-webkit-scrollbar]:hidden"
          >
            <div className="flex w-max gap-4 pr-4 sm:gap-5 sm:pr-6 lg:pr-10">
              {Array.from({ length: LOOP_COPIES }, (_, copy) => (
                <div
                  key={copy}
                  data-loop-set
                  className="flex snap-x snap-mandatory gap-4 sm:gap-5"
                >
                  {items.map((item) => (
                    <PlaybookVideoCard
                      key={`${copy}-${item.id}`}
                      {...item}
                      layout="carousel"
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>
          <CarouselEdgeMasks />
        </div>
      )}
    </section>
  );
}

function FilteredPlaybooksSection({ items }: { items: NewlyAddedItem[] }) {
  return (
    <section>
      <h2 className="mb-6 text-lg font-bold tracking-tight text-white sm:mb-8 sm:text-2xl md:text-3xl">
        Filtered Playbooks
      </h2>
      {items.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-white/4 py-16 text-center text-white/55">
          No videos match your filters.
        </div>
      ) : (
        <PlaybookVideoGrid items={items} />
      )}
    </section>
  );
}

function PlaybookVideoGrid({ items }: { items: NewlyAddedItem[] }) {
  return (
    <div className="flex flex-wrap gap-4 sm:gap-5">
      {items.map((item) => (
        <PlaybookVideoCard key={item.id} {...item} layout="grid" />
      ))}
    </div>
  );
}

function PlaybookVideoCard({
  id,
  thumbnailUrl,
  titleLine1,
  titleLine2,
  instructorName,
  instructorTitle,
  duration,
  showNewBadge = false,
  layout = "carousel",
}: NewlyAddedItem & {
  showNewBadge?: boolean;
  layout?: "carousel" | "grid";
}) {
  const layoutClass =
    layout === "carousel"
      ? "w-[314px] shrink-0 snap-start sm:w-[354px] md:w-[362px]"
      : "w-[314px] sm:w-[354px] md:w-[362px]";

  return (
    <div
      className={`group relative flex flex-col overflow-hidden rounded-2xl border border-white/12 bg-black transition-colors hover:border-white/25 ${layoutClass}`}
    >
      {/* Covers the whole card for "see details" — sits below the play button
          (lower z-index) so that button remains independently clickable even
          though it visually overlaps this link. */}
      <a
        href={`/user-portal/click-video-detail?video=${id}`}
        data-card
        className="absolute inset-0 z-10 rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-coral focus-visible:ring-offset-2 focus-visible:ring-offset-black"
        aria-label={`${titleLine1} ${titleLine2}`}
      />

      <div className="relative aspect-3/4 w-full overflow-hidden bg-zinc-900">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={thumbnailUrl}
          alt=""
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.06] motion-reduce:group-hover:scale-100"
        />

        <div
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,rgba(0,0,0,0.92)_0%,rgba(0,0,0,0.72)_22%,rgba(0,0,0,0.35)_45%,rgba(0,0,0,0.12)_62%,transparent_78%)]"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[55%] backdrop-blur-[1.5px]"
          style={{
            maskImage:
              "linear-gradient(to top, black 0%, black 35%, transparent 100%)",
            WebkitMaskImage:
              "linear-gradient(to top, black 0%, black 35%, transparent 100%)",
          }}
          aria-hidden
        />

        {showNewBadge && (
          <span
            className="pointer-events-none absolute left-3 top-3 z-20 -rotate-3 rounded-full bg-coral px-3 py-1 text-sm font-bold italic text-white shadow-[0_4px_14px_rgba(236,113,71,0.5)] sm:left-4 sm:top-4"
            aria-label="Newly added"
          >
            New!
          </span>
        )}

        {/* The one part of the card that jumps straight into playback instead
            of the detail page — higher z-index than the card-wide link above. */}
        <Link
          href={`/user-portal/watch?video=${id}`}
          className="absolute left-1/2 top-1/2 z-30 -translate-x-1/2 -translate-y-1/2 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-coral"
          aria-label={`Play ${titleLine1} ${titleLine2}`}
        >
          <PlayCircle size="card" revealOnHover />
        </Link>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 px-4 pb-2 text-center sm:px-5 sm:pb-3">
          <h3 className="overflow-hidden text-ellipsis text-base font-bold leading-snug tracking-tight text-white [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:2] sm:text-lg">
            {`${titleLine1}${titleLine2 ? " " + titleLine2 : ""}`}
          </h3>
        </div>
      </div>

      <div className="pointer-events-none relative z-10 flex flex-col items-center px-4 pb-4 pt-4 text-center">
        <span className="h-0.75 w-12 shrink-0 bg-coral" aria-hidden />
        <p className="mt-2 text-sm font-semibold leading-snug text-white/90 sm:text-[15px]">
          <span className="block w-full truncate">{instructorName},</span>
          <span className="block w-full truncate">{instructorTitle}</span>
        </p>
        <p className="mt-1 w-full truncate text-xs font-medium text-white/70 sm:text-sm">
          {duration}
        </p>
      </div>
    </div>
  );
}

function ContinuesWatchingSection({
  items,
}: {
  items: ContinueWatchingItem[];
}) {
  const { scrollerRef, scrollByDir } = useInfiniteScroller(
    items.length,
    "[data-cw-card]",
  );

  return (
    <section className="mt-12 sm:mt-14 md:mt-16">
      <div className="mb-5 flex items-end justify-between gap-4 sm:mb-6">
        <h2 className="text-lg font-bold tracking-tight text-white sm:text-2xl md:text-3xl">
          Continues Watching
        </h2>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            aria-label="Scroll left"
            onClick={() => scrollByDir(-1)}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/6 text-white/90 transition-colors hover:bg-white/12 sm:h-11 sm:w-11"
          >
            <IconChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            aria-label="Scroll right"
            onClick={() => scrollByDir(1)}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/10 text-white transition-colors hover:bg-white/16 sm:h-11 sm:w-11"
          >
            <IconChevronRight className="h-5 w-5" />
          </button>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-white/4 py-12 text-center text-white/55">
          Nothing in progress yet — start a lesson to see it here.
        </div>
      ) : (
        <div className="relative">
          <div
            ref={scrollerRef}
            className="overflow-x-auto overscroll-x-contain touch-pan-x pb-2 [-ms-overflow-style:none] scrollbar-none [&::-webkit-scrollbar]:hidden"
          >
            <div className="flex w-max gap-4 pr-4 sm:gap-5 sm:pr-6 lg:pr-10">
              {Array.from({ length: LOOP_COPIES }, (_, copy) => (
                <div
                  key={copy}
                  data-loop-set
                  className="flex snap-x snap-mandatory gap-4 sm:gap-5"
                >
                  {items.map((item) => (
                    <ContinuesWatchingCard
                      key={`${copy}-${item.lessonId}`}
                      {...item}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>
          <CarouselEdgeMasks />
        </div>
      )}
    </section>
  );
}

function ContinuesWatchingCard({
  videoId,
  lessonId,
  thumbnailUrl,
  durationLabel,
  progressPct,
  author,
  subtitle,
}: ContinueWatchingItem) {
  return (
    <a
      href={`/user-portal/watch?video=${videoId}&lesson=${lessonId}`}
      data-cw-card
      className="group flex w-72 shrink-0 snap-start flex-col outline-none focus-visible:ring-2 focus-visible:ring-coral focus-visible:ring-offset-2 focus-visible:ring-offset-black sm:w-80 md:w-88"
    >
      <div className="rounded-2xl border border-white/12 p-1.25 transition-colors group-hover:border-white/25">
        <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-zinc-900">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={thumbnailUrl}
            alt=""
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04] motion-reduce:group-hover:scale-100"
          />
          <span className="absolute bottom-2.5 right-2.5 rounded-md bg-black/75 px-2 py-1 text-xs font-medium text-white">
            {durationLabel}
          </span>
          <div className="absolute inset-x-0 bottom-0 h-1 bg-black/40">
            <div className="h-full bg-coral" style={{ width: `${progressPct}%` }} />
          </div>
        </div>
      </div>
      <div className="mt-3">
        <p className="text-base font-bold tracking-tight text-white">{author}</p>
        <p className="mt-1 text-sm text-white/70">{subtitle}</p>
      </div>
    </a>
  );
}
