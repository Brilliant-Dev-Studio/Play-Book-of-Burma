"use client";

import { useEffect, useRef, useState } from "react";
import type { Submission } from "@/app/admin/components/submissions-table";
import { regenerateTempPassword } from "@/app/admin/users/actions";

function IconX({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M18 6L6 18M6 6l12 12" />
    </svg>
  );
}

function IconZoom() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden>
      <circle cx="11" cy="11" r="8" />
      <path d="M21 21l-4.35-4.35M11 8v6M8 11h6" />
    </svg>
  );
}

function ScreenshotLightbox({ src, onClose }: { src: string; onClose: () => void }) {
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ startX: number; startY: number; ox: number; oy: number } | null>(null);
  const imgRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Scroll to zoom
  function onWheel(e: React.WheelEvent) {
    e.preventDefault();
    setScale((s) => Math.min(5, Math.max(1, s - e.deltaY * 0.002)));
    if (scale <= 1) setOffset({ x: 0, y: 0 });
  }

  // Double-click to toggle zoom
  function onDblClick() {
    if (scale > 1) {
      setScale(1);
      setOffset({ x: 0, y: 0 });
    } else {
      setScale(2.5);
    }
  }

  // Drag to pan
  function onMouseDown(e: React.MouseEvent) {
    if (scale <= 1) return;
    e.preventDefault();
    dragRef.current = { startX: e.clientX, startY: e.clientY, ox: offset.x, oy: offset.y };
  }
  function onMouseMove(e: React.MouseEvent) {
    if (!dragRef.current) return;
    setOffset({
      x: dragRef.current.ox + e.clientX - dragRef.current.startX,
      y: dragRef.current.oy + e.clientY - dragRef.current.startY,
    });
  }
  function onMouseUp() { dragRef.current = null; }

  // Touch drag
  const touchRef = useRef<{ startX: number; startY: number; ox: number; oy: number } | null>(null);
  function onTouchStart(e: React.TouchEvent) {
    if (scale <= 1) return;
    const t = e.touches[0];
    touchRef.current = { startX: t.clientX, startY: t.clientY, ox: offset.x, oy: offset.y };
  }
  function onTouchMove(e: React.TouchEvent) {
    if (!touchRef.current) return;
    e.preventDefault();
    const t = e.touches[0];
    setOffset({
      x: touchRef.current.ox + t.clientX - touchRef.current.startX,
      y: touchRef.current.oy + t.clientY - touchRef.current.startY,
    });
  }
  function onTouchEnd() { touchRef.current = null; }

  return (
    <div
      className="fixed inset-0 z-999 flex items-center justify-center bg-black/90 backdrop-blur-sm"
      onClick={onClose}
    >
      {/* Close button */}
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-sm transition-colors hover:bg-white/20"
      >
        <IconX className="h-5 w-5" />
      </button>

      {/* Zoom hint */}
      <p className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-4 py-1.5 text-xs text-white/60 backdrop-blur-sm select-none">
        Scroll to zoom · Double-click to toggle · Drag to pan
      </p>

      {/* Image container */}
      <div
        ref={imgRef}
        className="relative max-h-[90vh] max-w-[90vw] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        onWheel={onWheel}
        onDoubleClick={onDblClick}
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={onMouseUp}
        onMouseLeave={onMouseUp}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        style={{ cursor: scale > 1 ? "grab" : "zoom-in" }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt="Payment screenshot"
          draggable={false}
          className="block max-h-[90vh] max-w-[90vw] select-none rounded-lg object-contain shadow-2xl"
          style={{
            transform: `scale(${scale}) translate(${offset.x / scale}px, ${offset.y / scale}px)`,
            transition: dragRef.current ? "none" : "transform 0.15s ease-out",
            transformOrigin: "center center",
          }}
        />
      </div>
    </div>
  );
}

const inputClass =
  "mt-1 w-full rounded-md border border-white/15 bg-black/40 px-3 py-2 text-sm text-white outline-none transition-colors focus:border-coral disabled:opacity-60";
const labelClass = "block text-xs font-semibold uppercase tracking-[0.14em] text-white/55";

export function ApproveSubmissionModal({
  submission,
  onClose,
  onReviewed,
}: {
  submission: Submission;
  onClose: () => void;
  onReviewed?: () => void;
}) {
  // Approved submissions are final; rejected ones can be edited and approved again.
  const readOnly = submission.status === "APPROVED";
  const wasRejected = submission.status === "REJECTED";

  const [email, setEmail] = useState(submission.email);
  const [displayName, setDisplayName] = useState(submission.fullName);
  const [plan, setPlan] = useState<Submission["plan"]>(submission.plan);
  const [amount, setAmount] = useState(submission.amount);
  const [adminNote, setAdminNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{
    email: string;
    displayName: string | null;
    tempPassword: string;
  } | null>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [stashCopied, setStashCopied] = useState(false);
  const [regenerated, setRegenerated] = useState<string | null>(null);
  const [regenerating, setRegenerating] = useState(false);
  const [regenError, setRegenError] = useState<string | null>(null);

  const stashedTempPassword = regenerated ?? submission.tempPassword ?? null;

  async function copyStash() {
    if (!stashedTempPassword) return;
    const text = `Email: ${submission.email}\nTemporary password: ${stashedTempPassword}`;
    try {
      await navigator.clipboard.writeText(text);
      setStashCopied(true);
      setTimeout(() => setStashCopied(false), 1800);
    } catch {}
  }

  async function doRegenerate() {
    if (!submission.resultingUserId) return;
    if (!confirm("Generate a new one-time password? The user's current password will stop working.")) return;
    setRegenError(null);
    setRegenerating(true);
    try {
      const result = await regenerateTempPassword(submission.resultingUserId);
      if (!result.ok) {
        setRegenError(result.error);
        return;
      }
      setRegenerated(result.tempPassword);
    } catch (err) {
      setRegenError(err instanceof Error ? err.message : "Failed to regenerate.");
    } finally {
      setRegenerating(false);
    }
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !busy) closeAndRefresh();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, busy]);

  async function doApprove() {
    setError(null);
    const amountMmk = Number(amount.replace(/[^\d]/g, ""));
    if (!Number.isFinite(amountMmk) || amountMmk < 0) {
      setError("Amount must be a positive number.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/submissions/${submission.id}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          displayName,
          plan: plan === "6 Months" ? "SIX_MONTHS" : "TWELVE_MONTHS",
          amountMmk,
          adminNote: adminNote || undefined,
        }),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? "Approval failed.");
      const data = (await res.json()) as {
        email: string;
        displayName: string | null;
        tempPassword: string;
      };
      setCreated(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Approval failed.");
    } finally {
      setBusy(false);
    }
  }

  async function copyCreds() {
    if (!created) return;
    const text = `Email: ${created.email}\nTemporary password: ${created.tempPassword}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  }

  function closeAndRefresh() {
    if (created) onReviewed?.();
    else onClose();
  }

  async function doReject() {
    setError(null);
    if (!confirm("Reject this submission? The user will not be notified automatically.")) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/submissions/${submission.id}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminNote: adminNote || undefined }),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? "Reject failed.");
      onReviewed?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reject failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={busy ? undefined : closeAndRefresh}
        aria-hidden
      />
      <div className="relative z-10 flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-zinc-950 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 px-6 py-4">
          <div>
            <p className="font-code text-xs text-white/55">{submission.id}</p>
            <h2 className="font-[family-name:var(--font-rwst-stack)] text-xl font-bold tracking-tight text-white">
              {readOnly ? "Submission detail" : wasRejected ? "Edit rejected submission" : "Review submission"}
            </h2>
            <p className="text-xs text-white/55">Submitted {submission.submittedAt}</p>
          </div>
          <button
            type="button"
            onClick={closeAndRefresh}
            disabled={busy}
            aria-label="Close"
            className="flex h-9 w-9 items-center justify-center rounded-md text-white/60 transition-colors hover:bg-white/[0.06] hover:text-white disabled:opacity-50"
          >
            <IconX className="h-4 w-4" />
          </button>
        </div>

        <div className="grid flex-1 grid-cols-1 gap-6 overflow-y-auto px-6 py-6 lg:grid-cols-[260px_1fr]">
          <div>
            <p className={labelClass}>Payment screenshot</p>
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              aria-label="View full screenshot"
              className="group mt-2 block w-full cursor-zoom-in overflow-hidden rounded-lg border border-white/10 bg-black/40 transition-colors hover:border-white/30"
            >
              <div className="relative aspect-3/4 w-full">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={submission.screenshotUrl}
                  alt="Payment screenshot"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <div className="absolute inset-0 flex items-center justify-center bg-black/0 transition-colors group-hover:bg-black/40">
                  <span className="flex items-center gap-1.5 rounded-full bg-black/70 px-3 py-1.5 text-xs font-semibold text-white opacity-0 backdrop-blur-sm transition-opacity group-hover:opacity-100">
                    <IconZoom />
                    Zoom
                  </span>
                </div>
              </div>
            </button>
            {lightboxOpen && (
              <ScreenshotLightbox
                src={submission.screenshotUrl}
                onClose={() => setLightboxOpen(false)}
              />
            )}
            <div className="mt-4 space-y-3 text-xs">
              <div>
                <p className={labelClass}>Method</p>
                <p className="mt-1 text-sm font-semibold text-white">{submission.paymentMethod}</p>
              </div>
              <div>
                <p className={labelClass}>Phone</p>
                <p className="mt-1 text-sm text-white/90">{submission.phone}</p>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            {created ? (
              <div className="space-y-3 rounded-lg border border-emerald-400/40 bg-emerald-400/10 p-4">
                <div>
                  <p className="text-sm font-bold text-emerald-200">
                    Account created
                  </p>
                  <p className="mt-0.5 text-xs text-emerald-100/80">
                    The user will be prompted to change this password on first login.
                  </p>
                </div>
                <div className="space-y-2 rounded-md border border-white/10 bg-black/40 p-3">
                  <div>
                    <p className={labelClass}>Email (login)</p>
                    <p className="mt-1 break-all font-code text-sm text-white">{created.email}</p>
                  </div>
                  <div>
                    <p className={labelClass}>Temporary password</p>
                    <p className="mt-1 font-code text-sm text-white">{created.tempPassword}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={copyCreds}
                  className="w-full rounded-md border border-white/15 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-white/85 transition-colors hover:bg-white/[0.08]"
                >
                  {copied ? "Copied!" : "Copy credentials"}
                </button>
              </div>
            ) : readOnly && submission.status === "APPROVED" && stashedTempPassword ? (
              <div className="space-y-3 rounded-lg border border-butter/40 bg-butter/10 p-4">
                <div>
                  <p className="text-sm font-bold text-butter">
                    {regenerated ? "New one-time password issued" : "Temporary password still active"}
                  </p>
                  <p className="mt-0.5 text-xs text-butter/80">
                    {regenerated
                      ? "Share this with the user. Their previous password no longer works."
                      : "This user hasn’t changed their first-login password yet. Share it again if they lost it."}
                  </p>
                </div>
                <div className="space-y-2 rounded-md border border-white/10 bg-black/40 p-3">
                  <div>
                    <p className={labelClass}>Email (login)</p>
                    <p className="mt-1 break-all font-code text-sm text-white">{submission.email}</p>
                  </div>
                  <div>
                    <p className={labelClass}>Temporary password</p>
                    <p className="mt-1 font-code text-sm text-white">{stashedTempPassword}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={copyStash}
                  className="w-full rounded-md border border-white/15 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-white/85 transition-colors hover:bg-white/[0.08]"
                >
                  {stashCopied ? "Copied!" : "Copy credentials"}
                </button>
              </div>
            ) : readOnly &&
              submission.status === "APPROVED" &&
              submission.mustChangePassword &&
              submission.resultingUserId ? (
              <div className="space-y-3 rounded-lg border border-butter/40 bg-butter/10 p-4">
                <div>
                  <p className="text-sm font-bold text-butter">
                    One-time password not on file
                  </p>
                  <p className="mt-0.5 text-xs text-butter/80">
                    This account was created before passwords were stashed. The user still hasn’t logged in — issue a new one-time password to share with them.
                  </p>
                </div>
                {regenError && (
                  <p className="rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                    {regenError}
                  </p>
                )}
                <button
                  type="button"
                  onClick={doRegenerate}
                  disabled={regenerating}
                  className="w-full rounded-md bg-butter px-3 py-2 text-xs font-bold text-black transition-colors hover:bg-butter/90 disabled:opacity-60"
                >
                  {regenerating ? "Generating…" : "Generate new one-time password"}
                </button>
              </div>
            ) : readOnly &&
              submission.status === "APPROVED" &&
              submission.mustChangePassword === false ? (
              <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
                User has set their own password.
              </p>
            ) : (
              !readOnly &&
              (wasRejected ? (
                <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                  This submission was rejected. You can edit the fields below and approve it to create
                  the account.
                </p>
              ) : (
                <p className="rounded-lg border border-coral/30 bg-coral/10 px-3 py-2 text-xs text-coral">
                  These fields are auto-filled from the submission. You can edit them before approving.
                </p>
              ))
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className={labelClass}>Display name</label>
                <input
                  className={inputClass}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  disabled={readOnly || busy || created !== null}
                />
              </div>
              <div>
                <label className={labelClass}>Email (login)</label>
                <input
                  type="email"
                  className={inputClass}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={readOnly || busy || created !== null}
                />
              </div>
              <div>
                <label className={labelClass}>Plan</label>
                <select
                  className={inputClass}
                  value={plan}
                  onChange={(e) => setPlan(e.target.value as Submission["plan"])}
                  disabled={readOnly || busy || created !== null}
                >
                  <option value="6 Months">6 Months</option>
                  <option value="12 Months">12 Months</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>Amount (MMK)</label>
                <input
                  className={inputClass}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  disabled={readOnly || busy || created !== null}
                />
              </div>
            </div>

            <div>
              <p className={labelClass}>Note from user</p>
              <p className="mt-1 whitespace-pre-wrap break-words rounded-md border border-white/10 bg-black/30 px-3 py-2 text-sm text-white/80">
                {submission.note || <span className="text-white/35">No note provided.</span>}
              </p>
            </div>

            <div>
              <label className={labelClass}>Admin note (internal)</label>
              <textarea
                rows={2}
                className={inputClass}
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
                placeholder="Optional context for the approval / rejection."
                disabled={readOnly || busy || created !== null}
              />
            </div>

            {!readOnly && (
              <div className="rounded-lg border border-white/10 bg-black/40 p-3 text-[11px] text-white/60">
                On approve, a user account is created with a generated temporary password
                (printed to the server console — wire SMTP in <code className="rounded bg-black px-1 py-0.5 font-mono text-white/80">lib/server/email.ts</code> for real delivery).
              </div>
            )}

            {error && (
              <div className="rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">
                {error}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-white/10 bg-black/40 px-6 py-4">
          <button
            type="button"
            onClick={closeAndRefresh}
            disabled={busy}
            className="rounded-md border border-white/15 bg-white/[0.04] px-4 py-2 text-sm font-semibold text-white/80 transition-colors hover:bg-white/[0.08] disabled:opacity-60"
          >
            {created ? "Done" : "Close"}
          </button>
          {!readOnly && !created && (
            <div className="flex items-center gap-2">
              {!wasRejected && (
                <button
                  type="button"
                  onClick={doReject}
                  disabled={busy}
                  className="rounded-md border border-red-500/40 bg-red-500/10 px-4 py-2 text-sm font-semibold text-red-300 transition-colors hover:bg-red-500/20 disabled:opacity-60"
                >
                  {busy ? "Working…" : "Reject"}
                </button>
              )}
              <button
                type="button"
                onClick={doApprove}
                disabled={busy}
                className="rounded-md bg-coral px-5 py-2 text-sm font-bold text-black transition-colors hover:bg-coral/90 disabled:opacity-60"
              >
                {busy ? "Approving…" : "Approve & create account"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
