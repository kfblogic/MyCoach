// lib/profile.ts
import { supabase } from "@lib/supabase";
import type { User } from '@supabase/supabase-js';
import { router } from "expo-router";
import { Alert } from "react-native";
import { setBiometricRefreshTokenSilentlyIfEnabled } from "@lib/auth/biometric";
import { clearCachedProfile } from "@lib/profile-cache";
import { clearVerifyLocalCache } from "@lib/verify/verify-clean";
import { useVerifyStore } from "@lib/verify/verify-store";
import AsyncStorage from "@react-native-async-storage/async-storage";

export type AppRole = "customer" | "trainer";
export type Gender = "male" | "female";
export type ProfileRow = {
  id: string;
  email: string;
  full_name: string | null;
  phone: string | null;
  address?: string | null;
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
    .select("id, full_name, phone, address, weight, height, gender, bio, role, email, avatar_url, created_at")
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

export async function handleLogout() {
  try {
    const { data } = await supabase.auth.getSession();
    const latestRt = data.session?.refresh_token;
    console.log("latestRt: ", data);
    if (latestRt) {
      await setBiometricRefreshTokenSilentlyIfEnabled(latestRt);
    }
    const user = await getCurrentUser();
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
            error: error,
            tag: "profile:handleLogout(userStatus)"
          });
        } else {
          console.log("[handleLogout] user_status updated to offline");
        }
      } catch (e) {
        logErrorToServer({
          error: e,
          tag: "profile:handleLogout(userStatus fatal)"
        });
      }
      await clearCachedProfile(user.id);
    }
    const s = (useVerifyStore.getState() as any);
    await clearVerifyLocalCache({ ktpUri: s?.byUser?.__last?.ktpUri, faceUri: s?.byUser?.__last?.faceUri });
    await supabase.auth.signOut({ scope: "local" as const });
    try {
      await AsyncStorage.clear();
      console.log("[handleLogout] AsyncStorage cleared");
    } catch (e) {
      console.log("[handleLogout] Failed to clear AsyncStorage", e);
    }
    router.replace("/login");
  } catch (e: any) {
    Alert.alert("Logout gagal", e?.message ?? "Coba lagi.");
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
