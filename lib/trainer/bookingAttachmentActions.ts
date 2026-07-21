import { supabase } from "@lib/supabase";

/* Dipakai components/trainer/SessionAttachmentsModal.tsx.
   Bucket "training-session-photos" (private) dipakai bareng training-finish
   & complaint photos — folder terpisah "attachments/<trainerId>/..." biar gak nabrak. */

export const ATTACHMENTS_BUCKET = "training-session-photos";

export type ReportPhoto = { url: string; deletable: false };
export type ManualAttachment = { id: string; url: string; storagePath: string; deletable: true };
export type Attachment = ReportPhoto | ManualAttachment;

export async function loadReportPhotos(bookingId: string): Promise<ReportPhoto[]> {
  const { data, error } = await supabase
    .from("training_session_reports")
    .select("photo_path")
    .eq("booking_id", bookingId);
  if (error) throw error;

  const paths = (data ?? []).flatMap((r: any) => (r.photo_path ?? []) as string[]);
  const urls = await Promise.all(
    paths.map(async (p) => {
      const { data: signed } = await supabase.storage.from(ATTACHMENTS_BUCKET).createSignedUrl(p, 3600);
      return signed?.signedUrl ?? "";
    })
  );
  return urls.filter(Boolean).map((url) => ({ url, deletable: false as const }));
}

export async function loadManualAttachments(bookingId: string): Promise<ManualAttachment[]> {
  const { data, error } = await supabase
    .from("booking_attachments")
    .select("id, storage_path")
    .eq("booking_id", bookingId)
    .order("created_at", { ascending: false });
  if (error) throw error;

  return Promise.all(
    (data ?? []).map(async (row: any) => {
      const { data: signed } = await supabase.storage.from(ATTACHMENTS_BUCKET).createSignedUrl(row.storage_path, 3600);
      return { id: row.id, url: signed?.signedUrl ?? "", storagePath: row.storage_path, deletable: true as const };
    })
  );
}

export async function uploadManualAttachment(bookingId: string, trainerId: string, localUri: string) {
  const fileName = `${bookingId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.jpg`;
  const storagePath = `attachments/${trainerId}/${fileName}`;

  const formData = new FormData();
  formData.append("file", { uri: localUri, name: fileName, type: "image/jpeg" } as any);
  const { error: uploadErr } = await supabase.storage.from(ATTACHMENTS_BUCKET).upload(storagePath, formData);
  if (uploadErr) throw uploadErr;

  const { error } = await supabase.from("booking_attachments").insert({
    booking_id: bookingId, trainer_id: trainerId, storage_path: storagePath,
  });
  if (error) throw error;
}

export async function deleteManualAttachment(id: string, storagePath: string) {
  await supabase.storage.from(ATTACHMENTS_BUCKET).remove([storagePath]);
  const { error } = await supabase.from("booking_attachments").delete().eq("id", id);
  if (error) throw error;
}
