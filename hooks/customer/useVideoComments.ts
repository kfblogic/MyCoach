// hooks/customer/useVideoComments.ts
// Komentar video coach — daftar + kirim + hapus, realtime per video.
import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@lib/supabase";
import { logErrorToServer } from "@lib/errorLogger";
import { queryWithFallback, isMissingSchemaError } from "@lib/db/gracefulQuery";

export type VideoComment = {
  id: string;
  author_id: string;
  author_name: string;
  author_avatar_url: string | null;
  body: string;
  created_at: string;
};

export function useVideoComments(videoId?: string | null) {
  const [comments, setComments] = useState<VideoComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  // ponytail: topik channel statis bentrok antar mount — beri sufiks per-instance
  const instanceId = useRef(Math.random().toString(36).slice(2)).current;

  const load = useCallback(async () => {
    if (!videoId) return;
    try {
      setLoading(true);
      // Komentar yang disembunyikan admin tetap tersimpan, tapi tidak tampil.
      // Tabel maupun kolomnya baru ada setelah migrasi moderasi; sebelum itu
      // fitur komentar memang belum hidup, jadi daftar kosong sudah benar.
      const { data, error } = await queryWithFallback<any[]>(
        "trainer_video_comments.hidden_at",
        () =>
          supabase
            .from("trainer_video_comments")
            .select("id, author_id, body, created_at")
            .is("hidden_at", null)
            .eq("video_id", videoId)
            .order("created_at", { ascending: false }),
        () =>
          supabase
            .from("trainer_video_comments")
            .select("id, author_id, body, created_at")
            .eq("video_id", videoId)
            .order("created_at", { ascending: false })
      );

      // Tabelnya sendiri bisa belum ada — itu bukan kesalahan yang perlu
      // dilempar ke layar, cukup daftar kosong.
      if (error && !isMissingSchemaError(error)) throw error;

      const rows = data ?? [];
      const ids = Array.from(new Set(rows.map((r: any) => String(r.author_id))));
      const byId = new Map<string, { full_name: string | null; avatar_url: string | null }>();

      if (ids.length) {
        const { data: profiles } = await supabase
          .from("profiles_public")
          .select("id, full_name, avatar_url")
          .in("id", ids);
        (profiles ?? []).forEach((p: any) =>
          byId.set(String(p.id), { full_name: p.full_name, avatar_url: p.avatar_url })
        );
      }

      setComments(
        rows.map((r: any) => ({
          id: r.id,
          author_id: r.author_id,
          author_name: byId.get(String(r.author_id))?.full_name ?? "User",
          author_avatar_url: byId.get(String(r.author_id))?.avatar_url ?? null,
          body: r.body,
          created_at: r.created_at,
        }))
      );
    } catch (error) {
      logErrorToServer({ error, tag: "useVideoComments:load" });
      setComments([]);
    } finally {
      setLoading(false);
    }
  }, [videoId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!videoId) return;

    const channel = supabase
      .channel(`video-comments:${videoId}:${instanceId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "trainer_video_comments", filter: `video_id=eq.${videoId}` },
        () => void load()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [videoId, instanceId, load]);

  const postComment = useCallback(
    async (body: string): Promise<boolean> => {
      const text = body.trim();
      if (!videoId || !text) return false;

      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return false;

      try {
        setSending(true);
        const { error } = await supabase
          .from("trainer_video_comments")
          .insert({ video_id: videoId, author_id: auth.user.id, body: text });

        if (error) {
          logErrorToServer({ error, tag: "useVideoComments:post" });
          return false;
        }
        await load();
        return true;
      } finally {
        setSending(false);
      }
    },
    [videoId, load]
  );

  const deleteComment = useCallback(
    async (id: string) => {
      const { error } = await supabase.from("trainer_video_comments").delete().eq("id", id);
      if (error) logErrorToServer({ error, tag: "useVideoComments:delete" });
      else await load();
    },
    [load]
  );

  return { comments, loading, sending, postComment, deleteComment, reload: load };
}
