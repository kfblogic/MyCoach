import { supabase } from "@lib/supabase";

/* Dipakai app/trainer/specializations (edit pasca-onboarding) & wizard signup trainer. */

export type SpecializationCertificate = { title: string; url: string; type: "pdf" | "image" } | null;

export class DuplicateCategoryError extends Error {
  constructor() {
    super("DUPLICATE_CATEGORY");
    this.name = "DuplicateCategoryError";
  }
}

export async function insertTrainerSpecialization(payload: {
  trainerId: string;
  categoryId: string;
  certificate: SpecializationCertificate;
  price: number;
}) {
  // Satu trainer cuma boleh punya 1 layanan per kategori (kalau mau tipe/harga
  // beda, edit yang sudah ada) — dicek di sini juga (bukan cuma di UI) supaya
  // race condition (dua tab/device) tidak tetap bisa bikin data dobel.
  const { data: existing, error: checkError } = await supabase
    .from("trainer_specializations")
    .select("id")
    .eq("trainer_id", payload.trainerId)
    .eq("category_id", payload.categoryId)
    .maybeSingle();
  if (checkError) throw checkError;
  if (existing) throw new DuplicateCategoryError();

  // Layanan trainer tidak lagi butuh persetujuan admin — langsung "approved" saat
  // dibuat (dulu "pending", nunggu diverifikasi lewat antrean admin di my-coach-website).
  const { error } = await supabase.from("trainer_specializations").insert({
    trainer_id: payload.trainerId,
    category_id: payload.categoryId,
    certificate: payload.certificate,
    status: "approved",
    price: payload.price,
  });
  if (error) throw error;
}
