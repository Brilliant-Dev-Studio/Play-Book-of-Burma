import { prisma } from "@/lib/prisma";
import { TaxonomyManager } from "@/app/admin/components/taxonomy-manager";
import { savePlaybook, deletePlaybook } from "./actions";

export default async function AdminPlaybooksPage() {
  const rows = await prisma.playbook.findMany({
    orderBy: [{ order: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      order: true,
      mobileLabel: true,
      showOnMobile: true,
      _count: { select: { videos: true } },
    },
  });

  const items = rows.map((r) => ({
    id: r.id,
    name: r.name,
    order: r.order,
    mobileLabel: r.mobileLabel ?? "",
    showOnMobile: r.showOnMobile,
    videoCount: r._count.videos,
  }));

  return (
    <TaxonomyManager
      title="Playbooks"
      subtitle="Collections of videos, e.g. “CEO Playbook”. Add videos to a playbook in Admin → Videos (a video can be in several). Playbooks are a filter on the website; tick “Mobile” to also show one as a chip in the mobile app (after “Newly Added”, before industries, in Order), and set a Mobile name such as “CEO” to label it there. A playbook that still has videos can't be deleted."
      mobileFields
      items={items}
      save={savePlaybook}
      remove={deletePlaybook}
    />
  );
}
