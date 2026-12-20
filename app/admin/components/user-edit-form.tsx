"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { inputClass, labelClass } from "@/app/admin/components/form-field-styles";
import {
  updateSubscriber,
  type UpdateSubscriberInput,
} from "@/app/admin/users/actions";

const PLAN_DAYS = { SIX_MONTHS: 182, TWELVE_MONTHS: 365 } as const;

export type UserEditFormInitial = {
  id: string;
  email: string;
  displayName: string;
  phone: string;
  plan: UpdateSubscriberInput["plan"];
  expiresAt: string;
};

function toDateInputValue(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function defaultExpiryForPlan(plan: Exclude<UpdateSubscriberInput["plan"], "NONE">): string {
  return toDateInputValue(new Date(Date.now() + PLAN_DAYS[plan] * 86_400_000));
}

export function UserEditForm({ initial }: { initial: UserEditFormInitial }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);

  const [displayName, setDisplayName] = useState(initial.displayName);
  const [phone, setPhone] = useState(initial.phone);
  const [plan, setPlan] = useState<UpdateSubscriberInput["plan"]>(initial.plan);
  const [expiresAt, setExpiresAt] = useState(initial.expiresAt);
  const [expiryTouched, setExpiryTouched] = useState(Boolean(initial.expiresAt));

  const computedExpiry = useMemo(() => {
    if (plan === "NONE") return "";
    return defaultExpiryForPlan(plan);
  }, [plan]);

  const expiryValue = plan === "NONE" ? "" : expiryTouched ? expiresAt : computedExpiry;

  function submit() {
    setErrors([]);
    setSaved(false);
    startTransition(async () => {
      const result = await updateSubscriber({
        id: initial.id,
        displayName,
        phone: phone || undefined,
        plan,
        expiresAt: expiryValue ? new Date(`${expiryValue}T00:00:00`).toISOString() : undefined,
      });
      if (!result.ok) {
        setErrors(result.errors);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      setSaved(true);
      router.refresh();
    });
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="space-y-6"
    >
      {errors.length > 0 && (
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          <p className="font-semibold">Please fix:</p>
          <ul className="mt-1 list-disc pl-5">
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      )}

      {saved && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
          User updated.
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClass}>Email</label>
          <input className={inputClass} value={initial.email} disabled />
        </div>
        <div>
          <label className={labelClass}>Display name</label>
          <input
            className={inputClass}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
          />
        </div>
        <div>
          <label className={labelClass}>Phone (optional)</label>
          <input
            className={inputClass}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+95 …"
          />
        </div>
        <div>
          <label className={labelClass}>Membership plan</label>
          <select
            className={inputClass}
            value={plan}
            onChange={(e) => {
              const next = e.target.value as UpdateSubscriberInput["plan"];
              setPlan(next);
              setExpiryTouched(false);
              if (next !== "NONE") setExpiresAt(defaultExpiryForPlan(next));
            }}
          >
            <option value="NONE">No membership</option>
            <option value="SIX_MONTHS">6 months</option>
            <option value="TWELVE_MONTHS">12 months</option>
          </select>
        </div>
        {plan !== "NONE" && (
          <div className="sm:col-span-2">
            <label className={labelClass}>Expires at</label>
            <input
              type="date"
              className={inputClass}
              value={expiryValue}
              onChange={(e) => {
                setExpiresAt(e.target.value);
                setExpiryTouched(true);
              }}
            />
            <p className="mt-1 text-[11px] text-white/45">
              Changing the plan resets expiry to today + {PLAN_DAYS[plan]} days unless you pick a
              date.
            </p>
          </div>
        )}
      </div>

      <div className="sticky bottom-0 -mx-8 flex items-center justify-between gap-3 border-t border-white/10 bg-black/80 px-8 py-4 backdrop-blur">
        <Link
          href="/admin/users"
          className="rounded-md border border-white/15 bg-white/[0.04] px-4 py-2 text-sm font-semibold text-white/80 transition-colors hover:bg-white/[0.08]"
        >
          Back to Users
        </Link>
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-coral px-5 py-2 text-sm font-bold text-black transition-colors hover:bg-coral/90 disabled:opacity-50"
        >
          {pending ? "Saving…" : "Save changes"}
        </button>
      </div>
    </form>
  );
}
