import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/server/auth-helpers";
import { prisma } from "@/lib/prisma";

// Mark notifications read: `{ id }` for one, `{ all: true }` for every unread one.
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthenticated." }, { status: 401 });
  if (session.role !== "ADMIN") return NextResponse.json({ error: "Forbidden." }, { status: 403 });

  let body: { id?: unknown; all?: unknown } = {};
  try {
    body = await req.json();
  } catch {}

  const now = new Date();
  if (body.all === true) {
    await prisma.adminNotification.updateMany({ where: { readAt: null }, data: { readAt: now } });
  } else if (typeof body.id === "string" && body.id) {
    await prisma.adminNotification.updateMany({
      where: { id: body.id, readAt: null },
      data: { readAt: now },
    });
  } else {
    return NextResponse.json({ error: "Pass id or all." }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
