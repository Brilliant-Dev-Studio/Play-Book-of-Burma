import type { Prisma } from "@prisma/client";

/**
 * Mobile category chips are industries *or* playbooks, but the app passes every chip back the
 * same way: `?industry=<chip.industry>`. A playbook chip's value is this prefix + the playbook
 * id, so installed app builds that only know `industry` still filter playbook chips correctly.
 */
export const PLAYBOOK_CATEGORY_PREFIX = "playbook:";

/** Where-clause for `?industry=` (industry name or `playbook:<id>`) and `?playbook=<id>`. */
export function videoCategoryWhere(searchParams: URLSearchParams): Prisma.VideoWhereInput {
  const industry = searchParams.get("industry") || undefined;
  let playbookId = searchParams.get("playbook") || undefined;
  let industryName = industry;
  if (industry?.startsWith(PLAYBOOK_CATEGORY_PREFIX)) {
    playbookId = industry.slice(PLAYBOOK_CATEGORY_PREFIX.length);
    industryName = undefined;
  }
  return {
    ...(industryName ? { industry: { name: industryName } } : {}),
    ...(playbookId ? { playbooks: { some: { id: playbookId } } } : {}),
  };
}
