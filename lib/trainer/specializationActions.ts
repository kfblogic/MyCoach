import { supabase } from "@lib/supabase";

/* Dipakai app/trainer/specializations (edit pasca-onboarding) & wizard signup trainer. */

export type SpecializationCertificate = { title: string; url: string; type: "pdf" | "image" } | null;

export async function insertTrainerSpecialization(payload: {
  trainerId: string;
  categoryId: string;
  certificate: SpecializationCertificate;
  price: number;
}) {
  const { error } = await supabase.from("trainer_specializations").insert({
    trainer_id: payload.trainerId,
    category_id: payload.categoryId,
    certificate: payload.certificate,
    status: "pending",
    price: payload.price,
  });
  if (error) throw error;
}
