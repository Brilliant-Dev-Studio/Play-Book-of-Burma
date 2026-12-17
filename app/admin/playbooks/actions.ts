"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/server/auth-helpers";

export type PlaybookFormInput = {
  id?: string;
  name: string;
  order?: number;
  /** Chip text in the mobile app; empty → the playbook name is shown. */
  mobileLabel?: string | null;
  showOnMobile?: boolean;
};

type Result =
  | { ok: true; id: string }
  | { ok: false; errors: string[] };

function revalidatePlaybookPages() {
  revalidatePath("/admin/playbooks");
  revalidatePath("/admin/videos/new");
  revalidatePath("/user-portal");
}

export async function savePlaybook(input: PlaybookFormInput): Promise<Result> {
  await requireAdmin();
  const name = input.name.trim();
  const order = Number.isFinite(input.order) ? Number(input.order) : 0;
  const mobileLabel = input.mobileLabel?.trim() || null;
  const showOnMobile = Boolean(input.showOnMobile);

  if (!name) return { ok: false, errors: ["Name is required."] };

  try {
    const row = input.id
      ? await prisma.playbook.update({
          where: { id: input.id },
          data: { name, order, mobileLabel, showOnMobile },
          select: { id: true },
        })
      : await prisma.playbook.create({
          data: { name, order, mobileLabel, showOnMobile },
          select: { id: true },
        });

    revalidatePlaybookPages();
    return { ok: true, id: row.id };
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return { ok: false, errors: [`"${name}" already exists.`] };
    }
    console.error("savePlaybook error:", err);
    return { ok: false, errors: ["Could not save playbook."] };
  }
}

export async function deletePlaybook(
  id: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  await requireAdmin();
  // Deleting would silently unlink its videos (many-to-many), so make the admin do that first.
  const usage = await prisma.playbook.findUnique({
    where: { id },
    select: { _count: { select: { videos: true } } },
  });
  const videos = usage?._count.videos ?? 0;
  if (videos > 0) {
    return {
      ok: false,
      error: `Cannot delete — still used by ${videos} video${videos === 1 ? "" : "s"}. Remove it from those videos (Admin → Videos) first.`,
    };
  }
  try {
    await prisma.playbook.delete({ where: { id } });
    revalidatePlaybookPages();
    return { ok: true };
  } catch (err) {
    console.error("deletePlaybook error:", err);
    return { ok: false, error: "Could not delete playbook." };
  }
}
