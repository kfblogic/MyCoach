// lib/security/pickerGuard.ts
// Picker/kamera sistem (galeri, dokumen, kamera, dialog izin) di Android memindahkan app ke
// `background` lalu `active` — itu bukan "user meninggalkan app" dan tidak boleh memicu kunci
// PIN. Modul ini membungkus fungsi picker expo SEKALI sehingga 35+ pemanggil tidak perlu diubah;
// AppLockGate menanyakan `isSystemPickerOpen()` saat app kembali aktif.
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";

let openCount = 0;
let graceUntil = 0;

/** true selama picker sistem terbuka (+ jeda singkat setelah selesai). */
export const isSystemPickerOpen = () => openCount > 0 || Date.now() < graceUntil;

function guard(mod: any, name: string) {
  const orig = mod?.[name];
  if (typeof orig !== "function" || orig.__pickerGuarded) return;
  const wrapped = async (...args: unknown[]) => {
    openCount += 1;
    try {
      return await orig.apply(mod, args);
    } finally {
      openCount -= 1;
      graceUntil = Date.now() + 3000;
    }
  };
  (wrapped as any).__pickerGuarded = true;
  try {
    mod[name] = wrapped;
  } catch {
    // Modul tidak bisa diubah (ESM beku) — kunci PIN tetap aktif seperti biasa, tidak berbahaya.
  }
}

let installed = false;
export function installPickerGuard() {
  if (installed) return;
  installed = true;
  for (const n of [
    "launchImageLibraryAsync",
    "launchCameraAsync",
    "requestCameraPermissionsAsync",
    "requestMediaLibraryPermissionsAsync",
  ]) guard(ImagePicker, n);
  guard(DocumentPicker, "getDocumentAsync");
}
