// components/trainer/LocationCorrectionModal.tsx
// Trainer geser pin ke posisi sebenarnya (mis. GPS/pilihan customer meleset dari
// gerbang/gedung yang benar). Koreksi disimpan permanen per-customer lewat RPC
// save_location_correction — booking berikutnya di lokasi yang sama otomatis
// pakai titik ini (lihat lib/customer/locationCorrections.ts di sisi checkout).
import React, { useState } from "react";
import { View, Text, TouchableOpacity, Modal, ActivityIndicator } from "react-native";
import MapView, { Marker, PROVIDER_GOOGLE } from "react-native-maps";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { C, F } from "@components/auth/AuthTokens";
import { useAppLockActivity } from "@components/security/AppLockGate";
import { cw } from "@lib/responsive";
import { heightPercentageToDP as hp } from "react-native-responsive-screen";
import { showAppAlert } from "@components/ui/AppAlert";
import { saveLocationCorrection } from "@lib/trainer/saveLocationCorrection";
import { svgIcon } from "@lib/icons";
import CrossSvg from "@icons/cross.svg";

const CloseIcon = svgIcon(CrossSvg);

type Props = {
  visible: boolean;
  onClose: () => void;
  customerId: string;
  initialLat: number;
  initialLng: number;
  locationName?: string;
  onSaved: (lat: number, lng: number) => void;
};

export default function LocationCorrectionModal({
  visible,
  onClose,
  customerId,
  initialLat,
  initialLng,
  locationName,
  onSaved,
}: Props) {
  const insets = useSafeAreaInsets();
  const touchLock = useAppLockActivity();
  const [coords, setCoords] = useState({ latitude: initialLat, longitude: initialLng });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Reset ke titik awal tiap modal dibuka ulang (booking/lokasi beda).
  React.useEffect(() => {
    if (visible) {
      setCoords({ latitude: initialLat, longitude: initialLng });
      setSaveError(null);
    }
  }, [visible, initialLat, initialLng]);

  const handleSave = async () => {
    setSaving(true);
    setSaveError(null);
    try {
      const result = await saveLocationCorrection({
        customerId,
        originalLat: initialLat,
        originalLng: initialLng,
        correctedLat: coords.latitude,
        correctedLng: coords.longitude,
      });
      if (!result.ok) {
        // Error ditampilkan inline (bukan showAppAlert) — modal ini mau tetap
        // kebuka biar bisa retry, dan showAppAlert = <Modal> terpisah yang di
        // iOS gak akan muncul kalau ditumpuk di atas <Modal> ini yang masih visible.
        setSaveError(result.error);
        return;
      }
      onSaved(coords.latitude, coords.longitude);
      onClose();
      showAppAlert({
        type: "success",
        title: "Titik Lokasi Dikoreksi",
        message: "Booking berikutnya di lokasi ini akan otomatis pakai titik yang baru kamu simpan.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View onTouchStart={touchLock} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" }}>
        <View style={{ backgroundColor: C.bg, borderTopLeftRadius: cw(6), borderTopRightRadius: cw(6), paddingBottom: insets.bottom + cw(3) }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: cw(4.3), paddingTop: cw(5), paddingBottom: cw(2) }}>
            <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(4.4), color: C.textPrimary }}>Koreksi Titik Lokasi</Text>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <CloseIcon size={cw(4.6)} color={C.textPrimary} />
            </TouchableOpacity>
          </View>

          <Text style={{ paddingHorizontal: cw(4.3), fontFamily: F.body, fontSize: cw(3.3), color: C.textSecondary, marginBottom: cw(3) }}>
            Geser pin ke posisi sebenarnya (gerbang/gedung {locationName || "lokasi ini"}). Tersimpan permanen — booking berikutnya di sini otomatis akurat.
          </Text>

          <View style={{ marginHorizontal: cw(4.3), borderRadius: cw(3.2), overflow: "hidden", borderWidth: 1, borderColor: C.border }}>
            <MapView
              style={{ height: hp("38%") }}
              provider={PROVIDER_GOOGLE}
              region={{ latitude: coords.latitude, longitude: coords.longitude, latitudeDelta: 0.006, longitudeDelta: 0.006 }}
              onPress={(e) => setCoords(e.nativeEvent.coordinate)}
            >
              <Marker coordinate={coords} draggable onDragEnd={(e) => setCoords(e.nativeEvent.coordinate)} />
            </MapView>
          </View>

          <Text style={{ paddingHorizontal: cw(4.3), fontFamily: F.body, fontSize: cw(3), color: C.textMuted, marginTop: cw(2) }}>
            {coords.latitude.toFixed(6)}, {coords.longitude.toFixed(6)}
          </Text>

          {saveError ? (
            <Text style={{ paddingHorizontal: cw(4.3), fontFamily: F.body, fontSize: cw(3.1), color: C.error, marginTop: cw(2) }}>
              Gagal menyimpan: {saveError}
            </Text>
          ) : null}

          <View style={{ flexDirection: "row", gap: cw(2.6), paddingHorizontal: cw(4.3), marginTop: cw(4) }}>
            <TouchableOpacity
              onPress={onClose}
              style={{ flex: 1, borderWidth: 1, borderColor: C.primary, borderRadius: cw(3), paddingVertical: cw(3.6), alignItems: "center" }}
            >
              <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.8), color: C.primary }}>Batal</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleSave}
              disabled={saving}
              style={{ flex: 1, backgroundColor: C.primary, borderRadius: cw(3), paddingVertical: cw(3.6), alignItems: "center", opacity: saving ? 0.7 : 1 }}
            >
              {saving ? <ActivityIndicator color={C.bg} /> : (
                <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.8), color: C.bg }}>Simpan Koreksi</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}
