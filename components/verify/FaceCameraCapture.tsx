// components/verify/FaceCameraCapture.tsx
// Kamera custom in-app khusus selfie verifikasi wajah, kamera depan DIPAKSA lewat
// expo-camera `facing="front"`. ImagePicker.launchCameraAsync's `cameraType` hint
// TERBUKTI tidak selalu dipatuhi kamera OS bawaan device (banyak device Android
// tetap buka kamera belakang meski hint front diminta) — expo-camera lebih
// reliable karena kita render CameraView sendiri, bukan delegasi ke app kamera
// eksternal.
import React, { useEffect, useRef, useState } from "react";
import { View, Text, TouchableOpacity, ActivityIndicator } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as ImageManipulator from "expo-image-manipulator";
import { XMarkIcon } from "react-native-heroicons/solid";

type Props = {
  onCaptured: (uri: string) => void;
  onCancel: () => void;
};

export default function FaceCameraCapture({ onCaptured, onCancel }: Props) {
  const [permission, requestPermission] = useCameraPermissions();
  const [busy, setBusy] = useState(false);
  const cameraRef = useRef<CameraView>(null);

  useEffect(() => {
    if (permission && !permission.granted) requestPermission();
  }, [permission]);

  async function handleShutter() {
    if (!cameraRef.current || busy) return;
    setBusy(true);
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.9 });
      if (!photo?.uri) return;
      // Bake-in EXIF orientation sekali (lihat catatan sama di KtpCameraCapture) —
      // validateFaceCapture baca pixel mentah untuk deteksi wajah.
      const normalized = await ImageManipulator.manipulateAsync(photo.uri, [], {
        compress: 1,
        format: ImageManipulator.SaveFormat.JPEG,
      });
      onCaptured(normalized.uri);
    } catch {
      onCancel();
    } finally {
      setBusy(false);
    }
  }

  if (!permission || !permission.granted) {
    return (
      <View style={{ flex: 1, backgroundColor: "#000", alignItems: "center", justifyContent: "center", padding: 24 }}>
        <Text style={{ color: "#fff", textAlign: "center", marginBottom: 16 }}>Izin kamera diperlukan untuk verifikasi wajah.</Text>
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
    <View style={{ flex: 1, backgroundColor: "#000" }}>
      <CameraView ref={cameraRef} style={{ flex: 1 }} facing="front" />

      <TouchableOpacity
        onPress={onCancel}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        style={{ position: "absolute", top: 48, left: 20, width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(0,0,0,0.5)", alignItems: "center", justifyContent: "center" }}
      >
        <XMarkIcon size={20} color="#fff" />
      </TouchableOpacity>

      <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center" }}>
        <View style={{ width: "65%", aspectRatio: 1, borderRadius: 999, borderWidth: 3, borderColor: "#D6B24E" }} />
      </View>

      <View style={{ position: "absolute", bottom: 40, left: 0, right: 0, alignItems: "center" }}>
        <TouchableOpacity
          onPress={handleShutter}
          disabled={busy}
          style={{ width: 74, height: 74, borderRadius: 37, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", opacity: busy ? 0.6 : 1 }}
        >
          {busy ? <ActivityIndicator color="#000" /> : <View style={{ width: 60, height: 60, borderRadius: 30, borderWidth: 3, borderColor: "#D6B24E" }} />}
        </TouchableOpacity>
      </View>
    </View>
  );
}
