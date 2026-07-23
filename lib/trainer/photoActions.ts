import { supabase } from "@lib/supabase";

export const PHOTO_BUCKET = "trainer-photos";

export type TrainerPhoto = {
  id: string;
  trainer_id: string;
  photo_path: string;
  created_at: string;
};

export function getPhotoPublicUrl(path: string) {
  const { data } = supabase.storage.from(PHOTO_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

export async function loadTrainerPhotos(trainerId: string): Promise<TrainerPhoto[]> {
  const { data, error } = await supabase
    .from("trainer_photos")
    .select("id, trainer_id, photo_path, created_at")
    .eq("trainer_id", trainerId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as TrainerPhoto[];
}

export async function uploadTrainerPhoto(trainerId: string, localUri: string) {
  // ponytail: folder pertama HARUS persis auth.uid() — dicek RLS policy `trainer_photos_storage_insert`
  // (storage.foldername(name))[1] = auth.uid(). Prefix "trainer/" di depan bikin insert selalu ditolak RLS.
  const objectPath = `${trainerId}/${Date.now()}_photo.jpg`;
  const resp = await fetch(localUri);
  const buf = await resp.arrayBuffer();
  const { error: upErr } = await supabase.storage
    .from(PHOTO_BUCKET)
    .upload(objectPath, buf, { upsert: false, contentType: "image/jpeg" });
  if (upErr) throw upErr;

  const { error } = await supabase
    .from("trainer_photos")
    .insert({ trainer_id: trainerId, photo_path: objectPath });
  if (error) throw error;
}

export async function deleteTrainerPhoto(id: string, photoPath: string) {
  await supabase.storage.from(PHOTO_BUCKET).remove([photoPath]);
  const { error } = await supabase.from("trainer_photos").delete().eq("id", id);
  if (error) throw error;
}
