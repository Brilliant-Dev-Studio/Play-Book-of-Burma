"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  IconChevronLeft,
  IconChevronRight,
} from "@/app/components/carousel-chevrons";

export type SkillsetItem = {
  id: string;
  title: string;
  description: string;
};

/**
 * Plain left/right slider (no infinite loop): one card per arrow click, swipe/scroll-snap on
 * touch. The arrows disable at the first/last card and hide when everything already fits.
 */
export function SkillsetCarousel({
  heading,
  items,
  imageUrls,
}: {
  heading?: string;
  items: SkillsetItem[];
  imageUrls: string[];
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLElement | null)[]>([]);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(true);

  const syncEdges = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setAtStart(el.scrollLeft <= 2);
    setAtEnd(el.scrollLeft >= max - 2);
  }, []);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    syncEdges();
    el.addEventListener("scroll", syncEdges, { passive: true });
    window.addEventListener("resize", syncEdges);
    return () => {
      el.removeEventListener("scroll", syncEdges);
      window.removeEventListener("resize", syncEdges);
    };
  }, [syncEdges, items.length]);

  const hasOverflow = !(atStart && atEnd);

  // Entrance animation (fade/slide up) as cards come into view.
  useEffect(() => {
    const nodes = cardRefs.current.filter((n): n is HTMLElement => n !== null);
    if (nodes.length === 0) return;

    // Cards already on screen at mount reveal instantly (no transition) so the
    // entrance animation doesn't visibly "pop" the first row on initial load.
    const viewportHeight = window.innerHeight;
    const alreadyVisible = new Set<HTMLElement>();
    nodes.forEach((node) => {
      const rect = node.getBoundingClientRect();
      if (rect.top < viewportHeight && rect.bottom > 0) {
        node.classList.add("is-visible", "no-entrance-transition");
        alreadyVisible.add(node);
      }
    });

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.2, rootMargin: "0px 0px -40px 0px" },
    );

    nodes.forEach((node) => {
      if (!alreadyVisible.has(node)) observer.observe(node);
    });
    return () => observer.disconnect();
  }, [items.length]);

  function scrollByDir(dir: -1 | 1) {
    const el = scrollerRef.current;
    const card = cardRefs.current[0];
    if (!el || !card) return;
    const gap = Number.parseFloat(getComputedStyle(el).columnGap || "24") || 24;
    el.scrollBy({ left: dir * (card.offsetWidth + gap), behavior: "smooth" });
  }

  const arrowClass =
    "flex h-10 w-10 items-center justify-center rounded-full border border-white/10 text-white transition-colors sm:h-11 sm:w-11";

  return (
    <div>
      {heading || hasOverflow ? (
        <div className="mb-8 flex items-end justify-between gap-4 md:mb-10">
          {heading ? (
            <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl md:text-4xl">
              {heading}
            </h2>
          ) : (
            <span />
          )}
          {hasOverflow ? (
            <div className="flex shrink-0 gap-2">
              <button
                type="button"
                aria-label="Previous skillset"
                onClick={() => scrollByDir(-1)}
                disabled={atStart}
                className={`${arrowClass} bg-white/6 hover:bg-white/12 disabled:cursor-default disabled:opacity-35 disabled:hover:bg-white/6`}
              >
                <IconChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Next skillset"
                onClick={() => scrollByDir(1)}
                disabled={atEnd}
                className={`${arrowClass} bg-white/10 hover:bg-white/16 disabled:cursor-default disabled:opacity-35 disabled:hover:bg-white/10`}
              >
                <IconChevronRight className="h-5 w-5" />
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      <div
        ref={scrollerRef}
        className="-mx-4 flex snap-x snap-mandatory gap-6 overflow-x-auto scrollbar-none py-1 pb-10 pl-6.5 pr-4 sm:-mx-6 sm:gap-7 sm:pb-12 sm:pl-8.5 sm:pr-6 lg:gap-8"
      >
        {items.map((s, i) => {
          return (
            <article
              key={s.id}
              ref={(node) => {
                cardRefs.current[i] = node;
              }}
              style={{ transitionDelay: `${Math.min(i, 6) * 90}ms` }}
              className="skillset-card group relative aspect-3/4 w-[78%] shrink-0 snap-start overflow-hidden rounded-2xl border border-white/12 bg-zinc-900 opacity-0 shadow-[0_16px_48px_rgba(0,0,0,0.5)] transition-[opacity,transform] duration-700 ease-out motion-reduce:transition-none motion-reduce:opacity-100 translate-y-6 sm:w-[46%] lg:w-[31%]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imageUrls[i]}
                alt=""
                className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.04] motion-reduce:group-hover:scale-100"
              />
              <div
                className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,rgba(0,0,0,0.95)_0%,rgba(0,0,0,0.82)_28%,rgba(0,0,0,0.45)_50%,rgba(0,0,0,0.15)_68%,transparent_82%)]"
                aria-hidden
              />
              <span className="absolute left-3 top-3 z-10 flex h-12 w-12 items-center justify-center rounded-full bg-coral text-xl font-bold text-white shadow-[0_4px_14px_rgba(236,113,71,0.5)] sm:left-4 sm:top-4 sm:h-14 sm:w-14 sm:text-2xl">
                {i + 1}
              </span>
              <div className="absolute inset-x-0 bottom-0 z-10 px-5 pb-5 sm:px-6 sm:pb-6">
                <h3 className="line-clamp-2 text-lg font-bold leading-snug tracking-tight text-white sm:text-xl">
                  {s.title}
                </h3>
                <p className="mt-3 line-clamp-4 text-sm leading-relaxed text-white/80 sm:text-[0.95rem]">
                  {s.description}
                </p>
              </div>
            </article>
          );
        })}
      </div>
      <style jsx>{`
        .skillset-card.is-visible {
          opacity: 1;
          transform: translateY(0);
        }
        .skillset-card.no-entrance-transition {
          transition: none;
        }
      `}</style>
    </div>
  );
}
