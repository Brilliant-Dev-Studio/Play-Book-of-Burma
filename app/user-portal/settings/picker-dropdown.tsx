"use client";

import { useEffect, useRef, useState } from "react";

export type PickerOption = { value: string; label: string };

/**
 * Dark dropdown for the settings rows — the web counterpart of the app's bottom sheet
 * (same title, rows, separators and check mark). A native <select> opens the OS's light list,
 * which didn't match, so the list is drawn here.
 */
export function PickerDropdown({
  title,
  value,
  options,
  onChange,
  placeholder = "Select",
}: {
  title: string;
  value: string;
  options: PickerOption[];
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const selected = options.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return;
    // Bring the current choice into view (e.g. age 35 in a 13–80 list).
    listRef.current
      ?.querySelector<HTMLElement>('[aria-selected="true"]')
      ?.scrollIntoView({ block: "center" });
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative w-full sm:max-w-64">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={title}
        className="flex w-full items-center justify-between gap-3 rounded-md border border-white/15 bg-black/40 px-3 py-2 text-left text-white outline-none transition-colors hover:border-white/30 focus-visible:border-coral"
      >
        <span className={selected ? "" : "text-white/45"}>{selected?.label ?? placeholder}</span>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`h-4 w-4 shrink-0 text-white/60 transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div className="absolute left-0 right-0 top-full z-40 mt-2 overflow-hidden rounded-2xl bg-[#1D2126] shadow-[0_16px_44px_rgba(0,0,0,0.6)] ring-1 ring-white/10">
          <p className="pb-1 pt-3 text-center text-xs font-bold uppercase tracking-[0.14em] text-white/55">
            {title}
          </p>
          <div
            ref={listRef}
            role="listbox"
            aria-label={title}
            className="max-h-72 overflow-y-auto overscroll-contain px-4 pb-2"
          >
            {options.map((o) => {
              const isSelected = o.value === value;
              return (
                <button
                  key={o.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onChange(o.value);
                    setOpen(false);
                  }}
                  className="flex w-full items-center gap-3 border-b border-white/10 py-3 text-left text-[15px] font-semibold text-white transition-colors last:border-b-0 hover:text-coral focus-visible:text-coral focus-visible:outline-none"
                >
                  <span className="flex w-4 shrink-0 justify-center">
                    {isSelected ? (
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="h-4 w-4"
                        aria-hidden
                      >
                        <path d="M20 6 9 17l-5-5" />
                      </svg>
                    ) : null}
                  </span>
                  {o.label}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
