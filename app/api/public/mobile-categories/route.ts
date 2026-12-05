import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// Category chips for the mobile app's Home / Library rows, managed in Admin → Industries
// ("Show on mobile" + "Mobile name"). The app always puts its own "Newly Added" chip first;
// `industry` is the value to pass back as `?industry=` to /api/public/videos.
export async function GET() {
  const rows = await prisma.industry.findMany({
    where: { showOnMobile: true },
    orderBy: [{ order: "asc" }, { name: "asc" }],
    select: { name: true, mobileLabel: true },
  });

  return NextResponse.json({
    categories: rows.map((r) => ({ industry: r.name, label: r.mobileLabel?.trim() || r.name })),
  });
}
