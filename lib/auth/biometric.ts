// lib/auth/biometric.ts
import * as LocalAuthentication from "expo-local-authentication";
import * as SecureStore from "expo-secure-store";
import Constants from "expo-constants";

const KEY_REFRESH_PROTECTED = "sb_rt_protected_v1"; // dilindungi biometrik
const KEY_REFRESH_SHADOW    = "sb_rt_shadow_v1";    // tidak dilindungi (silent rotate)
const KEY_META              = "sb_bio_meta_v1";     // optional
const KEY_ENABLED           = "sb_bio_enabled_v1";  // flag UI
const IS_EXPO_GO            = Constants.appOwnership === "expo";

// --- utils kecil ---
function looksValidToken(s?: string | null) {
  // Supabase kamu mengembalikan token pendek (opaque), jadi cukup non-empty
  return !!(s && typeof s === "string" && s.length > 0);
}

type JsonRT = { rt?: string; ts?: number };
function pack(rt: string) { return JSON.stringify({ rt, ts: Date.now() }); }
function unpack(raw: string | null): string | null {
  if (!raw) return null;
  if (raw.trim().startsWith("{")) {
    try {
      const obj = JSON.parse(raw) as { rt?: string; ts?: number };
      return looksValidToken(obj.rt) ? obj.rt! : null;
    } catch {
      return null;
    }
  }
  // format lama (string polos)
  return looksValidToken(raw) ? raw : null;
}

export type BioMeta = { email?: string; userId?: string };

export async function isBiometricAvailable(): Promise<boolean> {
  const hasHw = await LocalAuthentication.hasHardwareAsync();
  const enrolled = await LocalAuthentication.isEnrolledAsync();
  return !!(hasHw && enrolled);
}

export async function isBiometricEnabledFlag(): Promise<boolean> {
  try {
    const v = await SecureStore.getItemAsync(KEY_ENABLED, { requireAuthentication: false });
    return v === "1";
  } catch { return false; }
}

/** Dipanggil SAAT MENGAKTIFKAN biometrik di Settings (interaktif). */
export async function saveBiometricSession(refreshToken: string, meta?: BioMeta) {
  const payload = pack(refreshToken);

  // Simpan PROTECTED (biometrik); di Expo Go: tanpa proteksi karena keterbatasan
  if (IS_EXPO_GO) {
    await SecureStore.setItemAsync(KEY_REFRESH_PROTECTED, payload);
  } else {
    await SecureStore.setItemAsync(KEY_REFRESH_PROTECTED, payload, {
      requireAuthentication: true,
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
      keychainService: KEY_REFRESH_PROTECTED,
    });
  }

  // Simpan SHADOW JUGA (agar listener bisa terus rotate diam-diam)
  await SecureStore.setItemAsync(KEY_REFRESH_SHADOW, payload);

  if (meta) await SecureStore.setItemAsync(KEY_META, JSON.stringify(meta));
  await SecureStore.setItemAsync(KEY_ENABLED, "1");
}

/** Listener: update SHADOW SAJA (tanpa prompt). */
export async function setBiometricRefreshTokenSilentlyIfEnabled(refreshToken: string) {
  const enabled = await SecureStore.getItemAsync(KEY_ENABLED);
  if (enabled !== "1") return;
  const payload = pack(refreshToken);
  await SecureStore.setItemAsync(KEY_REFRESH_SHADOW, payload);
}

export async function setBiometricProtectedTokenSilently(rt: string) {
  const enabled = await SecureStore.getItemAsync(KEY_ENABLED);
  if (enabled !== "1") return;

  const payload = pack(rt);
  if (IS_EXPO_GO) {
    await SecureStore.setItemAsync(KEY_REFRESH_PROTECTED, payload);
  } else {
    await SecureStore.setItemAsync(KEY_REFRESH_PROTECTED, payload, {
      requireAuthentication: true,
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
      keychainService: KEY_REFRESH_PROTECTED,
    });
  }
}


/** Dipakai saat user tekan tombol biometrik. */
export async function loadBiometricRefreshToken(): Promise<string | null> {
  // 1) Ambil PROTECTED dulu (interaktif untuk non-ExpoGo)
  const protectedRaw = IS_EXPO_GO
    ? await SecureStore.getItemAsync(KEY_REFRESH_PROTECTED)
    : await SecureStore.getItemAsync(KEY_REFRESH_PROTECTED, {
        requireAuthentication: true,
        keychainService: KEY_REFRESH_PROTECTED,
      });
  const protectedRT = unpack(protectedRaw);
  if (looksValidToken(protectedRT)) return protectedRT!;

  // 2) Fallback: ambil SHADOW (tanpa prompt), lalu PROMOSIKAN ke PROTECTED
  const shadowRT = unpack(await SecureStore.getItemAsync(KEY_REFRESH_SHADOW));
  if (!looksValidToken(shadowRT)) return null;

  // Kita sudah interaktif (user menekan tombol & sudah prompt sebelumnya di UI).
  // Promosikan ke PROTECTED agar berikutnya tidak basi.
  const payload = pack(shadowRT!);
  if (IS_EXPO_GO) {
    await SecureStore.setItemAsync(KEY_REFRESH_PROTECTED, payload);
  } else {
    await SecureStore.setItemAsync(KEY_REFRESH_PROTECTED, payload, {
      requireAuthentication: true,
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
      keychainService: KEY_REFRESH_PROTECTED,
    });
  }
  // Bersihkan shadow agar tidak ada drift lama
  await SecureStore.deleteItemAsync(KEY_REFRESH_SHADOW);

  return shadowRT!;
}

export async function clearBiometricSession() {
  await SecureStore.deleteItemAsync(KEY_REFRESH_PROTECTED, { keychainService: KEY_REFRESH_PROTECTED });
  await SecureStore.deleteItemAsync(KEY_REFRESH_SHADOW);
  await SecureStore.deleteItemAsync(KEY_META, { keychainService: KEY_META });
  await SecureStore.deleteItemAsync(KEY_ENABLED);
}

export async function promptBiometricOnce(promptMessage = "Autentikasi untuk melanjutkan") {
  const available = await isBiometricAvailable();
  if (!available) return { success: false, message: "Biometrik tidak tersedia atau belum diaktifkan di perangkat ini." };

  const result = await LocalAuthentication.authenticateAsync({
    promptMessage,
    cancelLabel: "Batal",
    disableDeviceFallback: false,
  });
  if (result.success) return { success: true };
  return {
    success: false,
    message:
      result.error === "user_cancel" ? "Autentikasi dibatalkan pengguna."
      : result.error === "lockout"   ? "Biometrik terkunci, coba lagi nanti."
      : "Autentikasi biometrik gagal.",
  };
}
