// lib/auth/registerPushToken.ts
import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import { supabase } from "@lib/supabase";

/**
 * Register Expo Push Token ke tabel push_tokens di Supabase.
 * Panggil setelah user login berhasil.
 * Aman dipanggil berkali-kali (upsert berdasarkan user_id + token).
 */
export async function registerPushToken(): Promise<void> {
  try {
    console.log("[registerPushToken] start. isDevice:", Device.isDevice, "platform:", Platform.OS);

    // Skip web; izinkan Expo Go / dev client di Android & iOS
    if (Platform.OS === "web") {
      console.log("[registerPushToken] Web platform, skip.");
      return;
    }

    // Minta permission
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    console.log("[registerPushToken] permission status:", existingStatus);

    if (existingStatus !== "granted") {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== "granted") {
      console.log("[registerPushToken] Permission denied.");
      return;
    }

    // Dapatkan Expo Push Token
    const tokenData = await Notifications.getExpoPushTokenAsync({
      projectId: "ff1d4c51-dd4d-4ab0-8b4b-06ae312eccaf",
    });
    const token = tokenData.data; // format: "ExponentPushToken[xxxxx]"

    if (!token) {
      console.log("[registerPushToken] Token kosong.");
      return;
    }

    // Ambil user ID
    const { data: auth } = await supabase.auth.getUser();
    const userId = auth.user?.id;
    if (!userId) {
      console.log("[registerPushToken] User belum login.");
      return;
    }

    const platform = Platform.OS; // "android" | "ios"

    // PENTING: lepaskan token device ini dari user lain (mis. akun trainer
    // sebelumnya yang login di device sama). Jika tidak, satu token bisa termap
    // ke >1 user_id sehingga notifikasi akun lama tetap masuk ke device ini.
    const { error: cleanupErr } = await supabase
      .from("push_tokens")
      .delete()
      .eq("token", token)
      .neq("user_id", userId);

    if (cleanupErr) {
      console.log("[registerPushToken] Error cleanup token user lain:", cleanupErr.message);
    }

    // Upsert ke push_tokens
    const { error } = await supabase
      .from("push_tokens")
      .upsert(
        {
          user_id: userId,
          token,
          platform,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id,token" }
      );

    if (error) {
      console.log("[registerPushToken] Error upsert:", error.message);
    } else {
      console.log("[registerPushToken] Token terdaftar:", token.slice(0, 30) + "...");
    }
  } catch (e: any) {
    console.log("[registerPushToken] Error:", e?.message);
  }
}

/**
 * Hapus push token device ini dari push_tokens, terlepas dari user mana pun
 * yang memilikinya. Dipakai saat logout DAN saat sesi hilang sendiri (token
 * refresh gagal/revoked) — kedua kasus butuh hapus-by-token karena di kasus
 * kedua sesi sudah tidak ada lagi saat handler ini jalan, jadi userId tidak
 * bisa diandalkan untuk match baris yang mau dihapus.
 */
export async function unregisterPushToken(): Promise<void> {
  try {
    if (!Device.isDevice) return;

    const tokenData = await Notifications.getExpoPushTokenAsync({
      projectId: "ff1d4c51-dd4d-4ab0-8b4b-06ae312eccaf",
    });
    const token = tokenData.data;
    if (!token) return;

    await supabase.from("push_tokens").delete().eq("token", token);

    console.log("[unregisterPushToken] Token dihapus.");
  } catch (e: any) {
    console.log("[unregisterPushToken] Error:", e?.message);
  }
}

/**
 * Pasang listener global: begitu Supabase melaporkan SIGNED_OUT (baik lewat
 * tombol Logout maupun sesi yang invalid/expired sendiri), token push device
 * ini langsung dilepas. Tanpa ini, sign-out yang bukan lewat handleLogout()
 * (mis. refresh token revoked) membiarkan baris push_tokens lama nyangkut —
 * device tetap menerima notifikasi akun lama (booking cancelled, dst) padahal
 * app sudah menampilkan layar belum-login.
 */
export function attachPushTokenCleanupOnSignOut() {
  const { data } = supabase.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_OUT") {
      unregisterPushToken();
    }
  });
  return () => data.subscription.unsubscribe();
}
