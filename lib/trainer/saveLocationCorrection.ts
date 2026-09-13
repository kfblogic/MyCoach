// lib/trainer/saveLocationCorrection.ts
// Trainer mengoreksi titik lokasi customer (geser pin ke posisi sebenarnya).
// Koreksi nempel permanen per-customer (lihat migration customer_location_corrections.sql)
// — booking berikutnya di lokasi yang sama otomatis pakai titik yang sudah dikoreksi ini.
import { supabase } from "@lib/supabase";

export async function saveLocationCorrection(params: {
  customerId: string;
  originalLat: number;
  originalLng: number;
  correctedLat: number;
  correctedLng: number;
  note?: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const { error } = await supabase.rpc("save_location_correction", {
    p_customer_id: params.customerId,
    p_original_lat: params.originalLat,
    p_original_lng: params.originalLng,
    p_corrected_lat: params.correctedLat,
    p_corrected_lng: params.correctedLng,
    p_note: params.note ?? null,
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}
