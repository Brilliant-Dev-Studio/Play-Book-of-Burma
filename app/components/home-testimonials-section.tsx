"use client";

import Image from "next/image";
import arkarHtutAvatar from "@/app/assets/testimonials/arkar-htut.jpg";
import myaPhuAvatar from "@/app/assets/testimonials/mya-phu.jpg";
import graceWinAvatar from "@/app/assets/testimonials/grace-win.jpg";
import zarNiMyoAvatar from "@/app/assets/testimonials/zar-ni-myo.jpg";

const TESTIMONIALS = [
  {
    name: "Zar Ni Myo,",
    role: "Marketing Manager",
    quote:
      "I am about to start my own business without a plan. After watching these lessons, I picked up the right framework to avoid the risk. It really saves me a lot.",
    avatarUrl: zarNiMyoAvatar,
  },
  {
    name: "Grace Win,",
    role: "Professional",
    quote:
      "Now I understand the importance of cash flow. Best platform for founders.",
    avatarUrl: graceWinAvatar,
  },
  {
    name: "Arkar Htut,",
    role: "Founder",
    quote:
      "Truly inspiring. I live in Mandalay and admire the G&G Convenience Store near my house. This is my first opportunity to learn directly from their CEO.",
    avatarUrl: arkarHtutAvatar,
  },
  {
    name: "Mya Phu,",
    role: "International Student",
    quote:
      "Founder of Rangoon Tea House's advice means a lot to me. I will be more careful about rental prices when opening my dream restaurants.",
    avatarUrl: myaPhuAvatar,
  },
] as const;

function TestimonialCard({
  t,
  isFirst,
}: {
  t: (typeof TESTIMONIALS)[number];
  isFirst?: boolean;
}) {
  return (
    <article
      data-card={isFirst ? true : undefined}
      className="relative w-[280px] shrink-0 snap-start overflow-visible rounded-2xl bg-[#232428] px-6 pb-7 pt-14 text-center text-white shadow-[0_14px_44px_rgba(0,0,0,0.45)] sm:w-[320px] md:w-[340px]"
    >
      <div className="absolute left-[36%] top-[-20%] z-20 h-[100px] w-[100px] overflow-hidden rounded-[100%] border border-white/15 bg-black shadow-[0_12px_28px_rgba(0,0,0,0.55)]">
        <Image
          src={t.avatarUrl}
          alt=""
          width={100}
          height={100}
          className="h-full w-full rounded-[100%] object-cover shadow-[0_16px_32px_rgba(0,0,0,0.65)]"
          placeholder="blur"
        />
      </div>

      <p className="text-sm leading-relaxed mt-2 text-white/85 [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:5] overflow-hidden">
        {t.quote}
      </p>

      <div className="mt-5 text-sm font-semibold text-white/95">{t.name}</div>
      <div className="mt-1 text-sm text-white/75">{t.role}</div>
    </article>
  );
}

export function HomeTestimonialsSection() {
  return (
    <section className="bg-black py-5 md:py-7 lg:py-6 xl:py-9">
      <div className="mx-auto w-full max-w-site px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-left text-lg font-semibold tracking-tight text-white sm:text-xl">
            Feedback of the Audiences
          </h2>
        </div>

        <div className="relative z-0 mt-8 overflow-x-clip overflow-y-visible pb-2 pt-20 md:mt-10 md:pt-24">
          <div className="group relative z-0 flex w-max gap-6 [animation:hero-marquee-left_45s_linear_infinite] hover:[animation-play-state:paused] motion-reduce:[animation-play-state:paused]">
            {[...TESTIMONIALS, ...TESTIMONIALS].map((t, i) => (
              <TestimonialCard
                key={`${t.name}-${i}`}
                t={t}
                isFirst={i === 0}
              />
            ))}
          </div>

          {/* Soft edge feather — light vignette so the rail doesn’t feel boxed in */}
          <div
            className="pointer-events-none absolute inset-y-0 left-0 z-10 w-10 bg-[linear-gradient(to_right,rgba(0,0,0,0.55)_0%,rgba(0,0,0,0.22)_42%,rgba(0,0,0,0.06)_78%,transparent_100%)] sm:w-14 md:w-16"
            aria-hidden
          />
          <div
            className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-[linear-gradient(to_left,rgba(0,0,0,0.55)_0%,rgba(0,0,0,0.22)_42%,rgba(0,0,0,0.06)_78%,transparent_100%)] sm:w-14 md:w-16"
            aria-hidden
          />
        </div>
      </div>
    </section>
  );
}

