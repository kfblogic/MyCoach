import { supabase } from "@lib/supabase";

/* Dipakai app/trainer/specializations (edit pasca-onboarding) & wizard signup trainer. */

export type SpecializationCertificate = { title: string; url: string; type: "pdf" | "image" } | null;

export async function insertTrainerSpecialization(payload: {
  trainerId: string;
  categoryId: string;
  certificate: SpecializationCertificate;
  price: number;
}) {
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
