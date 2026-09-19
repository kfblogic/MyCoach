// lib/health/customerAssessments.ts
// Sumber data layar Health Assessment customer (Figma_Customer/Profile/
// Health Assesment.png & -1.png): 1 assessment aktif (customer_health_profiles)
// + arsip versi lama (customer_health_history, diisi trigger DB — lihat
// supabase/migrations/customer_health_history.sql).
import { supabase } from "@lib/supabase";
import { logErrorToServer } from "@lib/errorLogger";
import type { HealthProfile } from "@lib/health/healthRows";

export const ACTIVE_ID = "current";

/** Assessment berlaku 2 bulan sejak diisi — aturan yang sama dipakai laporan PDF. */
export const VALID_DAYS = 60;

export type Assessment = HealthProfile & {
  id: string;
  assessedAt: string | null;
  trainerId: string | null;
  trainerName: string | null;
  trainerAvatar: string | null;
};

const SELECT_COLUMNS =
  "goals_data, parq_data, lifestyle_data, body_measurement_data, physical_data, filled_by_trainer_id, filled_by_trainer_name";

export function validUntil(assessedAt?: string | null): Date | null {
  if (!assessedAt) return null;
  const d = new Date(assessedAt);
  if (Number.isNaN(d.getTime())) return null;
  return new Date(d.getTime() + VALID_DAYS * 24 * 60 * 60 * 1000);
}

export function isExpired(assessedAt?: string | null): boolean {
  const until = validUntil(assessedAt);
  return !!until && until.getTime() < Date.now();
}

/** "7 Aug 2026" — format tanggal ringkas seperti di Figma. */
export function formatShortDate(value?: string | Date | null): string {
  if (!value) return "-";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

async function attachTrainers(rows: Assessment[]): Promise<Assessment[]> {
  const ids = Array.from(new Set(rows.map((r) => r.trainerId).filter(Boolean))) as string[];
  if (ids.length === 0) return rows;
  const { data } = await supabase.from("profiles_public").select("id, full_name, avatar_url").in("id", ids);
  const byId = new Map((data ?? []).map((p: any) => [p.id, p]));
  return rows.map((r) => {
    const p = r.trainerId ? byId.get(r.trainerId) : null;
    return {
      ...r,
      trainerName: r.trainerName || p?.full_name || null,
      trainerAvatar: p?.avatar_url ?? null,
    };
  });
}

export async function loadActiveAssessment(customerId: string): Promise<Assessment | null> {
  const { data, error } = await supabase
    .from("customer_health_profiles")
    .select(`${SELECT_COLUMNS}, updated_at`)
    .eq("customer_id", customerId)
    .maybeSingle();

  if (error) {
    logErrorToServer({ error, tag: "customerAssessments:loadActive" });
    return null;
  }
  if (!data) return null;

  const row: Assessment = {
    ...(data as any),
    id: ACTIVE_ID,
    assessedAt: (data as any).updated_at ?? null,
    trainerId: (data as any).filled_by_trainer_id ?? null,
    trainerName: (data as any).filled_by_trainer_name ?? null,
    trainerAvatar: null,
  };
  return (await attachTrainers([row]))[0];
}

export async function loadAssessmentHistory(customerId: string): Promise<Assessment[]> {
  const { data, error } = await supabase
    .from("customer_health_history")
    .select(`id, ${SELECT_COLUMNS}, assessed_at`)
    .eq("customer_id", customerId)
    .order("assessed_at", { ascending: false });

  if (error) {
    // Tabel arsip belum di-apply di project ini — layar tetap jalan, History kosong.
    if (String(error.code) !== "42P01") {
      logErrorToServer({ error, tag: "customerAssessments:loadHistory" });
    }
    return [];
  }

  const rows: Assessment[] = (data ?? []).map((d: any) => ({
    ...d,
    id: String(d.id),
    assessedAt: d.assessed_at ?? null,
    trainerId: d.filled_by_trainer_id ?? null,
    trainerName: d.filled_by_trainer_name ?? null,
    trainerAvatar: null,
  }));
  return attachTrainers(rows);
}

export async function loadAssessmentById(customerId: string, id: string): Promise<Assessment | null> {
  if (id === ACTIVE_ID) return loadActiveAssessment(customerId);

  const { data, error } = await supabase
    .from("customer_health_history")
    .select(`id, ${SELECT_COLUMNS}, assessed_at`)
    .eq("customer_id", customerId)
    .eq("id", id)
    .maybeSingle();

  if (error || !data) {
    if (error) logErrorToServer({ error, tag: "customerAssessments:loadById" });
    return null;
  }

  const row: Assessment = {
    ...(data as any),
    id: String((data as any).id),
    assessedAt: (data as any).assessed_at ?? null,
    trainerId: (data as any).filled_by_trainer_id ?? null,
    trainerName: (data as any).filled_by_trainer_name ?? null,
    trainerAvatar: null,
  };
  return (await attachTrainers([row]))[0];
}
