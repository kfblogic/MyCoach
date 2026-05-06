// lib/profile-cache.ts
import AsyncStorage from "@react-native-async-storage/async-storage";

const KEY = (uid: string) => `profile_cache_${uid}`;

export type Gender = "male" | "female";
export type CachedProfile = {
id: string;
  full_name?: string | null;
  phone?: string | null;
  address?: string | null;
  country?: string | null;
  province?: string | null;
  city?: string | null;
  district?: string | null;
  village?: string | null;
  postal_code?: string | null;
  address_detail?: string | null;
  weight?: number | null;
  height?: number | null;
  bio?: string | null;
  gender?: "male" | "female" | null;
  email?: string | null;
  avatar_url?: string | null;
  updatedAt: number;
};

// simpan
export async function setCachedProfile(p: CachedProfile) {
  try {
    await AsyncStorage.setItem(KEY(p.id), JSON.stringify(p));
  } catch {}
}

// ambil
export async function getCachedProfile(uid: string): Promise<CachedProfile | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY(uid));
    return raw ? (JSON.parse(raw) as CachedProfile) : null;
  } catch {
    return null;
  }
}

// hapus ketika logout total
export async function clearCachedProfile(uid: string) {
  try { await AsyncStorage.removeItem(KEY(uid)); } catch {}
}
