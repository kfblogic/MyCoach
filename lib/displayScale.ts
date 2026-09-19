// lib/displayScale.ts
// Pengaturan tampilan yang bisa diatur user (seperti pengaturan HP), semuanya dalam PERSEN:
//  - layout : Ukuran Layar — pengali seluruh dimensi (cw/wp/hp), termasuk font & ikon bawaannya
//  - text   : Ukuran Teks  — pengali tambahan khusus fontSize/lineHeight (lib/ScaledText.tsx)
//  - icon   : Ukuran Ikon  — pengali tambahan khusus ikon Figma (svgIcon di lib/icons)
// Root layout me-remount subtree lewat `useDisplayKey()` saat nilai berubah.
import { useSyncExternalStore } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

export type DisplayPrefKey = "layout" | "text" | "icon";
export type DisplayPrefs = Record<DisplayPrefKey, number>;

export const DISPLAY_PREF_META: Record<
  DisplayPrefKey,
  { label: string; hint: string; steps: number[] }
> = {
  layout: { label: "Ukuran Layar", hint: "Membesarkan/mengecilkan seluruh elemen di layar.", steps: [85, 90, 95, 100, 105, 110, 115, 120, 125] },
  text: { label: "Ukuran Teks", hint: "Ukuran huruf saja, tanpa mengubah elemen lain.", steps: [80, 90, 100, 110, 120, 130, 150] },
  icon: { label: "Ukuran Ikon", hint: "Ukuran ikon saja, tanpa mengubah teks.", steps: [80, 90, 100, 110, 120, 130, 150] },
};

export const DEFAULT_DISPLAY_PREFS: DisplayPrefs = { layout: 100, text: 100, icon: 100 };

const STORAGE_KEY = "display_prefs_v2";
const LEGACY_KEY = "display_size_v1"; // small/normal/large (0.9/1/1.12)

let current: DisplayPrefs = { ...DEFAULT_DISPLAY_PREFS };
let snapshotKey = "100-100-100";
const listeners = new Set<() => void>();

const keyOf = (p: DisplayPrefs) => `${p.layout}-${p.text}-${p.icon}`;
const emit = () => {
  snapshotKey = keyOf(current);
  listeners.forEach((cb) => cb());
};

const clamp = (k: DisplayPrefKey, v: unknown): number => {
  const steps = DISPLAY_PREF_META[k].steps;
  const n = typeof v === "number" && isFinite(v) ? v : 100;
  return Math.min(steps[steps.length - 1], Math.max(steps[0], Math.round(n)));
};

/** Pengali yang dibaca sinkron oleh cw()/wp()/hp() tiap render. */
export const getDisplayFactor = () => current.layout / 100;
export const getTextFactor = () => current.text / 100;
export const getIconFactor = () => current.icon / 100;
export const getDisplayPrefs = (): DisplayPrefs => current;

/** Muat pilihan tersimpan (dipanggil sekali saat app start). */
export async function loadDisplayPrefs() {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (raw) {
      const j = JSON.parse(raw);
      current = { layout: clamp("layout", j.layout), text: clamp("text", j.text), icon: clamp("icon", j.icon) };
      emit();
      return;
    }
    // migrasi pilihan lama (Kecil/Normal/Besar)
    const legacy = await AsyncStorage.getItem(LEGACY_KEY);
    if (legacy === "small" || legacy === "large") {
      current = { ...current, layout: legacy === "small" ? 90 : 110 };
      emit();
    }
  } catch {}
}

export async function setDisplayPrefs(next: Partial<DisplayPrefs>) {
  current = {
    layout: clamp("layout", next.layout ?? current.layout),
    text: clamp("text", next.text ?? current.text),
    icon: clamp("icon", next.icon ?? current.icon),
  };
  emit();
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(current));
  } catch {}
}

export const resetDisplayPrefs = () => setDisplayPrefs(DEFAULT_DISPLAY_PREFS);

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};

/** String kunci gabungan — dipakai root layout sebagai `key` supaya subtree remount. */
export function useDisplayKey(): string {
  return useSyncExternalStore(subscribe, () => snapshotKey, () => snapshotKey);
}

/** Nilai aktif (re-render saat berubah). */
export function useDisplayPrefs(): DisplayPrefs {
  useDisplayKey();
  return current;
}
