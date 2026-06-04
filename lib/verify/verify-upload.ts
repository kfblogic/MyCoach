// lib/verify-upload.ts
import { File } from "expo-file-system";
import { Buffer } from "buffer";
import * as ImageManipulator from "expo-image-manipulator";
import { supabase } from "@lib/supabase";

/**
 * Kompres gambar → JPEG.
 * - Pakai API baru ImageManipulator.manipulate jika ada,
 *   fallback ke manipulateAsync jika belum ada.
 * - Ukuran file diambil dengan File.size (new API).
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

  let size = 0;
  try {
    const file = new File(result.uri as string);
    if (file.exists) size = file.size ?? 0;
  } catch {
    // abaikan jika gagal baca size
  }

  return { uri: result.uri as string, size };
}

/**
 * Baca file jadi base64 (new File API)
 */
async function fileToBase64(uri: string): Promise<string> {
  const bytes = await new File(uri).bytes();
  return Buffer.from(bytes).toString("base64");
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
