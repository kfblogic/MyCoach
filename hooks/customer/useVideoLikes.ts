// hooks/customer/useVideoLikes.ts
// Like/unlike video coach — status milik user + total, realtime per video
// (channel difilter video_id, bukan listener global -> ringan).
import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@lib/supabase";
import { logErrorToServer } from "@lib/errorLogger";
import { isMissingSchemaError } from "@lib/db/gracefulQuery";

export function useVideoLikes(videoId?: string | null) {
  const [liked, setLiked] = useState(false);
  const [count, setCount] = useState(0);
  const [busy, setBusy] = useState(false);
  const instanceId = useRef(Math.random().toString(36).slice(2)).current;

  const load = useCallback(async () => {
    if (!videoId) return;
    try {
      const { data: auth } = await supabase.auth.getUser();
      const uid = auth.user?.id;

      const [{ data: video, error: vErr }, likedRow] = await Promise.all([
        supabase.from("trainer_videos").select("likes").eq("id", videoId).maybeSingle(),
        uid
          ? supabase
              .from("trainer_video_likes")
              .select("video_id")
              .eq("video_id", videoId)
              .eq("user_id", uid)
              .maybeSingle()
          : Promise.resolve({ data: null, error: null } as any),
      ]);

      if (vErr && !isMissingSchemaError(vErr)) throw vErr;
      setCount(Number(video?.likes ?? 0));
      setLiked(!!likedRow.data);
    } catch (error) {
      logErrorToServer({ error, tag: "useVideoLikes:load" });
    }
  }, [videoId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!videoId) return;
    const channel = supabase
      .channel(`video-likes:${videoId}:${instanceId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "trainer_video_likes", filter: `video_id=eq.${videoId}` },
        () => void load()
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [videoId, instanceId, load]);

  const toggle = useCallback(async () => {
    if (!videoId || busy) return;
    const { data: auth } = await supabase.auth.getUser();
    const uid = auth.user?.id;
    if (!uid) return;

    setBusy(true);
    // Optimistic — trigger DB yang menyimpan angka pastinya, channel akan
    // mengoreksi kalau meleset (mis. dobel tap cepat dari device lain).
    const nextLiked = !liked;
    setLiked(nextLiked);
    setCount((c) => Math.max(0, c + (nextLiked ? 1 : -1)));

    try {
      if (nextLiked) {
        const { error } = await supabase.from("trainer_video_likes").insert({ video_id: videoId, user_id: uid });
        if (error && error.code !== "23505") throw error; // 23505 = sudah like (dobel tap), abaikan
      } else {
        const { error } = await supabase
          .from("trainer_video_likes")
          .delete()
          .eq("video_id", videoId)
          .eq("user_id", uid);
        if (error) throw error;
      }
    } catch (error) {
      logErrorToServer({ error, tag: "useVideoLikes:toggle" });
      await load(); // rollback ke state DB kalau gagal
    } finally {
      setBusy(false);
    }
  }, [videoId, liked, busy, load]);

  return { liked, count, busy, toggle };
}
