// lib/auth/signupDraft.ts
// Draft persistence (AsyncStorage) untuk wizard registrasi customer & trainer —
// supaya isian tidak hilang kalau app ditutup/di-kill di tengah wizard.
// Jangan simpan kredensial (password) di sini.

import AsyncStorage from "@react-native-async-storage/async-storage";

export const CUSTOMER_SIGNUP_DRAFT_KEY = "signup_draft_customer_v1";
export const TRAINER_SIGNUP_DRAFT_KEY = "signup_draft_trainer_v1";

export async function saveSignupDraft<T>(key: string, data: T): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(data));
  } catch {
    // ponytail: gagal simpan draft bukan fatal, wizard tetap jalan tanpa persistence
  }
}

export async function loadSignupDraft<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export async function clearSignupDraft(key: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(key);
  } catch {
    // ignore
  }
}
