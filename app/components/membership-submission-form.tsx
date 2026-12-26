"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  membershipFormFieldClass,
  membershipPayLabelClass,
  membershipFormFileClass,
  membershipFormTextareaClass,
} from "@/app/components/membership-form-field-styles";
import { imageToWebp } from "@/lib/image-to-webp";

const COUNTRY_CODES = [
  { code: "+95",  flag: "🇲🇲", label: "MM" },
  { code: "+66",  flag: "🇹🇭", label: "TH" },
  { code: "+65",  flag: "🇸🇬", label: "SG" },
  { code: "+60",  flag: "🇲🇾", label: "MY" },
  { code: "+62",  flag: "🇮🇩", label: "ID" },
  { code: "+63",  flag: "🇵🇭", label: "PH" },
  { code: "+84",  flag: "🇻🇳", label: "VN" },
  { code: "+86",  flag: "🇨🇳", label: "CN" },
  { code: "+1",   flag: "🇺🇸", label: "US" },
] as const;

async function uploadScreenshot(original: File): Promise<string> {
  // Payment screenshots: keep text legible for admin review (1800px, slightly higher quality).
  const f = await imageToWebp(original, { maxDim: 1800, quality: 0.85 });
  const presign = await fetch("/api/membership/sign-screenshot", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ filename: f.name, contentType: f.type, size: f.size }),
  });
  if (!presign.ok) throw new Error((await presign.json()).error ?? "Could not start upload.");
  const { url, key, headers } = (await presign.json()) as {
    url: string; key: string; headers: Record<string, string>;
  };
  const put = await fetch(url, { method: "PUT", headers, body: f });
  if (!put.ok) throw new Error("Upload failed. Please try again.");
  return key;
}

/**
 * iPhone photos are often HEIC, which only Safari can display. Convert them to JPEG as soon
 * as they're picked, so the preview shows in every browser and admins (on any browser) can
 * open the uploaded screenshot. heic-to is loaded only when a HEIC file is actually picked.
 */
function isHeic(f: File): boolean {
  return /image\/hei[cf]/i.test(f.type) || /\.hei[cf]$/i.test(f.name);
}

async function heicToJpeg(f: File): Promise<File> {
  // heic-to bundles a current libheif (heic2any's is too old for recent iPhone photos).
  const { heicTo } = await import("heic-to");
  const blob = await heicTo({ blob: f, type: "image/jpeg", quality: 0.9 });
  const base = f.name.replace(/\.[^.]+$/, "") || "screenshot";
  return new File([blob], `${base}.jpg`, { type: "image/jpeg", lastModified: Date.now() });
}

type PlanKey = "SIX_MONTHS" | "TWELVE_MONTHS";

export type MembershipFormPlan = { key: PlanKey; label: string; priceMmk: number };

const FALLBACK_PLANS: MembershipFormPlan[] = [
  { key: "SIX_MONTHS", label: "6 Months", priceMmk: 0 },
  { key: "TWELVE_MONTHS", label: "12 Months", priceMmk: 0 },
];

function planOptionLabel(p: MembershipFormPlan): string {
  return p.priceMmk > 0 ? `${p.label} — ${p.priceMmk.toLocaleString("en-US")} MMK` : p.label;
}

export function MembershipSubmissionForm({ plans }: { plans?: MembershipFormPlan[] }) {
  const planOptions = plans && plans.length > 0 ? plans : FALLBACK_PLANS;
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [dialCode, setDialCode] = useState("+95");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [plan, setPlan] = useState<PlanKey>(planOptions[0].key);
  const [file, setFile] = useState<File | null>(null);
  const [preparing, setPreparing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewDialogRef = useRef<HTMLDialogElement>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  // Local preview of the picked screenshot, so the user can check it before submitting.
  const previewUrl = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  async function onPickFile(picked: File | null) {
    setError(null);
    if (!picked || !isHeic(picked)) return setFile(picked);
    setPreparing(true);
    try {
      setFile(await heicToJpeg(picked));
    } catch (err) {
      console.warn("HEIC conversion failed:", err);
      // Conversion failed (corrupt/unsupported HEIC): keep the original so the upload still works.
      setFile(picked);
    } finally {
      setPreparing(false);
    }
  }

  function clearFile() {
    setFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (!name.trim()) return setError("Name is required.");
    if (!email.trim()) return setError("Email is required.");
    if (!phone.trim()) return setError("Phone number is required.");
    if (!file) return setError("Please attach a payment screenshot.");

    setSubmitting(true);
    try {
      const screenshotKey = await uploadScreenshot(file);
      const res = await fetch("/api/membership/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: name.trim(),
          email: email.trim(),
          phone: `${dialCode}${phone.trim()}`,
          plan,
          paymentMethod: "KBZ_PAY",
          screenshotKey,
          note: note.trim() || undefined,
        }),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? "Could not submit.");
      setDone(true);
      setName("");
      setEmail("");
      setPhone("");
      setNote("");
      clearFile();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <div className="rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-5 text-sm text-emerald-200">
        <p className="font-bold">Submitted!</p>
        <p className="mt-1 text-emerald-100/80">
          We&apos;ll verify your payment and email your login details within 30 minutes.
        </p>
        <button
          type="button"
          onClick={() => setDone(false)}
          className="mt-4 rounded-lg border border-white/15 px-4 py-2 text-xs font-semibold text-white/80 transition-colors hover:bg-white/6"
        >
          Submit another
        </button>
      </div>
    );
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={onSubmit}>
      {/* Name */}
      <div>
        <label className={membershipPayLabelClass} htmlFor="pay-name">Name</label>
        <input
          id="pay-name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your full name"
          autoComplete="name"
          className={membershipFormFieldClass}
          disabled={submitting}
          required
        />
      </div>

      {/* Email */}
      <div>
        <label className={membershipPayLabelClass} htmlFor="pay-email">Email</label>
        <input
          id="pay-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          autoComplete="email"
          className={membershipFormFieldClass}
          disabled={submitting}
          required
        />
        <p className="mt-1.5 text-xs leading-relaxed text-white/45">
          This email will be your login — we&apos;ll send your password here.
        </p>
      </div>

      {/* Phone with country code */}
      <div>
        <label className={membershipPayLabelClass} htmlFor="pay-phone">Ph number</label>
        <div className="flex gap-2">
          <select
            value={dialCode}
            onChange={(e) => setDialCode(e.target.value)}
            disabled={submitting}
            aria-label="Country code"
            className="shrink-0 rounded-xl border border-white/[0.12] bg-zinc-950/55 px-3 py-3 text-sm text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] outline-none transition-[border-color,background-color] hover:border-white/[0.2] hover:bg-zinc-950/70 focus:border-coral/50 focus:bg-zinc-950/80 focus:shadow-[0_0_0_3px_rgba(236,113,71,0.2)] disabled:opacity-60"
          >
            {COUNTRY_CODES.map((c) => (
              <option key={c.code} value={c.code} className="bg-zinc-900">
                {c.flag} {c.label} {c.code}
              </option>
            ))}
          </select>
          <input
            id="pay-phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="09xxxxxxxx"
            autoComplete="tel-national"
            className={`${membershipFormFieldClass} flex-1`}
            disabled={submitting}
            required
          />
        </div>
      </div>

      {/* Membership plan */}
      <div>
        <label className={membershipPayLabelClass} htmlFor="pay-plan">Choose your membership</label>
        <div className="relative">
          <select
            id="pay-plan"
            value={plan}
            onChange={(e) => setPlan(e.target.value as PlanKey)}
            disabled={submitting}
            className={`${membershipFormFieldClass} cursor-pointer appearance-none pr-11 disabled:opacity-60`}
          >
            {planOptions.map((p) => (
              <option key={p.key} value={p.key} className="bg-zinc-900">
                {planOptionLabel(p)}
              </option>
            ))}
          </select>
          <svg
            className="pointer-events-none absolute right-4 top-1/2 size-4 -translate-y-1/2 text-white/55"
            viewBox="0 0 20 20"
            fill="currentColor"
            aria-hidden
          >
            <path d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.17l3.71-3.94a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06Z" />
          </svg>
        </div>
      </div>

      {/* Screenshot */}
      <div>
        <label className={membershipPayLabelClass} htmlFor="pay-screenshot">Upload payment screenshot</label>
        <div className="relative">
          <input
            ref={fileInputRef}
            id="pay-screenshot"
            type="file"
            accept="image/*"
            onChange={(e) => void onPickFile(e.target.files?.[0] ?? null)}
            className={`${membershipFormFileClass} ${file ? "pr-12" : ""}`}
            disabled={submitting || preparing}
            required
          />
          {file && (
            <button
              type="button"
              onClick={clearFile}
              disabled={submitting}
              aria-label="Remove screenshot"
              className="absolute right-2.5 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full text-white/55 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-coral disabled:opacity-50"
            >
              <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.8} className="size-4" aria-hidden>
                <path d="M5 5l10 10M15 5L5 15" strokeLinecap="round" />
              </svg>
            </button>
          )}
        </div>
        {preparing && (
          <div className="mt-3 flex aspect-[4/3] w-full animate-pulse items-center justify-center rounded-xl border border-white/[0.12] bg-zinc-950/55 text-xs text-white/50">
            Preparing preview…
          </div>
        )}
        {previewUrl && !preparing && (
          <button
            type="button"
            onClick={() => previewDialogRef.current?.showModal()}
            className="mt-3 block w-full cursor-zoom-in overflow-hidden rounded-xl border border-white/[0.12] bg-zinc-200 focus-visible:outline-2 focus-visible:outline-coral"
            aria-label="View screenshot larger"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={previewUrl} alt="Payment screenshot preview" className="block h-auto w-full" />
          </button>
        )}
        {/* Native <dialog>: Esc closes it, focus stays inside, renders above everything. */}
        <dialog
          ref={previewDialogRef}
          onClick={(e) => {
            // Backdrop click (the dialog element itself, not the image) closes it.
            if (e.target === e.currentTarget) e.currentTarget.close();
          }}
          className="m-auto max-h-[92dvh] max-w-[92vw] overflow-visible bg-transparent p-0 backdrop:bg-black/80 backdrop:backdrop-blur-sm"
          aria-label="Payment screenshot"
        >
          {previewUrl && (
            <div className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt="Payment screenshot"
                className="block max-h-[92dvh] max-w-[92vw] rounded-xl bg-zinc-200 object-contain"
              />
              <button
                type="button"
                onClick={() => previewDialogRef.current?.close()}
                aria-label="Close preview"
                className="absolute right-2 top-2 flex size-9 items-center justify-center rounded-full bg-black/70 text-white transition-colors hover:bg-black focus-visible:outline-2 focus-visible:outline-coral"
              >
                <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.8} className="size-4" aria-hidden>
                  <path d="M5 5l10 10M15 5L5 15" strokeLinecap="round" />
                </svg>
              </button>
            </div>
          )}
        </dialog>
      </div>

      {/* Note */}
      <div>
        <label className={membershipPayLabelClass} htmlFor="pay-note">Note</label>
        <textarea
          id="pay-note"
          rows={3}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Anything we should know?"
          className={membershipFormTextareaClass}
          disabled={submitting}
        />
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">
          {error}
        </div>
      )}

      <div className="flex justify-end border-t border-white/[0.08] pt-3">
        <button
          type="submit"
          disabled={submitting || preparing}
          className="rounded-xl bg-coral px-7 py-3 text-sm font-bold uppercase tracking-widest text-white shadow-[0_8px_28px_rgba(236,113,71,0.35)] transition-[transform,box-shadow,opacity] duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_36px_rgba(236,113,71,0.42)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral motion-reduce:hover:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? "SUBMITTING…" : "SUBMIT"}
        </button>
      </div>
    </form>
  );
}
