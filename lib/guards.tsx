// lib/guards.tsx
import React, { useEffect, useMemo, useState } from "react";
import { View, ActivityIndicator, Text, TouchableOpacity } from "react-native";
import { router } from "expo-router";
import { supabase } from "./supabase";

export type AppRole = "customer" | "trainer";

type ProfileRow = {
  id: string;
  role: AppRole | null;
  full_name?: string | null;
  phone?: string | null;
};

type UseSessionAndProfileResult = {
  loading: boolean;   // loading untuk fetch profile
  ready: boolean;     // SELURUH auth state siap ditilai (hindari flash)
  user: Awaited<ReturnType<typeof supabase.auth.getUser>>["data"]["user"] | null;
  profile: ProfileRow | null;
  isVerified: boolean;
  role: AppRole | null;
  error?: string | null;
  reason?: string | null;
};

export function useSessionAndProfile(): UseSessionAndProfileResult {
  const [user, setUser] = useState<UseSessionAndProfileResult["user"]>(null);
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [loading, setLoading] = useState<boolean>(false); // loading fetch profile
  const [ready, setReady] = useState<boolean>(false);     // auth hydrated (hindari flash)
  const [error, setError] = useState<string | null>(null);
  const [reason, setReason] = useState<string | null>(null);

  const [hydrated, setHydrated] = useState(false);

  // 1) Hydrate user dari session paling cepat
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (!mounted) return;
        setUser(data.session?.user ?? null);
      } catch (e: any) {
        if (mounted) setError(e?.message ?? "Gagal memuat sesi");
      } finally {
        // jangan set ready di sini; kita ingin fetch profile (jika ada user) dulu
      }
    })();

    // 2) Subscribe event auth; update user dan refetch profile
    const sub = supabase.auth.onAuthStateChange((event, session) => {
      // event "INITIAL_SESSION" biasanya pertama kali dipanggil
      if (event === "INITIAL_SESSION") setHydrated(true);
      setUser(session?.user ?? null);
      // kalau SDK kamu tidak mengirim INITIAL_SESSION, aman juga men-set hydrated saat event SIGNED_IN/SIGNED_OUT pertama
      if (!hydrated && (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "TOKEN_REFRESHED")) {
        setHydrated(true);
      }
    });

    return () => {
      sub.data.subscription.unsubscribe();
      mounted = false;
    };
  }, []);

  // 3) Fetch profile setiap kali user berubah; set ready saat siklus selesai
  useEffect(() => {
    if (!hydrated) return;
    let mounted = true;
    const run = async () => {
      setReady(false);
      if (!user?.id) {
        setProfile(null);
        setLoading(false);
        // beri micro delay agar transisi halus
        // setTimeout(() => setReady(true), 0);
        setReady(true);
        return;
      }
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from("profiles")
          .select("id, role, full_name, phone")
          .eq("id", user.id)
          .maybeSingle<ProfileRow>();
        if (!mounted) return;
        if (error) throw error;
        setProfile(data ?? null);
      } catch (e: any) {
        if (mounted) setError(e?.message ?? "Gagal memuat profil");
        setProfile(null);
      } finally {
        if (mounted) {
          setLoading(false);
          // beri sedikit grace time untuk mencegah flash
          // setTimeout(() => setReady(true), 60);
          setReady(true);
        }
      }
    };
    setReady(false); // setiap user berubah, kita “not ready” dulu
    run();
    return () => {
      mounted = false;
    };
  }, [hydrated, user?.id]);

  const isVerified = !!user?.email_confirmed_at;
  const role: AppRole | null = useMemo(() => {
    if (profile?.role === "customer" || profile?.role === "trainer") return profile.role;
    const metaRole = user?.user_metadata?.role;
    if (metaRole === "customer" || metaRole === "trainer") return metaRole;
    return null;
  }, [profile?.role, user?.user_metadata?.role]);

  useEffect(() => {
    if (!ready) return;
    if (!user) setReason("Anda belum login.");
    else if (!isVerified) setReason("Email Anda belum terverifikasi.");
    else if (!role) setReason("Peran pengguna tidak ditemukan.");
    else setReason(null);
  }, [user, isVerified, role]);

  return { loading, ready, user, profile, isVerified, role, error, reason };
}


/** Komponen Protected: menampilkan pesan alasan jika ditolak */
// lib/guards.tsx
export function Protected({
  requiredRole,
  children,
  redirectOnDeny = "/login",
  showDeniedScreen = false,           // <- tambahkan optional prop
}: {
  requiredRole?: AppRole;
  children: React.ReactNode;
  redirectOnDeny?: string;
  showDeniedScreen?: boolean;
}) {
  const { loading, ready, user, isVerified, role } = useSessionAndProfile();
  const [deniedReason, setDeniedReason] = useState<string | null>(null);

  useEffect(() => {
    if (!ready) return;
    if (!user) {
      setDeniedReason("Anda belum login. Silakan login terlebih dahulu.");
      return;
    }
    if (!isVerified) {
      setDeniedReason("Email Anda belum terverifikasi. Silakan cek inbox Anda.");
      return;
    }
    if (requiredRole && role !== requiredRole) {
      setDeniedReason(`Akses ditolak. Hanya ${requiredRole.toUpperCase()} yang dapat mengakses halaman ini.`);
      return;
    }
    setDeniedReason(null);
  }, [ready, user, isVerified, role, requiredRole]);

  // ⬇️ Silent redirect ketika ditolak (default)
  useEffect(() => {
    if (!ready) return;
    if (deniedReason && !showDeniedScreen) {
      router.replace(redirectOnDeny);
    }
  }, [ready, deniedReason, showDeniedScreen, redirectOnDeny]);

  if (!ready) {
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator />
        <Text className="text-white mt-3">Memeriksa akses…</Text>
      </View>
    );
  }

  if (deniedReason) {
    // Jika ingin tetap menampilkan layar pesan, aktifkan showDeniedScreen
    if (showDeniedScreen) {
      return (
        <View className="flex-1 items-center justify-center bg-black px-8">
          <Text className="text-red-400 text-center mb-4">{deniedReason}</Text>
          <TouchableOpacity
            onPress={() => router.replace(redirectOnDeny)}
            className="bg-[#C79B44] px-6 py-3 rounded-full"
          >
            <Text className="text-white font-semibold">Kembali ke Login</Text>
          </TouchableOpacity>
        </View>
      );
    }
    // Silent redirect state (sekilas loader)
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator />
        <Text className="text-white mt-3">Mengalihkan…</Text>
      </View>
    );
  }

  return <>{children}</>;
}