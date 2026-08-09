// hooks/customer/useCoachVideos.ts
// Feed video coach untuk customer (Home "Popular Coach Videos", layar Videos,
// tab Videos di Search Result, dan Related Videos di player).
import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@lib/supabase";
import { logErrorToServer } from "@lib/errorLogger";
import {
  loadPublicVideos,
  loadRelatedVideos,
  loadVideoById,
  type PublicVideo,
} from "@lib/trainer/videoActions";

export type { PublicVideo };

export function useCoachVideoFeed(opts?: {
  search?: string;
  categoryId?: string | null;
  trainerId?: string | null;
  order?: "popular" | "latest";
  limit?: number;
}) {
  const { search, categoryId, trainerId, order = "popular", limit = 20 } = opts ?? {};
  const [videos, setVideos] = useState<PublicVideo[]>([]);
  const [loading, setLoading] = useState(true);
  // ponytail: topik channel statis bentrok antar mount — beri sufiks per-instance
  const instanceId = useRef(Math.random().toString(36).slice(2)).current;

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setVideos(await loadPublicVideos({ search, categoryId, trainerId, order, limit }));
    } catch (error) {
      logErrorToServer({ error, tag: "useCoachVideoFeed:load" });
      setVideos([]);
    } finally {
      setLoading(false);
    }
  }, [search, categoryId, trainerId, order, limit]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const channel = supabase
      .channel(`coach-videos:${instanceId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "trainer_videos" }, () => void load())
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [instanceId, load]);

  return { videos, loading, reload: load };
}

export function useCoachVideo(videoId?: string | null) {
  const [video, setVideo] = useState<PublicVideo | null>(null);
  const [related, setRelated] = useState<PublicVideo[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!videoId) return;
    try {
      setLoading(true);
      const found = await loadVideoById(videoId);
      setVideo(found);
      setRelated(found ? await loadRelatedVideos(found) : []);
    } catch (error) {
      logErrorToServer({ error, tag: "useCoachVideo:load" });
      setVideo(null);
    } finally {
      setLoading(false);
    }
  }, [videoId]);

  useEffect(() => {
    void load();
  }, [load]);

  return { video, related, loading, reload: load };
}
