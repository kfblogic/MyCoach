//lib/supabase.ts
import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

export const SESSION_TIMESTAMP_KEY = 'sb_login_at';
const DAY_MS = 24 * 60 * 60 * 1000;

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: AsyncStorage,          // <-- penting: persist session antar-restart
    autoRefreshToken: true,         // refresh access token otomatis
    persistSession: true,           // simpan session ke storage
    detectSessionInUrl: false,      // RN tidak butuh parsing URL
  },
});

// Stempel waktu setiap kali ada session baru/refresh.
// Hapus stempel saat SIGNED_OUT.
supabase.auth.onAuthStateChange(async (event, session) => {
  try {
    if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
      await AsyncStorage.setItem(SESSION_TIMESTAMP_KEY, String(Date.now()));
    }
    if (event === 'SIGNED_OUT') {
      await AsyncStorage.removeItem(SESSION_TIMESTAMP_KEY);
    }
  } catch {}
});

// Util optional: cek apakah session sudah > 24 jam
export async function isSessionStale24h() {
  try {
    const raw = await AsyncStorage.getItem(SESSION_TIMESTAMP_KEY);
    if (!raw) return true;
    const ts = Number(raw);
    if (!Number.isFinite(ts)) return true;
    return Date.now() - ts > DAY_MS;
  } catch {
    return true;
  }
}
