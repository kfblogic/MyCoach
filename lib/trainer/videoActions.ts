import { supabase } from "@lib/supabase";
import * as VideoThumbnails from "expo-video-thumbnails";
import { queryWithFallback } from "@lib/db/gracefulQuery";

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
  likes: number;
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

/** Tanggal+jam video dibuat, format Figma ("5 Aug 2026 21.48") — dipakai VideoCard & player. */
export function formatVideoDate(iso: string): string {
  const d = new Date(iso);
  const date = d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const time = `${String(d.getHours()).padStart(2, "0")}.${String(d.getMinutes()).padStart(2, "0")}`;
  return `${date} ${time}`;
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

const TRAINER_VIDEOS_SELECT =
  "id, category_id, title, description, video_path, thumbnail_path, views, likes, created_at, service_categories(name)";
const TRAINER_VIDEOS_SELECT_NO_LIKES =
  "id, category_id, title, description, video_path, thumbnail_path, views, created_at, service_categories(name)";

export async function loadTrainerVideos(trainerId: string): Promise<TrainerVideo[]> {
  // `likes` (customer_video_likes.sql) bisa saja belum ter-apply ke database ini —
  // tanpa fallback, satu kolom tak dikenal bikin SELURUH query video ditolak
  // PostgREST (lihat lib/db/gracefulQuery.ts).
  const { data, error, degraded } = await queryWithFallback<any[]>(
    "trainer_videos.likes",
    () =>
      supabase.from("trainer_videos").select(TRAINER_VIDEOS_SELECT).eq("trainer_id", trainerId).order("created_at", { ascending: false }),
    () =>
      supabase.from("trainer_videos").select(TRAINER_VIDEOS_SELECT_NO_LIKES).eq("trainer_id", trainerId).order("created_at", { ascending: false })
  );
  if (error) throw error;
  return (data ?? []).map((v: any) => ({
    ...v,
    likes: degraded ? 0 : (v.likes ?? 0),
    category_name: v.service_categories?.name ?? null,
  }));
}

/** Video + info coach — dipakai feed customer (Home, Videos, Search Result). */
export type PublicVideo = TrainerVideo & {
  trainer_id: string;
  trainer_name: string;
  trainer_avatar_url: string | null;
};

const VIDEO_SELECT =
  "id, trainer_id, category_id, title, description, video_path, thumbnail_path, views, likes, created_at, service_categories(name)";
const VIDEO_SELECT_NO_LIKES =
  "id, trainer_id, category_id, title, description, video_path, thumbnail_path, views, created_at, service_categories(name)";

/** Sama seperti `queryWithFallback`, tapi khusus kolom `likes` di `trainer_videos`
 * (lihat catatan di loadTrainerVideos) — dipakai semua query video publik. */
async function fetchVideoRows<T>(build: (select: string) => PromiseLike<any>): Promise<T> {
  const { data, error, degraded } = await queryWithFallback<any>(
    "trainer_videos.likes",
    () => build(VIDEO_SELECT),
    () => build(VIDEO_SELECT_NO_LIKES)
  );
  if (error) throw error;
  if (!degraded) return data;
  if (Array.isArray(data)) return data.map((r: any) => ({ ...r, likes: 0 })) as T;
  return data ? ({ ...data, likes: 0 } as T) : data;
}

/**
 * `trainer_videos.trainer_id` mengacu ke tabel `trainer`, bukan `profiles`, jadi
 * embed PostgREST ke profiles tidak resolve — nama/avatar diambil di query kedua
 * (pola sama useCoachProfile.ts & trainer/ratings).
 */
async function withTrainerProfiles(rows: any[]): Promise<PublicVideo[]> {
  const ids = Array.from(new Set(rows.map((v) => String(v.trainer_id)).filter(Boolean)));
  const byId = new Map<string, { full_name: string | null; avatar_url: string | null }>();

  if (ids.length) {
    const { data } = await supabase.from("profiles").select("id, full_name, avatar_url").in("id", ids);
    (data ?? []).forEach((p: any) => byId.set(String(p.id), { full_name: p.full_name, avatar_url: p.avatar_url }));
  }

  return rows.map((v: any) => ({
    ...v,
    category_name: v.service_categories?.name ?? null,
    trainer_name: byId.get(String(v.trainer_id))?.full_name ?? "Coach",
    trainer_avatar_url: byId.get(String(v.trainer_id))?.avatar_url ?? null,
  }));
}

/** Daftar video publik (feed customer). `order: "popular"` = views terbanyak. */
export async function loadPublicVideos(opts?: {
  search?: string;
  categoryId?: string | null;
  trainerId?: string | null;
  order?: "popular" | "latest";
  limit?: number;
  offset?: number;
}): Promise<PublicVideo[]> {
  const limit = opts?.limit ?? 20;
  const offset = opts?.offset ?? 0;

  const rows = await fetchVideoRows<any[]>((select) => {
    let query = supabase.from("trainer_videos").select(select);
    if (opts?.categoryId) query = query.eq("category_id", opts.categoryId);
    if (opts?.trainerId) query = query.eq("trainer_id", opts.trainerId);
    if (opts?.search?.trim()) {
      const q = opts.search.trim().replace(/[%,]/g, "");
      query = query.or(`title.ilike.%${q}%,description.ilike.%${q}%`);
    }
    query =
      opts?.order === "latest"
        ? query.order("created_at", { ascending: false })
        : query.order("views", { ascending: false }).order("created_at", { ascending: false });
    return query.range(offset, offset + limit - 1);
  });

  return withTrainerProfiles(rows ?? []);
}

export async function loadVideoById(videoId: string): Promise<PublicVideo | null> {
  const data = await fetchVideoRows<any>((select) =>
    supabase.from("trainer_videos").select(select).eq("id", videoId).maybeSingle()
  );
  if (!data) return null;
  const [mapped] = await withTrainerProfiles([data]);
  return mapped ?? null;
}

/** Video terkait: kategori sama dulu, kalau kurang dilengkapi video coach yang sama. */
export async function loadRelatedVideos(video: PublicVideo, limit = 6): Promise<PublicVideo[]> {
  const rows: any[] = [];

  if (video.category_id) {
    const data = await fetchVideoRows<any[]>((select) =>
      supabase
        .from("trainer_videos")
        .select(select)
        .eq("category_id", video.category_id as string)
        .neq("id", video.id)
        .order("views", { ascending: false })
        .limit(limit)
    );
    rows.push(...(data ?? []));
  }

  if (rows.length < limit) {
    const data = await fetchVideoRows<any[]>((select) =>
      supabase
        .from("trainer_videos")
        .select(select)
        .eq("trainer_id", video.trainer_id)
        .neq("id", video.id)
        .order("views", { ascending: false })
        .limit(limit - rows.length)
    );

    const seen = new Set(rows.map((r) => String(r.id)));
    (data ?? []).forEach((r: any) => {
      if (!seen.has(String(r.id))) rows.push(r);
    });
  }

  return withTrainerProfiles(rows.slice(0, limit));
}

/** Naikkan penghitung view (dibatasi 1×/user/hari oleh RPC). */
export async function incrementVideoView(videoId: string) {
  await supabase.rpc("increment_video_view", { p_video_id: videoId });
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
