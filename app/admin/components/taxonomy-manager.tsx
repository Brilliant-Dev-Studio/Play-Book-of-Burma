"use client";

import { useRouter } from "next/navigation";
import { Fragment, useState, useTransition } from "react";
import { inputClass, labelClass } from "@/app/admin/components/form-field-styles";

export type TaxonomyRow = {
  id: string;
  name: string;
  order: number;
  videoCount: number;
  /** Optional — Industries also count podcasts (they block deletion too). */
  podcastCount?: number;
  /** Industries / Playbooks only (with `mobileFields`): chip text + visibility in the mobile app. */
  mobileLabel?: string;
  showOnMobile?: boolean;
};

type SaveFn = (input: {
  id?: string;
  name: string;
  order: number;
  mobileLabel?: string | null;
  showOnMobile?: boolean;
}) => Promise<{ ok: true; id: string } | { ok: false; errors: string[] }>;

type DeleteFn = (id: string) => Promise<{ ok: true } | { ok: false; error: string }>;

export function TaxonomyManager({
  title,
  subtitle,
  items,
  save,
  remove,
  mobileFields = false,
}: {
  title: string;
  subtitle: string;
  items: TaxonomyRow[];
  save: SaveFn;
  remove: DeleteFn;
  /** Show the "Mobile name" + "Mobile" (show as app chip) columns — Industries / Playbooks. */
  mobileFields?: boolean;
}) {
  const router = useRouter();
  const showPodcasts = items.some((r) => r.podcastCount !== undefined);
  const [pending, startTransition] = useTransition();
  const [newName, setNewName] = useState("");
  const [newOrder, setNewOrder] = useState<number>(items.length);
  const [errors, setErrors] = useState<string[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editOrder, setEditOrder] = useState<number>(0);
  const [rowError, setRowError] = useState<{ id: string; message: string } | null>(null);
  const [newMobileLabel, setNewMobileLabel] = useState("");
  const [newShowOnMobile, setNewShowOnMobile] = useState(false);
  const [editMobileLabel, setEditMobileLabel] = useState("");
  const [editShowOnMobile, setEditShowOnMobile] = useState(false);
  const columnCount = 4 + (showPodcasts ? 1 : 0) + (mobileFields ? 2 : 0);
  const mobileInput = (input: { mobileLabel: string; showOnMobile: boolean }) =>
    mobileFields ? { mobileLabel: input.mobileLabel, showOnMobile: input.showOnMobile } : {};

  function startEdit(row: TaxonomyRow) {
    setEditingId(row.id);
    setEditName(row.name);
    setEditOrder(row.order);
    setEditMobileLabel(row.mobileLabel ?? "");
    setEditShowOnMobile(Boolean(row.showOnMobile));
    setRowError(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditName("");
    setEditOrder(0);
  }

  function onCreate() {
    setErrors([]);
    startTransition(async () => {
      const result = await save({
        name: newName,
        order: Number(newOrder) || 0,
        ...mobileInput({ mobileLabel: newMobileLabel, showOnMobile: newShowOnMobile }),
      });
      if (!result.ok) {
        setErrors(result.errors);
        return;
      }
      setNewName("");
      setNewMobileLabel("");
      setNewShowOnMobile(false);
      setNewOrder(items.length + 1);
      router.refresh();
    });
  }

  function onSaveEdit() {
    if (!editingId) return;
    startTransition(async () => {
      const result = await save({
        id: editingId,
        name: editName,
        order: Number(editOrder) || 0,
        ...mobileInput({ mobileLabel: editMobileLabel, showOnMobile: editShowOnMobile }),
      });
      if (!result.ok) {
        setRowError({ id: editingId, message: result.errors.join(" ") });
        return;
      }
      cancelEdit();
      router.refresh();
    });
  }

  function usageText(row: TaxonomyRow): string | null {
    const parts = [
      row.videoCount > 0 ? `${row.videoCount} video${row.videoCount === 1 ? "" : "s"}` : null,
      (row.podcastCount ?? 0) > 0 ? `${row.podcastCount} podcast${row.podcastCount === 1 ? "" : "s"}` : null,
    ].filter(Boolean);
    return parts.length ? parts.join(" and ") : null;
  }

  function onRemove(row: TaxonomyRow) {
    const usage = usageText(row);
    if (usage) {
      // Warn up front instead of letting the delete fail on the server.
      setRowError({
        id: row.id,
        message: `"${row.name}" can't be deleted yet — it is still used by ${usage}. Move ` +
          `${usage.includes("podcast") && usage.includes("video") ? "them" : "it"} to another ${title.toLowerCase().replace(/s$/, "")} ` +
          `first (Admin → ${usage.includes("podcast") ? "Podcasts" : "Videos"}), then delete.`,
      });
      return;
    }
    if (!confirm(`Delete "${row.name}"?`)) return;
    startTransition(async () => {
      const result = await remove(row.id);
      if (!result.ok) {
        setRowError({ id: row.id, message: result.error });
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      <div>
        <h1 className="font-[family-name:var(--font-rwst-stack)] text-3xl font-bold tracking-tight text-white">
          {title}
        </h1>
        <p className="mt-1 text-sm text-white/55">{subtitle}</p>
      </div>

      {/* Create form */}
      <section className="rounded-2xl border border-white/10 bg-black/30 p-5">
        <h2 className="mb-4 text-base font-bold tracking-tight text-white">Add new</h2>
        {errors.length > 0 && (
          <div className="mb-3 rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
            {errors.join(" ")}
          </div>
        )}
        <div
          className={`grid grid-cols-1 gap-3 ${
            mobileFields ? "sm:grid-cols-[1fr_1fr_100px_auto_auto]" : "sm:grid-cols-[1fr_120px_auto]"
          }`}
        >
          <div>
            <label className={labelClass}>Name</label>
            <input
              className={inputClass}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Education"
            />
          </div>
          {mobileFields ? (
            <div>
              <label className={labelClass}>Mobile name</label>
              <input
                className={inputClass}
                value={newMobileLabel}
                onChange={(e) => setNewMobileLabel(e.target.value)}
                placeholder="Same as name"
              />
            </div>
          ) : null}
          <div>
            <label className={labelClass}>Order</label>
            <input
              type="number"
              className={inputClass}
              value={newOrder}
              onChange={(e) => setNewOrder(Number(e.target.value))}
            />
          </div>
          {mobileFields ? (
            <label className="flex items-end gap-2 pb-2.5 text-sm text-white/80">
              <input
                type="checkbox"
                className="h-4 w-4 accent-coral"
                checked={newShowOnMobile}
                onChange={(e) => setNewShowOnMobile(e.target.checked)}
              />
              Show on mobile
            </label>
          ) : null}
          <div className="flex items-end">
            <button
              type="button"
              onClick={onCreate}
              disabled={pending || !newName.trim()}
              className="w-full rounded-md bg-coral px-4 py-2 text-sm font-bold text-black transition-colors hover:bg-coral/90 disabled:opacity-50"
            >
              {pending ? "Saving…" : "Add"}
            </button>
          </div>
        </div>
      </section>

      {/* List */}
      <section className="overflow-hidden rounded-2xl border border-white/15 bg-black">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-coral text-black">
              <th className="px-4 py-3 text-left font-bold">Name</th>
              {mobileFields ? (
                <>
                  <th className="px-4 py-3 text-left font-bold whitespace-nowrap">Mobile name</th>
                  <th className="px-4 py-3 text-left font-bold whitespace-nowrap">Mobile</th>
                </>
              ) : null}
              <th className="px-4 py-3 text-left font-bold whitespace-nowrap">Order</th>
              <th className="px-4 py-3 text-left font-bold whitespace-nowrap">Videos</th>
              {showPodcasts ? (
                <th className="px-4 py-3 text-left font-bold whitespace-nowrap">Podcasts</th>
              ) : null}
              <th className="px-4 py-3 text-right font-bold whitespace-nowrap">Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 && (
              <tr>
                <td colSpan={columnCount} className="px-4 py-10 text-center text-white/55">
                  No entries yet. Add one above.
                </td>
              </tr>
            )}
            {items.map((row) => {
              const isEditing = editingId === row.id;
              const hasErr = rowError?.id === row.id;
              const usage = usageText(row);
              return (
                <Fragment key={row.id}>
                <tr className="border-t border-white/10 text-white/90">
                  {isEditing ? (
                    <>
                      <td className="px-4 py-3">
                        <input
                          className={inputClass}
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                        />
                      </td>
                      {mobileFields ? (
                        <>
                          <td className="px-4 py-3">
                            <input
                              className={inputClass}
                              value={editMobileLabel}
                              onChange={(e) => setEditMobileLabel(e.target.value)}
                              placeholder={editName || "Same as name"}
                            />
                          </td>
                          <td className="px-4 py-3">
                            <input
                              type="checkbox"
                              aria-label="Show on mobile"
                              className="h-4 w-4 accent-coral"
                              checked={editShowOnMobile}
                              onChange={(e) => setEditShowOnMobile(e.target.checked)}
                            />
                          </td>
                        </>
                      ) : null}
                      <td className="px-4 py-3 whitespace-nowrap">
                        <input
                          type="number"
                          className={`${inputClass} w-24`}
                          value={editOrder}
                          onChange={(e) => setEditOrder(Number(e.target.value))}
                        />
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-white/70">
                        {row.videoCount}
                      </td>
                      {showPodcasts ? (
                        <td className="px-4 py-3 whitespace-nowrap text-white/70">{row.podcastCount ?? 0}</td>
                      ) : null}
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={onSaveEdit}
                          disabled={pending}
                          className="mr-2 rounded-md bg-coral px-3 py-1.5 text-xs font-bold text-black transition-colors hover:bg-coral/90 disabled:opacity-50"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={cancelEdit}
                          disabled={pending}
                          className="rounded-md border border-white/15 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-white/80 transition-colors hover:bg-white/[0.08]"
                        >
                          Cancel
                        </button>
                      </td>
                    </>
                  ) : (
                    <>
                      <td className="px-4 py-3 font-semibold text-white">{row.name}</td>
                      {mobileFields ? (
                        <>
                          <td className="px-4 py-3 text-white/70">
                            {row.mobileLabel || <span className="text-white/35">—</span>}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            {row.showOnMobile ? (
                              <span className="rounded-full bg-coral/15 px-2 py-0.5 text-xs font-semibold text-coral">
                                Shown
                              </span>
                            ) : (
                              <span className="text-xs text-white/35">Hidden</span>
                            )}
                          </td>
                        </>
                      ) : null}
                      <td className="px-4 py-3 whitespace-nowrap text-white/70">{row.order}</td>
                      <td className="px-4 py-3 whitespace-nowrap text-white/70">{row.videoCount}</td>
                      {showPodcasts ? (
                        <td className="px-4 py-3 whitespace-nowrap text-white/70">{row.podcastCount ?? 0}</td>
                      ) : null}
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => startEdit(row)}
                          className="mr-2 rounded-md border border-white/15 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-white/80 transition-colors hover:bg-white/[0.08]"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemove(row)}
                          disabled={pending}
                          title={usage ? `In use by ${usage} — can't be deleted yet` : undefined}
                          className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                            usage
                              ? "border-white/10 bg-white/[0.03] text-white/40 hover:text-white/60"
                              : "border-red-500/40 bg-red-500/10 text-red-300 hover:bg-red-500/20"
                          }`}
                        >
                          Delete
                        </button>
                      </td>
                    </>
                  )}
                </tr>
                {hasErr && (
                  <tr>
                    <td
                      colSpan={columnCount}
                      className="border-t border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200"
                      role="alert"
                    >
                      <span className="mr-1.5" aria-hidden>⚠</span>
                      {rowError!.message}
                      <button
                        type="button"
                        onClick={() => setRowError(null)}
                        className="ml-3 underline underline-offset-2 hover:text-amber-100"
                      >
                        Dismiss
                      </button>
                    </td>
                  </tr>
                )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </section>
    </div>
  );
}
