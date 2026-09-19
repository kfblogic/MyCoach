import { supabase } from "@lib/supabase";
import * as VideoThumbnails from "expo-video-thumbnails";
import { queryWithFallback } from "@lib/db/gracefulQuery";
import * as FileSystemLegacy from "expo-file-system/legacy";

type UploadTask = ReturnType<typeof FileSystemLegacy.createUploadTask>;
export const CANCELLED_MSG = "Upload dibatalkan.";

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

/**
 * Batas ukuran video upload (MB) — ditolak SEBELUM upload dimulai. Nilainya mengikuti batas
 * file global Storage Supabase proyek ini: 52.428.800 B (50 MiB) diterima, +1 B ditolak 413
 * (diukur langsung, QA 2026-09). Naikkan hanya setelah batas itu dinaikkan di Dashboard
 * (Project Settings > Storage > file size limit, butuh paket berbayar).
 */
export const MAX_VIDEO_MB = 50;

/** Pegangan upload: `cancelled` dicek di setiap fase (thumbnail, video, insert) sehingga pembatalan
 * yang ditekan sebelum task video dibuat tetap berlaku. */
export type UploadHandle = { current: UploadTask | null; cancelled: boolean };

const EXT_BY_MIME: Record<string, string> = {
  "video/mp4": "mp4",
  "video/quicktime": "mov",
  "video/webm": "webm",
  "video/x-matroska": "mkv",
  "image/jpeg": "jpg",
};

const extOf = (uri: string) => (uri.split("?")[0].match(/\.([a-z0-9]{2,4})$/i)?.[1] ?? "").toLowerCase();

/**
 * Upload streaming (native, tanpa memuat file ke memori JS) ke Supabase Storage.
 * `fetch().arrayBuffer()` versi lama bisa OOM pada video besar dan tidak punya progress.
 */
async function uploadFile(opts: {
  uid: string;
  localUri: string;
  mime: string;
  kind: "video" | "thumb";
  onProgress?: (fraction: number) => void;
  handle?: UploadHandle;
}) {
  if (opts.handle?.cancelled) throw new Error(CANCELLED_MSG);
  const ext = EXT_BY_MIME[opts.mime] ?? (extOf(opts.localUri) || "bin");
  const objectPath = `trainer/${opts.uid}/${Date.now()}_${opts.kind}.${ext}`;
  const { data: sess } = await supabase.auth.getSession();
  const token = sess.session?.access_token;
  if (!token) throw new Error("Sesi login berakhir. Silakan login ulang.");

  const url = `${process.env.EXPO_PUBLIC_SUPABASE_URL}/storage/v1/object/${VIDEO_BUCKET}/${objectPath}`;
  const task = FileSystemLegacy.createUploadTask(
    url,
    opts.localUri,
    {
      httpMethod: "POST",
      uploadType: FileSystemLegacy.FileSystemUploadType.BINARY_CONTENT,
      headers: {
        Authorization: `Bearer ${token}`,
        apikey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY as string,
        "Content-Type": opts.mime,
        "x-upsert": "false",
      },
    },
    (p) => {
      if (p.totalBytesExpectedToSend > 0) opts.onProgress?.(p.totalBytesSent / p.totalBytesExpectedToSend);
    }
  );
  if (opts.handle) opts.handle.current = task;
  // dibatalkan tepat saat task dibuat
  if (opts.handle?.cancelled) {
    try { await task.cancelAsync(); } catch {}
    opts.handle.current = null;
    throw new Error(CANCELLED_MSG);
  }
  let res: Awaited<ReturnType<UploadTask["uploadAsync"]>> | undefined;
  try {
    res = await task.uploadAsync();
  } catch (e) {
    if (opts.handle?.cancelled) throw new Error(CANCELLED_MSG);
    throw e;
  } finally {
    if (opts.handle) opts.handle.current = null;
  }
  if (!res || opts.handle?.cancelled) throw new Error(CANCELLED_MSG);
  if (res.status < 200 || res.status >= 300) {
    if (res.status === 413) throw new Error(`Ukuran file melebihi batas server. Pilih video maksimal ${MAX_VIDEO_MB} MB.`);
    if (res.status === 401 || res.status === 403) throw new Error("Tidak punya izin mengunggah. Coba login ulang.");
    throw new Error(`Upload gagal (kode ${res.status}).`);
  }
  return objectPath;
}

/** Ambil path objek dari `video_path`/`thumbnail_path` untuk dihapus dari storage. */
async function removeObjects(paths: (string | null | undefined)[]) {
  const list = paths.filter((p): p is string => !!p);
  if (!list.length) return;
  try {
    await supabase.storage.from(VIDEO_BUCKET).remove(list);
  } catch {}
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
  videoMime?: string | null;
  thumbnailUri: string | null;
  title: string;
  description: string;
  categoryId: string | null;
  onProgress?: (fraction: number) => void;
  handle?: UploadHandle;
}) {
  // thumbnail dulu (kecil) → video (besar); kalau salah satu gagal, objek yang sudah naik dibersihkan.
  let thumbnailPath: string | null = null;
  let videoPath: string | null = null;
  try {
    if (params.thumbnailUri) {
      thumbnailPath = await uploadFile({ uid: params.trainerId, localUri: params.thumbnailUri, mime: "image/jpeg", kind: "thumb", handle: params.handle });
    }
    videoPath = await uploadFile({
      uid: params.trainerId,
      localUri: params.videoUri,
      mime: params.videoMime || (extOf(params.videoUri) === "mov" ? "video/quicktime" : "video/mp4"),
      kind: "video",
      onProgress: params.onProgress,
      handle: params.handle,
    });

    if (params.handle?.cancelled) throw new Error(CANCELLED_MSG);
    const { error } = await supabase.from("trainer_videos").insert({
      trainer_id: params.trainerId,
      category_id: params.categoryId,
      title: params.title,
      description: params.description || null,
      video_path: videoPath,
      thumbnail_path: thumbnailPath,
    });
    if (error) throw error;
  } catch (e) {
    await removeObjects([thumbnailPath, videoPath]);
    throw e;
  }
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
    const { data } = await supabase.from("profiles_public").select("id, full_name, avatar_url").in("id", ids);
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
  const { data: row } = await supabase.from("trainer_videos").select("video_path, thumbnail_path").eq("id", id).maybeSingle();
  const { error } = await supabase.from("trainer_videos").delete().eq("id", id);
  if (error) throw error;
  await removeObjects([row?.video_path, row?.thumbnail_path]);
}
