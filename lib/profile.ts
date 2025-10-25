// lib/profile.ts
import { supabase } from "@lib/supabase";
import type { User } from '@supabase/supabase-js';
import { router } from "expo-router";
import { Alert } from "react-native";
import { setBiometricRefreshTokenSilentlyIfEnabled } from "@lib/auth/biometric";


export type AppRole = "customer" | "trainer";
export type ProfileRow = {
  id: string;
  full_name: string | null;
  phone: string | null;
  address?: string | null;
  role: AppRole | null;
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
    .select("id, full_name, phone, address, role, avatar_url")
    .eq("id", userId)
    .maybeSingle<ProfileRow>();
  if (error) throw error;
  return data ?? null;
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
    // await supabase.auth.signOut({ scope: "local" as const }); 
    router.replace("/login");
  } catch (e: any) {
    Alert.alert("Logout gagal", e?.message ?? "Coba lagi.");
  }
}

function slugify(input: string) {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");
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

  const { data: prof, error: profErr } = await supabase
    .from("profiles")
    .select("role, full_name")
    .eq("id", userId)
    .maybeSingle<{ role: "customer" | "trainer" | null; full_name: string | null }>();
  if (profErr) throw profErr;

  const role =
    prof?.role === "trainer" || prof?.role === "customer" ? prof.role : "customer";
  const displayName = prof?.full_name || "user";
  const slug = slugify(displayName);
  const short = userId.slice(0, 8);

  // ambil ekstensi
  const clean = fileUri.split("?")[0];
  const ext = (/\.(\w+)$/.exec(clean)?.[1] ?? "jpg").toLowerCase();
  const fileName = `${role}-${slug}-${short}.${ext}`;
  const path = `${userId}/${fileName}`;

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
    console.log(data);
    return data.signedUrl; // ✅ aman dari 'possibly null'
  }

  // public URL
  const { data } = supabase.storage.from("avatars").getPublicUrl(path);
  console.log(data);
  return data.publicUrl;
}
