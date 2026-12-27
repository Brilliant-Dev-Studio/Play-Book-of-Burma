import { prisma } from "@/lib/prisma";
import { TaxonomyManager } from "@/app/admin/components/taxonomy-manager";
import { saveSkillset, deleteSkillset } from "./actions";

export default async function AdminSkillsetsPage() {
  const rows = await prisma.skillset.findMany({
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
      title="Skillsets"
      subtitle="Course skill categories that videos can be filed under. Tick “Mobile” to also show one as a chip in the mobile app (after “Newly Added” and playbooks, before industries, in Order), and set a Mobile name to label it there."
      mobileFields
      items={items}
      save={saveSkillset}
      remove={deleteSkillset}
    />
  );
}
