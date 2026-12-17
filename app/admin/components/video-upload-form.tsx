"use client";

import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { S3Uploader } from "@/app/admin/components/s3-uploader";
import {
  DeferredImageUpload,
  type DeferredImageUploadHandle,
} from "@/app/admin/components/deferred-image-upload";
import { inputClass, labelClass } from "@/app/admin/components/form-field-styles";
import { Repeater } from "@/app/admin/components/repeater";
import { retryTranscode, saveVideo, syncTranscodeStatus, type VideoFormInput } from "@/app/admin/videos/actions";
import { formatDurationHrsMins as formatDuration } from "@/lib/format-duration";

type LessonRow = {
  /** Client-generated for a new row, the real DB id when editing — see LessonInput in actions.ts. */
  id: string;
  title: string;
  videoKey: string;
  videoUrl?: string;
  durationSeconds: number;
  durationLabel: string;
  details: string;
  /** Probed from the browser's <video> element at upload time — see s3-uploader.tsx. */
  sourceHeightPx?: number | null;
  /** Optional per-lesson thumbnail (S3 key); empty = falls back to the video thumbnail. */
  thumbnailKey?: string;
  thumbnailUrl?: string;
  transcodeStatus?: "PENDING" | "PROCESSING" | "READY" | "FAILED";
  transcodeError?: string | null;
};
type SkillsetRow = { title: string; description: string; imageKey: string };

export type VideoFormInitial = Partial<VideoFormInput> & {
  id?: string;
  thumbnailUrl?: string;
  heroImageUrl?: string;
  trailerUrl?: string;
  trailerThumbnailUrl?: string;
  guidebookCoverUrl?: string;
  lessons?: LessonRow[];
};

export type InstructorOption = { id: string; name: string; title: string };

export type TaxonomyOption = { id: string; name: string };

function emptyLesson(): LessonRow {
  return {
    id: crypto.randomUUID(),
    title: "",
    videoKey: "",
    durationSeconds: 0,
    durationLabel: "",
    details: "",
  };
}

const TRANSCODE_STYLES: Record<string, string> = {
  PENDING: "bg-white/10 text-white/60",
  PROCESSING: "bg-amber-500/20 text-amber-300",
  READY: "bg-emerald-500/20 text-emerald-300",
  FAILED: "bg-red-500/20 text-red-300",
};
const TRANSCODE_LABELS: Record<string, string> = {
  PENDING: "Qualities: pending",
  PROCESSING: "Qualities: processing…",
  READY: "Qualities: ready",
  FAILED: "Qualities: failed",
};

function TranscodeRow({
  lessonId,
  status,
  error,
  onUpdate,
}: {
  lessonId: string;
  status?: LessonRow["transcodeStatus"];
  error?: string | null;
  onUpdate: (patch: Partial<Pick<LessonRow, "transcodeStatus" | "transcodeError">>) => void;
}) {
  const [pending, startTransition] = useTransition();
  if (!status) return null; // brand-new row, not saved yet — nothing to show

  function checkStatus() {
    startTransition(async () => {
      const result = await syncTranscodeStatus(lessonId);
      if (result.ok) onUpdate({ transcodeStatus: result.status as LessonRow["transcodeStatus"] });
    });
  }

  function retry() {
    startTransition(async () => {
      const result = await retryTranscode(lessonId);
      onUpdate(
        result.ok
          ? { transcodeStatus: "PROCESSING", transcodeError: null }
          : { transcodeStatus: "FAILED", transcodeError: result.error },
      );
    });
  }

  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${TRANSCODE_STYLES[status]}`}>
        {TRANSCODE_LABELS[status]}
      </span>
      {status === "PROCESSING" && (
        <button
          type="button"
          disabled={pending}
          onClick={checkStatus}
          className="rounded-md border border-white/15 px-2 py-1 text-xs font-semibold text-white/75 transition-colors hover:bg-white/6 disabled:opacity-50"
        >
          {pending ? "Checking…" : "Check status"}
        </button>
      )}
      {status === "FAILED" && (
        <>
          {error && <span className="text-xs text-red-300/80">{error}</span>}
          <button
            type="button"
            disabled={pending}
            onClick={retry}
            className="rounded-md border border-white/15 px-2 py-1 text-xs font-semibold text-white/75 transition-colors hover:bg-white/6 disabled:opacity-50"
          >
            {pending ? "Retrying…" : "Retry transcode"}
          </button>
        </>
      )}
    </div>
  );
}

function emptySkillset(): SkillsetRow {
  return { title: "", description: "", imageKey: "" };
}

export function VideoUploadForm({
  mode,
  initial,
  instructors,
  industries,
  skillsets,
  playbooks,
}: {
  mode: "create" | "edit";
  initial?: VideoFormInitial;
  instructors: InstructorOption[];
  industries: TaxonomyOption[];
  skillsets: TaxonomyOption[];
  playbooks: TaxonomyOption[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<string[]>([]);

  const [titleLine1, setTitleLine1] = useState(initial?.titleLine1 ?? "");
  const [titleLine2, setTitleLine2] = useState(initial?.titleLine2 ?? "");
  const [instructorId, setInstructorId] = useState(initial?.instructorId ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [sidebarTitle, setSidebarTitle] = useState(initial?.sidebarTitle ?? "");
  const [sidebarDescription, setSidebarDescription] = useState(
    initial?.sidebarDescription ?? "",
  );
  // All videos are type=VIDEO now — podcasts have their own admin section.
  const [industryId, setIndustryId] = useState<string>(
    initial?.industryId ?? industries[0]?.id ?? "",
  );
  const [playbookIds, setPlaybookIds] = useState<string[]>(
    // New videos start in the first playbook (they all used to be "CEO Playbook").
    initial?.playbookIds ?? (mode === "create" && playbooks[0] ? [playbooks[0].id] : []),
  );
  const togglePlaybook = (id: string) =>
    setPlaybookIds((prev) => (prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]));
  const [skillsetId, setSkillsetId] = useState<string>(
    initial?.skillsetId ?? skillsets[0]?.id ?? "",
  );
  const [guidebookKey, setGuidebookKey] = useState<string>(initial?.guidebookKey ?? "");
  const [guidebookCoverKey, setGuidebookCoverKey] = useState<string>(initial?.guidebookCoverKey ?? "");
  const [guidebookDescription, setGuidebookDescription] = useState(
    initial?.guidebookDescription ?? "",
  );
  const guidebookCoverRef = useRef<DeferredImageUploadHandle>(null);
  const [guidebookCoverStaged, setGuidebookCoverStaged] = useState(false);

  const existingThumbnailKey = initial?.thumbnailKey ?? "";
  const [thumbStaged, setThumbStaged] = useState(false);
  const thumbnailRef = useRef<DeferredImageUploadHandle>(null);
  const heroImageRef = useRef<DeferredImageUploadHandle>(null);
  const [heroImageStaged, setHeroImageStaged] = useState(false);
  const [trailerKey, setTrailerKey] = useState<string>(initial?.trailerKey ?? "");
  const [trailerThumbnailKey, setTrailerThumbnailKey] = useState<string>(initial?.trailerThumbnailKey ?? "");
  const trailerThumbnailRef = useRef<DeferredImageUploadHandle>(null);
  const [trailerThumbnailStaged, setTrailerThumbnailStaged] = useState(false);

  const [lessons, setLessons] = useState<LessonRow[]>(
    initial?.lessons && initial.lessons.length > 0 ? initial.lessons : [emptyLesson()],
  );
  const [skillsetItems, setSkillsetItems] = useState<SkillsetRow[]>(
    initial?.skillsetItems && initial.skillsetItems.length > 0
      ? initial.skillsetItems
      : [emptySkillset()],
  );

  const hasInstructors = instructors.length > 0;

  const totalDurationSeconds = useMemo(
    () => lessons.reduce((sum, l) => sum + (Number(l.durationSeconds) || 0), 0),
    [lessons],
  );
  const totalDurationLabel = useMemo(
    () => formatDuration(totalDurationSeconds),
    [totalDurationSeconds],
  );

  function buildPayload(
    thumbnailKey: string,
    resolvedHeroImageKey?: string,
    resolvedTrailerThumbnailKey?: string,
    resolvedGuidebookCoverKey?: string,
  ): VideoFormInput {
    return {
      id: initial?.id,
      type: "VIDEO",
      playbookIds,
      industryId,
      skillsetId,
      titleLine1,
      titleLine2: titleLine2 || undefined,
      description,
      sidebarTitle: sidebarTitle || undefined,
      sidebarDescription: sidebarDescription || undefined,
      instructorId,
      thumbnailKey,
      heroImageKey: (resolvedHeroImageKey ?? initial?.heroImageKey) || undefined,
      trailerKey: trailerKey || undefined,
      trailerThumbnailKey: (resolvedTrailerThumbnailKey ?? trailerThumbnailKey) || undefined,
      guidebookKey: guidebookKey || undefined,
      guidebookCoverKey: (resolvedGuidebookCoverKey ?? guidebookCoverKey) || undefined,
      guidebookDescription: guidebookDescription || undefined,
      durationSeconds: totalDurationSeconds,
      durationLabel: totalDurationLabel,
      status: "PUBLISHED",
      lessons,
      skillsetItems,
    };
  }

  function submit() {
    setErrors([]);
    startTransition(async () => {
      let thumbnailKey = existingThumbnailKey;
      try {
        const uploaded = await thumbnailRef.current?.upload();
        if (uploaded) thumbnailKey = uploaded.key;
      } catch (err) {
        setErrors([err instanceof Error ? err.message : "Thumbnail upload failed."]);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }

      let resolvedHeroImageKey: string | undefined;
      try {
        const uploaded = await heroImageRef.current?.upload();
        if (uploaded) resolvedHeroImageKey = uploaded.key;
      } catch (err) {
        setErrors([err instanceof Error ? err.message : "Hero image upload failed."]);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }

      let resolvedTrailerThumbnailKey: string | undefined;
      try {
        const uploaded = await trailerThumbnailRef.current?.upload();
        if (uploaded) resolvedTrailerThumbnailKey = uploaded.key;
      } catch (err) {
        setErrors([err instanceof Error ? err.message : "Trailer thumbnail upload failed."]);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }

      let resolvedGuidebookCoverKey: string | undefined;
      try {
        const uploaded = await guidebookCoverRef.current?.upload();
        if (uploaded) resolvedGuidebookCoverKey = uploaded.key;
      } catch (err) {
        setErrors([err instanceof Error ? err.message : "Guidebook cover upload failed."]);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }

      const result = await saveVideo(
        buildPayload(thumbnailKey, resolvedHeroImageKey, resolvedTrailerThumbnailKey, resolvedGuidebookCoverKey),
        true,
      );
      if (!result.ok) {
        setErrors(result.errors);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      router.push("/admin/videos");
      router.refresh();
    });
  }

  const missing: string[] = [];
  if (!existingThumbnailKey && !thumbStaged) missing.push("Thumbnail");
  if (!titleLine1.trim()) missing.push("Title line 1");
  if (!instructorId) missing.push("Instructor");
  if (lessons.length === 0) {
    missing.push("At least one lesson");
  } else {
    lessons.forEach((l, i) => {
      const lacks: string[] = [];
      if (!l.videoKey) lacks.push("video");
      if (!l.title.trim()) lacks.push("title");
      if (lacks.length) missing.push(`Lesson ${i + 1} ${lacks.join(" + ")}`);
    });
  }
  const canPublish = missing.length === 0;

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

      {!hasInstructors && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
          No instructors yet —{" "}
          <Link href="/admin/instructors/new" className="font-semibold underline">
            create one first
          </Link>
          .
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[360px_1fr]">
        {/* LEFT — media */}
        <div className="space-y-5">
          <div>
            <p className={labelClass}>Thumbnail (3:4 portrait)</p>
            <div className="mt-2">
              <DeferredImageUpload
                ref={thumbnailRef}
                kind="thumbnail"
                height={240}
                currentUrl={initial?.thumbnailUrl}
                onStagedChange={setThumbStaged}
              />
            </div>
          </div>

          <div>
            <p className={labelClass}>Hero Banner Image (optional — wide, high-res; falls back to thumbnail)</p>
            <div className="mt-2">
              <DeferredImageUpload
                ref={heroImageRef}
                kind="hero"
                height={200}
                currentUrl={
                  (initial?.heroImageKey ?? "") ? initial?.heroImageUrl : undefined
                }
                onStagedChange={setHeroImageStaged}
              />
            </div>
          </div>

          <div>
            <p className={labelClass}>Trailer (optional)</p>
            <div className="mt-2">
              <S3Uploader
                kind="trailer"
                height={220}
                currentKey={trailerKey}
                currentUrl={trailerKey === (initial?.trailerKey ?? "") ? initial?.trailerUrl : undefined}
                onComplete={({ key }) => setTrailerKey(key)}
              />
            </div>
          </div>

          <div>
            <p className={labelClass}>Trailer Thumbnail (optional)</p>
            <div className="mt-2">
              <DeferredImageUpload
                ref={trailerThumbnailRef}
                kind="thumbnail"
                height={200}
                currentUrl={
                  trailerThumbnailKey === (initial?.trailerThumbnailKey ?? "")
                    ? initial?.trailerThumbnailUrl
                    : undefined
                }
                onStagedChange={setTrailerThumbnailStaged}
              />
            </div>
          </div>

          <div>
            <p className={labelClass}>Guidebook PDF (optional)</p>
            <div className="mt-2">
              <S3Uploader
                kind="guidebook"
                height={180}
                currentKey={guidebookKey}
                onComplete={({ key }) => setGuidebookKey(key)}
              />
            </div>
          </div>

          <div>
            <p className={labelClass}>Guidebook Cover Image (optional)</p>
            <div className="mt-2">
              <DeferredImageUpload
                ref={guidebookCoverRef}
                kind="thumbnail"
                height={200}
                currentUrl={
                  guidebookCoverKey === (initial?.guidebookCoverKey ?? "")
                    ? initial?.guidebookCoverUrl
                    : undefined
                }
                onStagedChange={setGuidebookCoverStaged}
              />
            </div>
          </div>

          <div>
            <label className={labelClass}>Guidebook description (optional)</label>
            <textarea
              rows={3}
              className={`${inputClass} mt-2`}
              value={guidebookDescription}
              onChange={(e) => setGuidebookDescription(e.target.value)}
              placeholder="Shown under “Download Learning Resources”. Leave blank for the default sentence."
            />
            <p className="mt-1.5 text-xs text-white/45">
              Enter key creates new lines on the site.
            </p>
          </div>
        </div>

        {/* RIGHT — metadata */}
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Title line 1</label>
              <input
                className={inputClass}
                value={titleLine1}
                onChange={(e) => setTitleLine1(e.target.value)}
              />
            </div>
            <div>
              <label className={labelClass}>Title line 2</label>
              <input
                className={inputClass}
                value={titleLine2}
                onChange={(e) => setTitleLine2(e.target.value)}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>Instructor</label>
              <select
                className={inputClass}
                value={instructorId}
                onChange={(e) => setInstructorId(e.target.value)}
                disabled={!hasInstructors}
              >
                <option value="">Select an instructor…</option>
                {instructors.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name} — {i.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className={labelClass}>Description</label>
            <textarea
              rows={4}
              className={inputClass}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Hero / thumbnail description on the video detail page"
            />
            <p className="mt-1.5 text-xs text-white/45">
              Enter key creates new lines on the site.
            </p>
          </div>

          <div className="rounded-xl border border-white/10 bg-black/25 p-4">
            <p className="text-sm font-semibold text-white">
              Biography detail (watch sidebar)
            </p>
            <p className="mt-1 text-xs text-white/45">
              Title + body next to the photo on the watch page. Leave blank to
              reuse the video title and description above.
            </p>
            <div className="mt-3 space-y-3">
              <div>
                <label className={labelClass}>Sidebar title</label>
                <input
                  className={inputClass}
                  value={sidebarTitle}
                  onChange={(e) => setSidebarTitle(e.target.value)}
                  placeholder="e.g. Retail Playbook of Opening 1 to 100 Multiple Stores"
                />
              </div>
              <div>
                <label className={labelClass}>Sidebar description</label>
                <textarea
                  rows={4}
                  className={inputClass}
                  value={sidebarDescription}
                  onChange={(e) => setSidebarDescription(e.target.value)}
                  placeholder="Burmese / English body under the sidebar title"
                />
                <p className="mt-1.5 text-xs text-white/45">
                  Enter key creates new lines on the site.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Industry</label>
              <select
                className={inputClass}
                value={industryId}
                onChange={(e) => setIndustryId(e.target.value)}
                disabled={industries.length === 0}
              >
                {industries.length === 0 && <option value="">No industries</option>}
                {industries.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Skillset</label>
              <select
                className={inputClass}
                value={skillsetId}
                onChange={(e) => setSkillsetId(e.target.value)}
                disabled={skillsets.length === 0}
              >
                {skillsets.length === 0 && <option value="">No skillsets</option>}
                {skillsets.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className={labelClass}>Playbooks</label>
            {playbooks.length === 0 ? (
              <p className="text-sm text-white/55">
                No playbooks yet — create one in Admin → Playbooks.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {playbooks.map((p) => {
                  const checked = playbookIds.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      aria-pressed={checked}
                      onClick={() => togglePlaybook(p.id)}
                      className={`rounded-full border px-4 py-1.5 text-sm transition-colors ${
                        checked
                          ? "border-coral bg-coral/15 text-white"
                          : "border-white/15 text-white/70 hover:border-white/35 hover:text-white"
                      }`}
                    >
                      {checked ? "✓ " : ""}
                      {p.name}
                    </button>
                  );
                })}
              </div>
            )}
            <p className="mt-1.5 text-xs text-white/45">
              Optional. A video can be in several playbooks.
            </p>
          </div>

          <div>
            <label className={labelClass}>Total duration (auto-computed from lessons)</label>
            <input
              className={`${inputClass} cursor-not-allowed opacity-80`}
              value={totalDurationLabel || "Will be calculated once lesson videos are uploaded"}
              readOnly
              tabIndex={-1}
            />
          </div>
        </div>
      </div>

      {/* Lessons */}
      <Repeater
        title="Lessons Plan"
        items={lessons}
        onAdd={() => setLessons((xs) => [...xs, emptyLesson()])}
        onRemove={(i) => setLessons((xs) => xs.filter((_, idx) => idx !== i))}
        render={(l, i) => (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-3">
              <p className={labelClass}>Lesson {i + 1} video</p>
              <div className="mt-2">
                <S3Uploader
                  kind="video"
                  height={180}
                  currentKey={l.videoKey}
                  currentUrl={l.videoUrl}
                  onComplete={({ key, durationSeconds, heightPx }) =>
                    setLessons((xs) =>
                      xs.map((x, idx) => {
                        if (idx !== i) return x;
                        const base = { ...x, videoKey: key, videoUrl: undefined, sourceHeightPx: heightPx ?? null };
                        if (durationSeconds && durationSeconds > 0) {
                          const sec = Math.round(durationSeconds);
                          return { ...base, durationSeconds: sec, durationLabel: formatDuration(sec) };
                        }
                        return base;
                      }),
                    )
                  }
                />
              </div>
              {!l.videoKey && (
                <p className="mt-1 text-xs text-red-300/80">Video upload required.</p>
              )}
              <TranscodeRow
                lessonId={l.id}
                status={l.transcodeStatus}
                error={l.transcodeError}
                onUpdate={(patch) =>
                  setLessons((xs) => xs.map((x, idx) => (idx === i ? { ...x, ...patch } : x)))
                }
              />
            </div>
            <div>
              <label className={labelClass}>Title</label>
              <input
                className={inputClass}
                value={l.title}
                onChange={(e) =>
                  setLessons((xs) =>
                    xs.map((x, idx) => (idx === i ? { ...x, title: e.target.value } : x)),
                  )
                }
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>Duration (auto from video)</label>
              <input
                className={`${inputClass} cursor-not-allowed opacity-80`}
                value={l.durationLabel || (l.videoKey ? "Detecting…" : "Upload a video first")}
                readOnly
                tabIndex={-1}
              />
            </div>
            <div className="sm:col-span-3">
              <p className={labelClass}>Lesson {i + 1} thumbnail <span className="font-normal text-white/45">(optional — uses the video thumbnail if empty)</span></p>
              <div className="mt-2 max-w-sm">
                <S3Uploader
                  kind="thumbnail"
                  height={140}
                  currentKey={l.thumbnailKey}
                  currentUrl={l.thumbnailUrl}
                  onComplete={({ key }) =>
                    setLessons((xs) =>
                      xs.map((x, idx) => (idx === i ? { ...x, thumbnailKey: key, thumbnailUrl: undefined } : x)),
                    )
                  }
                />
              </div>
              {l.thumbnailKey ? (
                <button
                  type="button"
                  onClick={() =>
                    setLessons((xs) =>
                      xs.map((x, idx) => (idx === i ? { ...x, thumbnailKey: "", thumbnailUrl: undefined } : x)),
                    )
                  }
                  className="mt-1 text-xs text-white/55 underline underline-offset-2 hover:text-white"
                >
                  Remove lesson thumbnail
                </button>
              ) : null}
            </div>
            <div className="sm:col-span-3">
              <label className={labelClass}>Details</label>
              <textarea
                rows={2}
                className={inputClass}
                value={l.details}
                onChange={(e) =>
                  setLessons((xs) =>
                    xs.map((x, idx) => (idx === i ? { ...x, details: e.target.value } : x)),
                  )
                }
              />
            </div>
          </div>
        )}
      />

      {/* Skillsets */}
      <Repeater
        title="Skillset You Will Learn"
        items={skillsetItems}
        onAdd={() => setSkillsetItems((xs) => [...xs, emptySkillset()])}
        onRemove={(i) => setSkillsetItems((xs) => xs.filter((_, idx) => idx !== i))}
        render={(s, i) => (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Title</label>
              <input
                className={inputClass}
                value={s.title}
                onChange={(e) =>
                  setSkillsetItems((xs) =>
                    xs.map((x, idx) => (idx === i ? { ...x, title: e.target.value } : x)),
                  )
                }
              />
            </div>
            <div>
              <p className={labelClass}>Image</p>
              <div className="mt-2">
                <S3Uploader
                  kind="thumbnail"
                  height={140}
                  currentKey={s.imageKey}
                  onComplete={({ key }) =>
                    setSkillsetItems((xs) =>
                      xs.map((x, idx) => (idx === i ? { ...x, imageKey: key } : x)),
                    )
                  }
                />
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>Description</label>
              <textarea
                rows={2}
                className={inputClass}
                value={s.description}
                onChange={(e) =>
                  setSkillsetItems((xs) =>
                    xs.map((x, idx) => (idx === i ? { ...x, description: e.target.value } : x)),
                  )
                }
              />
            </div>
          </div>
        )}
      />

      {/* Footer */}
      <div className="sticky bottom-0 -mx-8 flex flex-col gap-3 border-t border-white/10 bg-black/80 px-8 py-4 backdrop-blur">
        {!canPublish && missing.length > 0 && (
          <div className="rounded-md border border-butter/30 bg-butter/10 px-3 py-2 text-xs text-butter">
            <span className="font-semibold">Needed to publish:</span>{" "}
            {missing.join(", ")}
          </div>
        )}
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/admin/videos"
            className="rounded-md border border-white/15 bg-white/[0.04] px-4 py-2 text-sm font-semibold text-white/80 transition-colors hover:bg-white/[0.08]"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={pending || !canPublish}
            className="rounded-md bg-coral px-5 py-2 text-sm font-bold text-black transition-colors hover:bg-coral/90 disabled:opacity-50"
          >
            {pending ? "Publishing…" : mode === "edit" ? "Save changes" : "Publish"}
          </button>
        </div>
      </div>
    </form>
  );
}
