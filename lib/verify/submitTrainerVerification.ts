// lib/verify/submitTrainerVerification.ts
// Kirim verifikasi trainer (upload KTP+wajah terenkripsi lalu upsert baris `verifications`).
// Dipisah dari layar supaya bisa dipanggil langsung dari scanFace.tsx (step terakhir wizard 3
// langkah baru), tanpa perlu balik dulu ke layar form.
import { supabase } from "@lib/supabase";
import { uploadEncryptedAsset } from "@lib/verify/verify-upload";
import { calcAge } from "@lib/verify/verifyValidation";
import type { VerifyDraft } from "@lib/verify/verify-store";

export async function submitTrainerVerification(draft: VerifyDraft, ktpUri: string, faceUri: string) {
  const [ktpRes, faceRes] = await Promise.all([
    uploadEncryptedAsset(ktpUri, "ktp"),
    uploadEncryptedAsset(faceUri, "face"),
  ]);
  if (!ktpRes?.objectPath) throw new Error("Gagal mengunggah foto KTP. Silakan coba lagi.");
  if (!faceRes?.objectPath) throw new Error("Gagal mengunggah foto wajah. Silakan coba lagi.");

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Sesi tidak ditemukan.");

  const { error } = await supabase.from("verifications").upsert(
    {
      user_id: user.id,
      nik: draft.nik,
      full_name: draft.name,
      age: Number(calcAge(draft.birthDate)) || null,
      birth_date: draft.birthDate,
      address: draft.address,
      place_of_birth: draft.placeOfBirth,
      gender: draft.gender,
      rt: draft.rt,
      rw: draft.rw,
      village: draft.village,
      city: draft.city,
      province: draft.province,
      postal_code: draft.postalCode,
      ktp_path: ktpRes.objectPath,
      face_path: faceRes.objectPath,
      status: "pending",
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" }
  );
  if (error) throw error;
}
