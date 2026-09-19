// lib/displayScale.ts
// Pengaturan "Ukuran Tampilan" (Kecil / Normal / Besar) — pengganti zoom manual
// untuk user di tablet/iPad atau yang mau teks & elemen lebih lega. Faktornya
// dikalikan ke `cw()` (lib/responsive.ts) dan `wp()/hp()` (lib/responsiveScreen.ts),
// jadi seluruh layar ikut berubah tanpa disentuh satu per satu.
import { useSyncExternalStore } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

export type DisplaySize = "small" | "normal" | "large";

export const DISPLAY_SIZES: { key: DisplaySize; label: string; factor: number }[] = [
  { key: "small", label: "Kecil", factor: 0.9 },
  { key: "normal", label: "Normal", factor: 1 },
  { key: "large", label: "Besar", factor: 1.12 },
];

const STORAGE_KEY = "display_size_v1";

let current: DisplaySize = "normal";
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((cb) => cb());

/** Faktor pengali aktif — dibaca sinkron oleh cw()/wp()/hp() tiap render. */
export const getDisplayFactor = () => DISPLAY_SIZES.find((s) => s.key === current)?.factor ?? 1;

/** Muat pilihan tersimpan (dipanggil sekali saat app start). */
export async function loadDisplaySize() {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (raw === "small" || raw === "normal" || raw === "large") {
      if (raw !== current) {
        current = raw;
        emit();
      }
    }
  } catch {}
}

export async function setDisplaySize(next: DisplaySize) {
  current = next;
  emit();
  try {
    await AsyncStorage.setItem(STORAGE_KEY, next);
  } catch {}
}

export function useDisplaySize(): DisplaySize {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    },
    () => current,
    () => current
  );
}
