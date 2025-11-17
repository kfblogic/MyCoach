// hooks/useProfile.ts
import { cache, useEffect, useState } from "react";
import { getCurrentUser, getProfile, ProfileRow } from "@lib/profile";
import type { User } from "@supabase/supabase-js";
import { getCachedProfile, setCachedProfile } from "@lib/profile-cache";

type State = {
  loading: boolean;
  user: User | null;
  profile: ProfileRow | null;
  error?: string | null;
};

export function useProfile(): State {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        // 1) Ambil user secepat mungkin (ini biasanya sudah dari memori)
        const u = await getCurrentUser();
        if (!mounted) return;
        setUser(u);

        if (u?.id) {
          // 2) Tampilkan CACHE dulu agar instan
          const cached = await getCachedProfile(u.id);
          if (!mounted) return;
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
              avatar_url: cached.avatar_url ?? null,
            } as any);
          }

          // 3) Ambil data terbaru dari server (parallel setelah cache ditampilkan)
          const fresh = await getProfile(u.id);
          if (!mounted) return;
          if (fresh) {
            setProfile(fresh);
            // 4) Simpan balik ke cache untuk next time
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
        }
      } catch (e: any) {
        if (mounted) setError(e?.message ?? "Gagal memuat profil");
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, []);

  return { loading, user, profile, error };
}
