// hooks/useProfile.ts
import { useCallback, useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@lib/supabase";
import { getCurrentUser, getProfile, ProfileRow } from "@lib/profile";
import { getCachedProfile, setCachedProfile } from "@lib/profile-cache";

type State = {
  loading: boolean;
  user: User | null;
  profile: (ProfileRow & { __cacheUpdatedAt?: number }) | null;
  error?: string | null;
  refresh: () => Promise<User | null | undefined>;
};

export function useProfile(): State {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<(ProfileRow & { __cacheUpdatedAt?: number }) | null>(null);
  const [error, setError] = useState<string | null>(null);
  // supabase-js reuses a channel object if the topic string is already open
  // (see RealtimeClient.channel()) — a shared "rt-profiles-<id>" topic across
  // the several screens that mount useProfile() at once (native-stack keeps
  // prior screens alive) makes the 2nd .on() call hit an already-subscribed
  // channel and throw. Suffix with a per-hook-instance id so each mount gets
  // its own channel.
  const instanceId = useRef(Math.random().toString(36).slice(2)).current;

  const refresh = useCallback(async () => {
    setError(null);

    const u = await getCurrentUser();
    setUser(u);

    if (!u?.id) {
      setProfile(null);
      return u;
    }

    // 1) show cache dulu
    const cached = await getCachedProfile(u.id);
    if (cached) {
      setProfile({
        id: cached.id,
        full_name: cached.full_name ?? null,
        phone: cached.phone ?? null,
        address: cached.address ?? null,
        weight: cached.weight ?? null,
        height: cached.height ?? null,
        bio: cached.bio ?? null,
        gender: cached.gender ?? null,
        role: null,
        email: cached.email ?? (u.email ?? ""),
        avatar_url: cached.avatar_url ?? null,
        created_at: null,
        __cacheUpdatedAt: cached.updatedAt ?? Date.now(),
      } as any);
    }

    // 2) fetch fresh dari DB
    const fresh = await getProfile(u.id);
    if (fresh) {
      setProfile({ ...(fresh as any), __cacheUpdatedAt: Date.now() });

      await setCachedProfile({
        id: u.id,
        full_name: fresh.full_name ?? null,
        phone: fresh.phone ?? null,
        address: fresh.address ?? null,
        weight: fresh.weight ?? null,
        height: fresh.height ?? null,
        bio: fresh.bio ?? null,
        gender: fresh.gender ?? null,
        email: u.email ?? null,
        avatar_url: (fresh as any).avatar_url ?? null,
        updatedAt: Date.now(),
      });
    }

    return u;
  }, []);

  useEffect(() => {
    let alive = true;
    // ponytail: supabase.auth.getUser() sesekali balik user:null (bukan throw)
    // di cold-mount pertama — sesi auth belum "settle" dari storage, bukan
    // benar-benar logout. Bikin nama/avatar nyangkut blank sampai user
    // pull-refresh manual. Retry sekali cukup, jangan retry loop tak terbatas.
    const run = async (isRetry = false) => {
      try {
        const u = await refresh();
        if (!u?.id && !isRetry) {
          await new Promise((r) => setTimeout(r, 400));
          if (alive) await run(true);
          return;
        }
      } catch (e: any) {
        if (!isRetry) {
          await new Promise((r) => setTimeout(r, 400));
          if (alive) await run(true);
          return;
        }
        if (alive) setError(e?.message ?? "Gagal memuat profil");
      } finally {
        if (alive) setLoading(false);
      }
    };
    run();
    return () => {
      alive = false;
    };
  }, [refresh]);

  // OPTIONAL: realtime update (kalau kamu enable realtime untuk table profiles)
  useEffect(() => {
    if (!user?.id) return;

    const channel = supabase
      .channel(`rt-profiles-${user.id}-${instanceId}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "profiles", filter: `id=eq.${user.id}` },
        async (payload) => {
          const row = (payload as any).new as ProfileRow | undefined;
          if (!row) return;

          setProfile({ ...(row as any), __cacheUpdatedAt: Date.now() });

          await setCachedProfile({
            id: row.id,
            full_name: row.full_name ?? null,
            phone: row.phone ?? null,
            address: (row as any).address ?? null,
            weight: (row as any).weight ?? null,
            height: (row as any).height ?? null,
            bio: (row as any).bio ?? null,
            gender: (row as any).gender ?? null,
            email: row.email ?? null,
            avatar_url: (row as any).avatar_url ?? null,
            updatedAt: Date.now(),
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id]);

  return { loading, user, profile, error, refresh };
}
