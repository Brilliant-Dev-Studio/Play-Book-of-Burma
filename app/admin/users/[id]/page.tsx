import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { UserEditForm } from "@/app/admin/components/user-edit-form";

function toDateInputValue(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export default async function EditUserPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      email: true,
      displayName: true,
      phone: true,
      role: true,
      membership: {
        select: { plan: true, expiresAt: true },
      },
    },
  });

  if (!user || user.role !== "USER") notFound();

  const plan = user.membership?.plan ?? "NONE";

  return (
    <div className="mx-auto w-full max-w-7xl">
      <div className="mb-6">
        <h1 className="font-[family-name:var(--font-rwst-stack)] text-3xl font-bold tracking-tight text-white">
          Edit User
        </h1>
        <p className="mt-1 text-sm text-white/55">
          Update account details and membership plan.
        </p>
      </div>
      <UserEditForm
        initial={{
          id: user.id,
          email: user.email,
          displayName: user.displayName ?? "",
          phone: user.phone ?? "",
          plan,
          expiresAt: user.membership?.expiresAt
            ? toDateInputValue(user.membership.expiresAt)
            : "",
        }}
      />
    </div>
  );
}
