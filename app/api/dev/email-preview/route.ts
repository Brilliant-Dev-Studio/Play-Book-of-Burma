import { NextRequest, NextResponse } from "next/server";
import { welcomeEmail } from "@/lib/server/email/welcome";
import { resetCodeEmail } from "@/lib/server/email/reset-code";
import { playbookAchievedEmail } from "@/lib/server/email/playbook-achieved";

/**
 * Dev-only preview of the real email templates (same builders the senders use), with sample data.
 *   /api/dev/email-preview?t=welcome | reset | achievement
 * Images load from this dev server (public/email) so undeployed changes show too.
 */
export async function GET(req: NextRequest) {
  if (process.env.NODE_ENV !== "development") {
    return new NextResponse("Not found", { status: 404 });
  }

  const t = req.nextUrl.searchParams.get("t") ?? "welcome";
  const assetBase = req.nextUrl.origin;

  const email =
    t === "welcome"
      ? welcomeEmail("QWERADGF", "Thura Nyi", assetBase)
      : t === "reset"
        ? resetCodeEmail("847291", new Date(Date.now() + 15 * 60_000), assetBase)
        : t === "achievement"
          ? playbookAchievedEmail("The Art of Building a Myanmar Startup", "Thura Nyi", assetBase)
          : null;

  if (!email) {
    return new NextResponse("Use ?t=welcome | reset | achievement", { status: 400 });
  }

  return new NextResponse(email.html, {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}
