// Profile picker options shared by the settings page, the profile API and admin stats.
// Keep REGIONS in sync with the Prisma `Region` enum and the mobile app's list
// (play-book-of-burma-application: src/app/(auth)/personal-information.tsx).

export const REGIONS = [
  { value: "YANGON", label: "Yangon" },
  { value: "MANDALAY", label: "Mandalay" },
  { value: "NAYPYIDAW", label: "Naypyidaw" },
  { value: "AYEYARWADY", label: "Ayeyarwady" },
  { value: "BAGO", label: "Bago" },
  { value: "MAGWAY", label: "Magway" },
  { value: "SAGAING", label: "Sagaing" },
  { value: "TANINTHARYI", label: "Tanintharyi" },
  { value: "KACHIN", label: "Kachin" },
  { value: "KAYAH", label: "Kayah" },
  { value: "KAYIN", label: "Kayin" },
  { value: "CHIN", label: "Chin" },
  { value: "MON", label: "Mon" },
  { value: "RAKHINE", label: "Rakhine" },
  { value: "SHAN", label: "Shan" },
  { value: "THAILAND", label: "Thailand" },
  { value: "OTHER", label: "Other" },
] as const;

export type Region = (typeof REGIONS)[number]["value"];

export const REGION_VALUES: readonly Region[] = REGIONS.map((r) => r.value);

export function regionLabel(value: Region | null | undefined): string {
  return REGIONS.find((r) => r.value === value)?.label ?? "—";
}

/** Ages offered in the Age picker. We store birthYear = current year − age. */
export const AGE_MIN = 13;
export const AGE_MAX = 80;
export const AGES: number[] = Array.from({ length: AGE_MAX - AGE_MIN + 1 }, (_, i) => AGE_MIN + i);
