import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  PLAYBOOK_CATEGORY_PREFIX,
  SKILLSET_CATEGORY_PREFIX,
} from "@/lib/server/video-category-filter";

// Category chips for the mobile app's Home / Library rows: playbooks (Admin → Playbooks), then
// skillsets (Admin → Skillsets), then industries (Admin → Industries), each where "Mobile" is ticked, labelled with its "Mobile name".
// The app always puts its own "Newly Added" chip first. `industry` is the value to pass back as
// `?industry=` to /api/public/videos — an industry name, `playbook:<id>` for a playbook chip or
// `skillset:<id>` for a skillset chip (kept in the one field so already-installed app builds handle playbook chips unchanged).
export async function GET() {
  const order = [{ order: "asc" as const }, { name: "asc" as const }];
  const select = { id: true, name: true, mobileLabel: true };
  const [playbooks, skillsets, industries] = await Promise.all([
    prisma.playbook.findMany({ where: { showOnMobile: true }, orderBy: order, select }),
    prisma.skillset.findMany({ where: { showOnMobile: true }, orderBy: order, select }),
    prisma.industry.findMany({ where: { showOnMobile: true }, orderBy: order, select }),
  ]);
  const label = (r: { name: string; mobileLabel: string | null }) => r.mobileLabel?.trim() || r.name;

  return NextResponse.json({
    categories: [
      ...playbooks.map((r) => ({
        industry: `${PLAYBOOK_CATEGORY_PREFIX}${r.id}`,
        label: label(r),
        type: "playbook" as const,
      })),
      ...skillsets.map((r) => ({
        industry: `${SKILLSET_CATEGORY_PREFIX}${r.id}`,
        label: label(r),
        type: "skillset" as const,
      })),
      ...industries.map((r) => ({ industry: r.name, label: label(r), type: "industry" as const })),
    ],
  });
}
