// lib/profile.ts
import { supabase } from "@lib/supabase";
import type { User } from '@supabase/supabase-js';
import { router } from "expo-router";
import { setBiometricRefreshTokenSilentlyIfEnabled } from "@lib/auth/biometric";
import { unregisterPushToken } from "@lib/auth/registerPushToken";
import { clearCachedProfile } from "@lib/profile-cache";
import { clearVerifyLocalCache } from "@lib/verify/verify-clean";
import { useVerifyStore } from "@lib/verify/verify-store";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { showAppAlert } from "@components/ui/AppAlert";

export type AppRole = "customer" | "trainer";
export type Gender = "male" | "female";
export type ProfileRow = {
  id: string;
  email: string;
  full_name: string | null;
  phone: string | null;
  address?: string | null;
  country?: string | null;
  province?: string | null;
  city?: string | null;
  district?: string | null;
  village?: string | null;
  postal_code?: string | null;
  address_detail?: string | null;
  bio?: string | null;
  weight?: number | null;
  height?: number | null;
  gender: Gender | null;
  role: AppRole | null;
  created_at: string | null;
  avatar_url?: string | null;
};

export async function getCurrentUser(): Promise<User | null> {
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  return data.user ?? null;
}
export async function updateProfile(userId: string, row: Partial<ProfileRow>) {
  const { role, id, ...safe } = row;
  const { error } = await supabase
    .from("profiles")
    .update(safe)
    .eq("id", userId);
  if (error) throw error;
}

export async function getProfile(userId: string) {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, phone, address, country, province, city, district, village, postal_code, address_detail, weight, height, gender, bio, role, email, avatar_url, created_at")
    .eq("id", userId)
    .maybeSingle<ProfileRow>();
  if (error) throw error;
  return data ?? null;
}

export async function ensureRoleRecord(
  userId: string,
  role: "customer" | "trainer"
) {
  if (!userId) return;

  if (role === "customer") {
    // Pastikan baris di tabel customer ada, tapi jangan error kalau sudah ada
    const { error } = await supabase
      .from("customer")
      .upsert(
        {
          id: userId,
          // kolom lain bisa kamu isi default kalau mau, misalnya:
          // is_active: true,
        },
        {
          onConflict: "id",
        }
      );

    if (error) {
      logErrorToServer?.({
        error,
        tag: "ensureRoleRecord:customer",
      });
    }
    return;
  }

  if (role === "trainer") {
    const { error } = await supabase
      .from("trainer")
      .upsert(
        {
          id: userId,
          // kolom default trainer kalau ada
        },
        {
          onConflict: "id",
        }
      );

    if (error) {
      logErrorToServer?.({
        error,
        tag: "ensureRoleRecord:trainer",
      });
    }
    return;
  }
}


export async function upsertProfile(row: Partial<ProfileRow> & { id: string }) {
  const { error } = await supabase.from("profiles").upsert(row, { onConflict: "id" });
  if (error) throw error;
}

type LogoutOptions = {
  afterDelete?: boolean;  // true kalau dipanggil setelah delete-account
};

export async function handleLogout(opts?: LogoutOptions) {
  const afterDelete = opts?.afterDelete ?? false;

  try {
    let latestRt: string | undefined;

    // ============================
    // 1. Ambil session (KALAU BUKAN afterDelete)
    // ============================
    if (!afterDelete) {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (!error) {
          latestRt = data.session?.refresh_token;
          console.log("[handleLogout] session loaded (normal logout)");
        } else {
          console.log("[handleLogout] getSession error (ignored):", error);
        }
      } catch (e) {
        console.log("[handleLogout] getSession catch (ignored):", e);
      }
    }

    if (latestRt) {
      await setBiometricRefreshTokenSilentlyIfEnabled(latestRt);
    }

    // ============================
    // 2. Update user_status & clear profile (HANYA normal logout)
    // ============================
    let user: Awaited<ReturnType<typeof getCurrentUser>> | null = null;

    if (!afterDelete) {
      try {
        user = await getCurrentUser();
      } catch (e) {
        console.log("[handleLogout] getCurrentUser catch (ignored):", e);
      }

      if (user) {
        try {
          const { error } = await supabase
            .from("user_status")
            .update({
              is_online: false,
              last_seen_at: new Date().toISOString(),
            })
            .eq("user_id", user.id);

          if (error) {
            logErrorToServer({
              error,
              tag: "profile:handleLogout(userStatus)",
            });
          } else {
            console.log("[handleLogout] user_status updated to offline");
          }

          await clearCachedProfile(user.id);
        } catch (e) {
          logErrorToServer({
            error: e,
            tag: "profile:handleLogout(userStatus fatal)",
          });
        }
      }
    } else {
      console.log("[handleLogout] afterDelete = true → skip user_status & profile");
    }

    // ============================
    // 3. Clear verify local cache (selalu boleh)
    // ============================
    try {
      const s = useVerifyStore.getState() as any;
      await clearVerifyLocalCache({
        ktpUri: s?.byUser?.__last?.ktpUri,
        faceUri: s?.byUser?.__last?.faceUri,
      });
    } catch (e) {
      console.log("[handleLogout] clearVerifyLocalCache error (ignored):", e);
    }

    // ============================
    // 3.5 Lepas push token device ini (sebelum signOut, butuh sesi aktif).
    // Hanya normal logout — saat afterDelete sesi sudah invalid.
    // ============================
    if (!afterDelete) {
      try {
        await unregisterPushToken();
      } catch (e) {
        console.log("[handleLogout] unregisterPushToken error (ignored):", e);
      }
    }

    // ============================
    // 4. Supabase signOut lokal saja
    // ============================
    try {
      await supabase.auth.signOut({ scope: "local" as const });
      console.log("[handleLogout] supabase.auth.signOut(local) success");
    } catch (e) {
      // Kalau user sudah dihapus, error di sini aman untuk diabaikan
      console.log("[handleLogout] signOut(local) error (ignored):", e);
    }

    // ============================
    // 5. Bersihkan data milik user, BUKAN preferensi perangkat
    // ============================
    // `AsyncStorage.clear()` sebelumnya menghapus semuanya — termasuk pilihan
    // bahasa, flag onboarding, dan riwayat lokasi latihan. Akibatnya setelah
    // logout aplikasi kembali ke bahasa default dan mengulang onboarding,
    // padahal itu preferensi perangkat, bukan data akun.
    const DEVICE_PREF_KEYS = ["app_language_v1", "has_seen_onboarding_v1", "app_theme"];
    try {
      const keys = await AsyncStorage.getAllKeys();
      const toRemove = keys.filter((k) => !DEVICE_PREF_KEYS.includes(k));
      if (toRemove.length) await AsyncStorage.multiRemove(toRemove);
      console.log("[handleLogout] cleared", toRemove.length, "user keys");
    } catch (e) {
      console.log("[handleLogout] Failed to clear AsyncStorage", e);
    }

0
    router.replace("/sign-in");
  } catch (e: any) {
    const msg = e?.message ?? "";

    // Kalau dipanggil setelah delete, dan error-nya soal user tidak ada, anggap sukses
    if (opts?.afterDelete && msg.includes("user from sub claim in JWT")) {
      console.log(
        "[handleLogout] Ignoring error after delete-account:",
        msg
      );
      router.replace("/sign-in");
      return;
    }

    showAppAlert({ type: "error", title: "Logout gagal", message: msg || "Coba lagi." });
  }
}


/**
 * Upload avatar ke bucket 'avatars' lalu kembalikan URL.
 * @param userId Supabase auth user id
 * @param fileUri URI lokal (dari ImagePicker)
 * @param opts.useSignedUrl jika true -> kembalikan signed URL (default: false = public URL)
 * @param opts.expiresIn detik masa berlaku signed URL (default: 3600)
 */
export async function uploadAvatar(
  userId: string,
  fileUri: string,
  opts: { useSignedUrl?: boolean; expiresIn?: number } = {}
): Promise<string> {
  const { useSignedUrl = false, expiresIn = 3600 } = opts;

  // ambil ekstensi
  const clean = fileUri.split("?")[0];
  const ext = (/\.(\w+)$/.exec(clean)?.[1] ?? "jpg").toLowerCase();
  const path = `${userId}/avatar.${ext}`;

  // baca bytes → ArrayBuffer (kompatibel Expo)
  const resp = await fetch(fileUri);
  if (!resp.ok) throw new Error(`Gagal baca file lokal: ${resp.status}`);
  const bytes = await resp.arrayBuffer();
  const mime =
    resp.headers.get("content-type") ??
    (ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg");

  // upload
  const { error: upErr } = await supabase.storage.from("avatars").upload(path, bytes, {
    upsert: true,
    contentType: mime,
  });
  if (upErr) throw upErr;

  if (useSignedUrl) {
    const { data, error } = await supabase
      .storage
      .from("avatars")
      .createSignedUrl(path, expiresIn);

    if (error) throw error;
    if (!data || !data.signedUrl) {
      throw new Error("Gagal membuat signed URL.");
    }
    return data.signedUrl; // ✅ aman dari 'possibly null'
  }

  // public URL
  const { data } = supabase.storage.from("avatars").getPublicUrl(path);
  return data.publicUrl;
}
