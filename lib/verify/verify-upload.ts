// lib/verify-upload.ts
import * as FileSystem from "expo-file-system/legacy";
import * as ImageManipulator from "expo-image-manipulator";
import { supabase } from "@lib/supabase";

/**
 * Kompres gambar → JPEG.
 * - Pakai API baru ImageManipulator.manipulate jika ada,
 *   fallback ke manipulateAsync jika belum ada.
 * - Ukuran file diambil dengan getInfoAsync (legacy-safe).
 */
export async function compressToJpeg(
  uri: string,
  maxWidth = 1280,
  quality = 0.82
): Promise<{ uri: string; size: number }> {
  const hasNew = typeof (ImageManipulator as any).manipulate === "function";

  const result = hasNew
    ? await (ImageManipulator as any).manipulate(
        uri,
        [{ resize: { width: maxWidth } }],
        { compress: quality, format: ImageManipulator.SaveFormat.JPEG }
      )
    : await ImageManipulator.manipulateAsync(
        uri,
        [{ resize: { width: maxWidth } }],
        { compress: quality, format: ImageManipulator.SaveFormat.JPEG }
      );

  // Ambil info memakai legacy API (tidak perlu File())
  let size = 0;
  try {
    const info: any = await FileSystem.getInfoAsync(result.uri);
    if (info?.exists && typeof info.size === "number") size = info.size;
  } catch {
    // abaikan jika gagal baca size
  }

  return { uri: result.uri as string, size };
}

/**
 * Baca file jadi base64 (legacy-safe)
 */
async function fileToBase64(uri: string) {
  return FileSystem.readAsStringAsync(uri, {
    encoding: FileSystem.EncodingType.Base64,
  });
}

/**
 * Invoke Edge Function untuk enkripsi & upload
 */
export async function uploadEncryptedAsset(
  localJpegUri: string,
  kind: "ktp" | "face"
): Promise<{ objectPath: string; iv_b64?: string }> {
  const base64 = await fileToBase64(localJpegUri);
  const { data, error } = await supabase.functions.invoke(
    "upload_verification_asset",
    { body: { kind, mime: "image/jpeg", dataBase64: base64 } }
  );
  if (error) throw error;
  return data as { objectPath: string; iv_b64?: string };
}
