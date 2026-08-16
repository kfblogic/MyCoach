// lib/verify/faceScanValidation.ts
// Validasi on-device untuk foto scan wajah verifikasi akun: wajah harus terdeteksi & pas
// di frame, foto tidak boleh gelap, dan best-effort cek masker/penutup wajah.
//
// Deteksi wajah pakai @react-native-ml-kit/face-detection (Google ML Kit, on-device).
// Cek kecerahan pakai react-native-image-colors (rata-rata warna foto).
//
// ponytail: cek masker di sini BUKAN classifier khusus (butuh model terlatih terpisah,
// di luar scope) — cuma heuristik: kalau landmark bagian bawah wajah (hidung/mulut) tidak
// kedeteksi ML Kit sama sekali, kemungkinan besar tertutup. Bisa saja false-positive/negative
// di kondisi tertentu (pencahayaan ekstrem, sudut wajah miring) — cukup untuk gate dasar,
// bukan jaminan akurasi sempurna.
import { Image } from "react-native";
import FaceDetection from "@react-native-ml-kit/face-detection";

// ponytail: require optional — modul native ini tidak ada di binary lama/Expo Go, dan import
// statis bikin SELURUH file yang mengimpornya crash saat load (route jadi "missing default export").
// Kalau tidak ada, cek kecerahan di-skip; deteksi wajah tetap jalan.
let ImageColors: typeof import("react-native-image-colors").default | null = null;
try {
  ImageColors = require("react-native-image-colors").default;
} catch {
  ImageColors = null;
}

export type FaceScanResult = { ok: boolean; reasons: string[] };

const MIN_BRIGHTNESS = 70; // luminance 0-255
const MIN_FACE_WIDTH_RATIO = 0.28;
const MAX_FACE_WIDTH_RATIO = 0.9;
const MAX_CENTER_OFFSET_RATIO = 0.22;

function hexToLuminance(hex: string): number {
  const clean = hex.replace("#", "").slice(0, 6).padEnd(6, "0");
  const r = parseInt(clean.slice(0, 2), 16) || 0;
  const g = parseInt(clean.slice(2, 4), 16) || 0;
  const b = parseInt(clean.slice(4, 6), 16) || 0;
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

function getImageSize(uri: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    Image.getSize(uri, (width, height) => resolve({ width, height }), reject);
  });
}

// Cek kecerahan generik (dipakai juga oleh capture e-KTP, yang tidak butuh deteksi wajah tapi
// tetap harus ditolak kalau fotonya gelap/silau — lihat validateDocumentCapture di bawah).
export async function checkBrightness(uri: string): Promise<string | null> {
  try {
    if (!ImageColors) return null;
    const colors = await ImageColors.getColors(uri, { fallback: "#888888", cache: false });
    const hex =
      colors.platform === "android" ? colors.average : colors.platform === "ios" ? colors.background : colors.dominant;
    if (hexToLuminance(hex) < MIN_BRIGHTNESS) {
      return "Foto terlalu gelap — pastikan pencahayaan cukup terang.";
    }
    return null;
  } catch {
    return null; // gagal baca warna (jarang terjadi) — jangan blokir submit karena masalah teknis di luar kendali user
  }
}

// Validasi foto dokumen (e-KTP): kecerahan + resolusi minimum (supaya teks tidak blur/terlalu
// kecil untuk terbaca). Tidak ada deteksi wajah di sini — beda dari validateFaceCapture.
export async function validateDocumentCapture(uri: string): Promise<FaceScanResult> {
  const reasons: string[] = [];

  const brightnessIssue = await checkBrightness(uri);
  if (brightnessIssue) reasons.push(brightnessIssue);

  try {
    const { width, height } = await getImageSize(uri);
    const shortSide = Math.min(width, height);
    if (shortSide < 600) {
      reasons.push("Resolusi foto terlalu rendah — pastikan seluruh e-KTP terlihat jelas dan tidak buram.");
    }
  } catch {
    // gagal baca dimensi — skip, bukan alasan untuk block
  }

  return { ok: reasons.length === 0, reasons };
}

export async function validateFaceCapture(uri: string): Promise<FaceScanResult> {
  const reasons: string[] = [];

  // 1. Kecerahan
  const brightnessIssue = await checkBrightness(uri);
  if (brightnessIssue) reasons.push(brightnessIssue);

  // 2. Deteksi wajah
  let faces: Awaited<ReturnType<typeof FaceDetection.detect>>;
  try {
    faces = await FaceDetection.detect(uri, { landmarkMode: "all", performanceMode: "accurate" });
  } catch (error) {
    console.log(error);
    reasons.push("Gagal memproses foto untuk deteksi wajah. Coba ambil ulang.");
    return { ok: false, reasons };
  }

  if (faces.length === 0) {
    reasons.push("Wajah tidak terdeteksi — pastikan wajah terlihat jelas menghadap kamera.");
    return { ok: false, reasons };
  }
  if (faces.length > 1) {
    reasons.push("Terdeteksi lebih dari satu wajah — pastikan hanya wajahmu di foto.");
  }

  const face = faces[0];

  // 3. Framing (ukuran & posisi wajah di frame)
  try {
    const { width: imgW, height: imgH } = await getImageSize(uri);
    const faceWidthRatio = face.frame.width / imgW;
    const centerX = face.frame.left + face.frame.width / 2;
    const centerY = face.frame.top + face.frame.height / 2;
    const offsetX = Math.abs(centerX - imgW / 2) / imgW;
    const offsetY = Math.abs(centerY - imgH / 2) / imgH;

    if (faceWidthRatio < MIN_FACE_WIDTH_RATIO) {
      reasons.push("Wajah terlalu kecil/jauh — dekatkan wajah ke kamera.");
    } else if (faceWidthRatio > MAX_FACE_WIDTH_RATIO) {
      reasons.push("Wajah terlalu dekat — jauhkan sedikit dari kamera.");
    }
    if (offsetX > MAX_CENTER_OFFSET_RATIO || offsetY > MAX_CENTER_OFFSET_RATIO) {
      reasons.push("Posisikan wajah tepat di tengah frame.");
    }
  } catch {
    // gagal baca dimensi gambar — skip cek framing, bukan alasan untuk block
  }

  // 4. Heuristik masker/penutup wajah (best-effort, lihat catatan di atas file)
  const lm = face.landmarks;
  const lowerFaceVisible = !!(lm?.noseBase && lm?.mouthLeft && lm?.mouthRight && lm?.mouthBottom);
  if (!lowerFaceVisible) {
    reasons.push("Bagian bawah wajah (hidung/mulut) tidak terdeteksi jelas — lepas masker/penutup wajah dan pastikan tidak tertutup.");
  }

  return { ok: reasons.length === 0, reasons };
}
