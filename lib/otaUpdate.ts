// lib/otaUpdate.ts
// Cek OTA update (EAS Update) saat app dibuka — perbaikan JS bug bisa
// tersebar ke user tanpa lewat review Play Store/App Store. Native code
// (permission baru, dependency native baru) tetap wajib rilis toko biasa;
// ini cuma untuk perubahan JS/bundle.
import * as Updates from "expo-updates";
import { showAppAlert } from "@components/ui/AppAlert";
import { logErrorToServer } from "@lib/errorLogger";

export async function checkForOtaUpdate() {
  // Updates.isEnabled = false di Expo Go / dev client / build tanpa channel —
  // checkForUpdateAsync() akan throw di situasi itu, jadi keluar lebih awal.
  if (!Updates.isEnabled || __DEV__) return;

  try {
    const result = await Updates.checkForUpdateAsync();
    if (!result.isAvailable) return;

    await Updates.fetchUpdateAsync();

    showAppAlert({
      type: "info",
      title: "Update Tersedia",
      message: "Perbaikan terbaru sudah diunduh. Restart aplikasi sekarang untuk menerapkannya?",
      actions: [
        { label: "Nanti", style: "cancel" },
        { label: "Restart Sekarang", onPress: () => void Updates.reloadAsync() },
      ],
    });
  } catch (error) {
    // OTA check tidak boleh mengganggu UX kalau gagal (mis. offline) — cukup dicatat.
    logErrorToServer({ error, tag: "otaUpdate:check" });
  }
}
