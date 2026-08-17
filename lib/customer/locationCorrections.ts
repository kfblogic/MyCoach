// lib/customer/locationCorrections.ts
// Titik lokasi yang sudah dikoreksi trainer (drag pin ke posisi sebenarnya saat
// kunjungan pertama) — dipakai checkout supaya booking berikutnya di lokasi yang
// sama otomatis pakai titik akurat itu, bukan titik mentah dari GPS/search customer.
import { supabase } from "@lib/supabase";

/** Grid ~111m (round 3 desimal) — sama persis dengan key yang dipakai RPC di server. */
function roundKey(n: number): number {
  return Math.round(n * 1000) / 1000;
}

export async function getCorrectedCoords(
  customerId: string,
  lat: number,
  lng: number
): Promise<{ latitude: number; longitude: number } | null> {
  const { data, error } = await supabase
    .from("customer_location_corrections")
    .select("corrected_latitude, corrected_longitude")
    .eq("customer_id", customerId)
    .eq("original_lat_key", roundKey(lat))
    .eq("original_lng_key", roundKey(lng))
    .maybeSingle();

  if (error || !data) return null;
  return { latitude: data.corrected_latitude, longitude: data.corrected_longitude };
}
