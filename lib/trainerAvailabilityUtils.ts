import type { AvailabilityRow } from "@hooks/trainer/useTrainerAvailabilityRealtime";
import type { SessionPackage } from "@components/trainer/availability/PackageSessionSection";

export const daysList = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];

export const dayLabelToInt = (d: string) => daysList.indexOf(d) + 1;

export const dayIntToLabel = (i: number) => daysList[i - 1];

export const toHHMM = (d: Date) =>
  `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

export type CategoryOption = { id: string; label: string };

export type OpenWork = {
  id: string;
  serviceCategoryId: string | null;
  categoryLabel: string;
  days: string[];
  start: string;
  end: string;
  bookingTypes: string[];
  sessionPackages?: SessionPackage[];
  durationMinutes: number;
};

export const buildCategoryOptions = (specs: any[]): { options: CategoryOption[]; labelMap: Map<string, string> } => {
  const map = new Map<string, string>();

  (specs ?? []).forEach((s: any) => {
    const status = s.status;
    const serviceCategoryId =
      s.service_category_id ?? s.serviceCategoryId ?? s.category_id ?? s.categoryId ?? null;
    const label = s.category_name ?? s.service_category_name ?? s.name ?? null;

    if ((status === "Verified" || status === "verified") && serviceCategoryId && typeof label === "string") {
      if (!map.has(String(serviceCategoryId))) map.set(String(serviceCategoryId), label);
    }
  });

  const options = Array.from(map.entries()).map(([id, label]) => ({ id, label }));
  return { options, labelMap: map };
};

export const getPerSessionPrice = (specs: any[], selectedCategoryId: string | null): number | null => {
  if (!selectedCategoryId) return null;

  const match = (specs ?? []).find((s: any) => {
    const status = s.status;
    const scId = s.service_category_id ?? s.serviceCategoryId ?? s.category_id ?? s.categoryId ?? null;
    return (status === "Verified" || status === "verified") && scId != null && String(scId) === String(selectedCategoryId);
  });

  const item = match as any;

  const p = item?.price ?? item?.price_per_session ?? item?.pricePerSession ?? item?.session_price ?? null;
  const n = typeof p === "number" ? p : p != null ? Number(p) : NaN;

  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.floor(n);
};

const parseSessionPackages = (rawPkgs: any): SessionPackage[] | undefined => {
  if (Array.isArray(rawPkgs)) {
    const mapped = rawPkgs
      .map((p: any) => ({
        sessions: Number(p?.sessions ?? p?.qty ?? p?.count ?? 0),
        price: Number(p?.price ?? 0),
      }))
      .filter((p: SessionPackage) => Number.isFinite(p.sessions) && Number.isFinite(p.price) && p.sessions > 0 && p.price > 0);
    return mapped.length ? mapped : undefined;
  }

  if (rawPkgs && typeof rawPkgs === "object") {
    const entries = Object.entries(rawPkgs as Record<string, any>)
      .map(([k, v]) => ({ sessions: Number(k), price: Number(v) }))
      .filter((p) => Number.isFinite(p.sessions) && Number.isFinite(p.price) && p.sessions > 0 && p.price > 0);
    return entries.length ? entries : undefined;
  }

  return undefined;
};

export const mapAvailabilityToOpenWorks = (
  availabilityItems: AvailabilityRow[],
  categoryLabelMap: Map<string, string>
): OpenWork[] => {
  return (availabilityItems || []).map((row: AvailabilityRow) => {
    const scId = (row as any).service_category_id ?? null;
    const label = scId ? categoryLabelMap.get(String(scId)) ?? "Kategori tidak tersedia" : "Tanpa kategori";

    const bookingTypes = Array.isArray((row as any).booking_types) ? ((row as any).booking_types as string[]) : [];
    const rawPkgs = (row as any).session_packages ?? (row as any).sessionPackages ?? null;
    const sessionPackages = parseSessionPackages(rawPkgs);

    return {
      id: (row as any).id,
      serviceCategoryId: scId ? String(scId) : null,
      categoryLabel: label,
      days: ((row as any).days || []).map(dayIntToLabel),
      start: String((row as any).start_time).slice(0, 5),
      end: String((row as any).end_time).slice(0, 5),
      bookingTypes,
      sessionPackages,
      durationMinutes: Number((row as any).session_duration_minutes) || 60,
    };
  });
};
