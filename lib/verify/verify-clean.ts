// lib/verify-clean.ts
import * as SecureStore from "expo-secure-store";
import * as FileSystem from "expo-file-system";
import { Platform } from "react-native";
import { useVerifyStore } from "@lib/verify/verify-store";

// Daftar key lama/baru yang pernah dipakai persist
const PERSIST_KEYS = ["verify-draft-v1", "verify-draft-v2"];

export async function clearVerifyLocalCache(opts?: {
  // kalau kamu simpan uri lokal ke store, kirimkan di sini supaya sekalian dihapus
  ktpUri?: string | null;
  faceUri?: string | null;
}) {
  try {
    // 1) Hapus file gambar lokal (aman: idempotent true)
    if (opts?.ktpUri) {
      try { await FileSystem.deleteAsync(opts.ktpUri, { idempotent: true }); } catch {}
    }
    if (opts?.faceUri) {
      try { await FileSystem.deleteAsync(opts.faceUri, { idempotent: true }); } catch {}
    }

    // 2) Kosongkan state di memori (zustand)
    try {
      await (useVerifyStore.getState() as any).reset?.();
    } catch {}

    // 3) Bersihkan storage persist (SecureStore / dll)
    //    a) via API resmi middleware persist
    try {
      const anyStore = useVerifyStore as any;
      await anyStore?.persist?.clearStorage?.();   // hapus isi storage
      await anyStore?.persist?.rehydrate?.();      // rehydrate ulang (kosong)
    } catch {}

    //    b) jaga-jaga: hapus manual key lama/baru di SecureStore
    if (Platform.OS === "ios" || Platform.OS === "android") {
      for (const key of PERSIST_KEYS) {
        try { await SecureStore.deleteItemAsync(key); } catch {}
      }
    }
  } catch (e) {
    // Tidak apa-apa kalau ada yang gagal sebagian—yang penting tidak crash
    console.log("clearVerifyLocalCache error:", e);
  }
}
