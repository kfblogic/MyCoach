import { supabase } from "@lib/supabase";
import * as VideoThumbnails from "expo-video-thumbnails";

export const VIDEO_BUCKET = "trainer-videos";

export type TrainerVideo = {
  id: string;
  category_id: string | null;
  category_name?: string | null;
  title: string;
  description?: string | null;
  video_path: string;
  thumbnail_path: string | null;
  views: number;
  created_at: string;
};

export async function generateThumbnail(videoUri: string) {
  try {
    const { uri } = await VideoThumbnails.getThumbnailAsync(videoUri, { time: 1000 });
    return uri;
  } catch {
    return null;
  }
}

async function uploadFile(uid: string, localUri: string, filename: string, mime: string) {
  const safeName = filename.replace(/[^\w.\-]+/g, "_");
  const objectPath = `trainer/${uid}/${Date.now()}_${safeName}`;
  const resp = await fetch(localUri);
  const buf = await resp.arrayBuffer();
  const { error } = await supabase.storage.from(VIDEO_BUCKET).upload(objectPath, buf, { upsert: false, contentType: mime });
  if (error) throw error;
  return objectPath;
}

export function getVideoPublicUrl(path: string) {
  const { data } = supabase.storage.from(VIDEO_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

export async function uploadTrainerVideo(params: {
  trainerId: string;
  videoUri: string;
  thumbnailUri: string | null;
  title: string;
  description: string;
  categoryId: string | null;
}) {
  const videoPath = await uploadFile(params.trainerId, params.videoUri, "video.mp4", "video/mp4");
  let thumbnailPath: string | null = null;
  if (params.thumbnailUri) {
    thumbnailPath = await uploadFile(params.trainerId, params.thumbnailUri, "thumb.jpg", "image/jpeg");
  }

  const { error } = await supabase.from("trainer_videos").insert({
    trainer_id: params.trainerId,
    category_id: params.categoryId,
    title: params.title,
    description: params.description || null,
    video_path: videoPath,
    thumbnail_path: thumbnailPath,
  });
  if (error) throw error;
}

export async function loadTrainerVideos(trainerId: string): Promise<TrainerVideo[]> {
  const { data, error } = await supabase
    .from("trainer_videos")
    .select("id, category_id, title, description, video_path, thumbnail_path, views, created_at, service_categories(name)")
    .eq("trainer_id", trainerId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((v: any) => ({
    ...v,
    category_name: v.service_categories?.name ?? null,
  }));
}

export async function updateTrainerVideo(id: string, patch: { title?: string; description?: string; categoryId?: string | null }) {
  const { error } = await supabase
    .from("trainer_videos")
    .update({ title: patch.title, description: patch.description, category_id: patch.categoryId })
    .eq("id", id);
  if (error) throw error;
}

export async function deleteTrainerVideo(id: string) {
  const { error } = await supabase.from("trainer_videos").delete().eq("id", id);
  if (error) throw error;
}
