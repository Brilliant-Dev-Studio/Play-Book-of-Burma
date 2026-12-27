import type { Prisma } from "@prisma/client";

/**
 * Mobile category chips are industries *or* playbooks, but the app passes every chip back the
 * same way: `?industry=<chip.industry>`. A playbook chip's value is this prefix + the playbook
 * id, so installed app builds that only know `industry` still filter playbook chips correctly.
 */
export const PLAYBOOK_CATEGORY_PREFIX = "playbook:";
/** Same idea for skillset chips: `skillset:<id>`. */
export const SKILLSET_CATEGORY_PREFIX = "skillset:";

/**
 * Where-clause for `?industry=` (industry name, `playbook:<id>` or `skillset:<id>`) and
 * `?playbook=<id>`.
 */
export function videoCategoryWhere(searchParams: URLSearchParams): Prisma.VideoWhereInput {
  const industry = searchParams.get("industry") || undefined;
  let playbookId = searchParams.get("playbook") || undefined;
  let industryName = industry;
  let skillsetId: string | undefined;
  if (industry?.startsWith(PLAYBOOK_CATEGORY_PREFIX)) {
    playbookId = industry.slice(PLAYBOOK_CATEGORY_PREFIX.length);
    industryName = undefined;
  } else if (industry?.startsWith(SKILLSET_CATEGORY_PREFIX)) {
    skillsetId = industry.slice(SKILLSET_CATEGORY_PREFIX.length);
    industryName = undefined;
  }
  return {
    ...(industryName ? { industry: { name: industryName } } : {}),
    ...(skillsetId ? { skillsetId } : {}),
    ...(playbookId ? { playbooks: { some: { id: playbookId } } } : {}),
  };
}
