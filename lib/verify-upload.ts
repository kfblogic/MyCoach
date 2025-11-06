// lib/verify-upload.ts
import * as FileSystem from "expo-file-system/legacy";
import * as ImageManipulator from "expo-image-manipulator";
import { supabase } from "@lib/supabase";

function createFile(uri: string) {
  const FS: any = FileSystem as any;
  const Ctor = FS?.File ?? (FS as any).File;
  if (!Ctor) throw new Error("FileSystem.File tidak tersedia (butuh Expo SDK v54+).");
  return new Ctor(uri);
}

export async function compressToJpeg(uri: string, maxWidth = 1280, quality = 0.82) {
  const hasNew = typeof (ImageManipulator as any).manipulate === "function";
  const result = hasNew
    ? await (ImageManipulator as any).manipulate(uri, [{ resize: { width: maxWidth } }], {
        compress: quality,
        format: ImageManipulator.SaveFormat.JPEG,
      })
    : await ImageManipulator.manipulateAsync(uri, [{ resize: { width: maxWidth } }], {
        compress: quality,
        format: ImageManipulator.SaveFormat.JPEG,
      });

  const file: any = createFile(result.uri);
  const info = await file.info();
  const size = info?.exists && typeof info.size === "number" ? (info.size as number) : 0;
  return { uri: result.uri as string, size };
}

async function fileToBase64(uri: string) {
  return FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
}

export async function uploadEncryptedAsset(
  localJpegUri: string,
  kind: "ktp" | "face"
): Promise<{ objectPath: string; iv_b64?: string }> {
  const base64 = await fileToBase64(localJpegUri);
  const { data, error } = await supabase.functions.invoke("upload_verification_asset", {
    body: { kind, mime: "image/jpeg", dataBase64: base64 },
  });
  if (error) throw error;
  return data as { objectPath: string; iv_b64?: string };
}
