// components/verify/KtpCameraCapture.tsx
// Kamera custom in-app khusus scan e-KTP: viewfinder HANYA menampilkan area frame
// berasio kartu ID (bukan preview layar penuh) — CameraView sendiri di-size persis
// ke kotak frame, jadi hasil capture otomatis sudah "ter-crop" ke area itu tanpa
// perlu hitung mapping koordinat layar->foto manual (rawan meleset antar device).
import React, { useEffect, useRef, useState } from "react";
import { View, Text, TouchableOpacity, useWindowDimensions, ActivityIndicator } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as ImageManipulator from "expo-image-manipulator";
import { XMarkIcon } from "react-native-heroicons/solid";
import { recognizeKtp } from "@lib/verify/ktpOcr";
import { useVerifyStore } from "@lib/verify/verify-store";
import { showAppAlert } from "@components/ui/AppAlert";

const KTP_RATIO = 85.6 / 53.98; // rasio fisik e-KTP (~1.586)

type Props = {
  onCaptured: (uri: string) => void;
  onCancel: () => void;
};

const CORNERS = [
  { top: -2, left: -2, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 12 },
  { top: -2, right: -2, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 12 },
  { bottom: -2, left: -2, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: 12 },
  { bottom: -2, right: -2, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: 12 },
] as const;

export default function KtpCameraCapture({ onCaptured, onCancel }: Props) {
  const { width: screenW } = useWindowDimensions();
  const [permission, requestPermission] = useCameraPermissions();
  const [busy, setBusy] = useState(false);
  const [pictureSize, setPictureSize] = useState<string | undefined>();
  const cameraRef = useRef<CameraView>(null);

  useEffect(() => {
    if (permission && !permission.granted) requestPermission();
  }, [permission]);

  // Default capture resolution device tertentu bisa jauh di bawah yang dibutuhkan
  // validasi (short side >= 600px) — minta ukuran foto terbesar yang didukung.
  async function handleCameraReady() {
    try {
      const sizes = await cameraRef.current?.getAvailablePictureSizesAsync();
      if (!sizes?.length) return;
      const best = sizes.reduce((a, b) => {
        const [aw, ah] = a.split("x").map(Number);
        const [bw, bh] = b.split("x").map(Number);
        return aw * ah >= bw * bh ? a : b;
      });
      setPictureSize(best);
    } catch {
      // gagal query ukuran — pakai default bawaan device
    }
  }

  const frameW = screenW * 0.88;
  const frameH = frameW / KTP_RATIO;

  async function handleShutter() {
    if (!cameraRef.current || busy) return;
    setBusy(true);
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.9 });
      if (!photo?.uri) return;

      // Android kadang mengembalikan file dengan EXIF orientation tag (bukan pixel
      // yang benar-benar tegak) — preview/Image merespect EXIF jadi kelihatan benar,
      // tapi OCR baca pixel mentah jadi teksnya kebaca miring. Re-encode sekali lewat
      // ImageManipulator supaya orientasi ke-bake ke pixel asli untuk semua pemakaian
      // berikutnya (OCR, preview, upload).
      const normalized = await ImageManipulator.manipulateAsync(photo.uri, [], {
        compress: 1,
        format: ImageManipulator.SaveFormat.JPEG,
      });
      const finalUri = normalized.uri;
      // ponytail: sensor Android kadang salah tebak orientasi device saat capture,
      // baking-EXIF di atas ini membantu di kebanyakan kasus tapi TIDAK 100%
      // konsisten (arah putarannya bisa kebalik tanpa pola yang bisa diprediksi
      // dari dimensi hasil saja — sudah dicoba & terbukti kadang malah salah).
      // Kalau ini masih sering meleset di lapangan, upgrade berikutnya: baca
      // photo.exif.Orientation langsung & rotate manual sesuai nilainya (bukan
      // nebak dari width/height), atau ganti ke library kamera lain.

      // Validasi konten via OCR on-device (bukan cuma brightness/resolusi) — kalau
      // OCR sendiri gagal (bukan karena bukan-KTP, tapi error teknis), jangan blokir
      // user, lanjut tanpa pre-fill field.
      const ocr = await recognizeKtp(finalUri).catch(() => null);
      if (ocr && !ocr.isKtp) {
        showAppAlert({
          type: "warning",
          title: "Bukan Foto e-KTP",
          message: "Foto yang diambil tidak terdeteksi sebagai e-KTP. Pastikan seluruh kartu terlihat jelas dalam frame lalu coba lagi.",
          actions: [{ label: "Coba Lagi" }],
        });
        return;
      }
      if (ocr?.fields && Object.keys(ocr.fields).length > 0) {
        await useVerifyStore.getState().setDraft(ocr.fields);
      }
      onCaptured(finalUri);
    } catch {
      onCancel();
    } finally {
      setBusy(false);
    }
  }

  if (!permission || !permission.granted) {
    return (
      <View style={{ flex: 1, backgroundColor: "#000", alignItems: "center", justifyContent: "center", padding: 24 }}>
        <Text style={{ color: "#fff", textAlign: "center", marginBottom: 16 }}>Izin kamera diperlukan untuk scan e-KTP.</Text>
        <TouchableOpacity onPress={requestPermission} style={{ backgroundColor: "#D6B24E", borderRadius: 12, paddingHorizontal: 20, paddingVertical: 10 }}>
          <Text style={{ color: "#1C1C1C", fontWeight: "700" }}>Izinkan Kamera</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={onCancel} style={{ marginTop: 16 }}>
          <Text style={{ color: "#999" }}>Batal</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: "#111" }}>
      <TouchableOpacity
        onPress={onCancel}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        style={{ position: "absolute", top: 48, left: 20, zIndex: 5, width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(0,0,0,0.5)", alignItems: "center", justifyContent: "center" }}
      >
        <XMarkIcon size={20} color="#fff" />
      </TouchableOpacity>

      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <Text style={{ color: "#fff", fontWeight: "600", marginBottom: 16 }}>Posisikan e-KTP dalam frame</Text>

        {/* Container tunggal frameW x frameH: viewfinder (clipped) + corner bracket
            (unclipped) berbagi bounds yang sama persis, jadi selalu align. */}
        <View style={{ width: frameW, height: frameH }}>
          <View style={{ width: "100%", height: "100%", borderRadius: 14, overflow: "hidden", backgroundColor: "#000" }}>
            <CameraView ref={cameraRef} style={{ width: "100%", height: "100%" }} facing="back" pictureSize={pictureSize} onCameraReady={handleCameraReady} />
          </View>
          {CORNERS.map((c, i) => (
            <View key={i} pointerEvents="none" style={{ position: "absolute", width: 32, height: 32, borderColor: "#D6B24E", ...c }} />
          ))}
        </View>
      </View>

      <View style={{ position: "absolute", bottom: 40, left: 0, right: 0, alignItems: "center" }}>
        <TouchableOpacity
          onPress={handleShutter}
          disabled={busy}
          style={{ width: 74, height: 74, borderRadius: 37, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", opacity: busy ? 0.6 : 1 }}
        >
          <View style={{ width: 60, height: 60, borderRadius: 30, borderWidth: 3, borderColor: "#D6B24E" }} />
        </TouchableOpacity>
      </View>

      {busy && (
        <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.55)", alignItems: "center", justifyContent: "center" }}>
          <View style={{ backgroundColor: "#1C1C1C", borderRadius: 16, paddingVertical: 24, paddingHorizontal: 32, alignItems: "center", gap: 12, borderWidth: 1, borderColor: "#D6B24E50" }}>
            <ActivityIndicator color="#D6B24E" size="large" />
            <Text style={{ color: "#fff", fontWeight: "600" }}>Memverifikasi e-KTP...</Text>
          </View>
        </View>
      )}
    </View>
  );
}
