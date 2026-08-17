// lib/openMapsNavigation.ts
// Buka titik lokasi booking di Google Maps / Apple Maps dengan navigasi langsung
// (bukan cuma preview) — dipakai trainer di booking-detail, schedule, & history.
import { Platform, Linking, ActionSheetIOS } from "react-native";
import { showAppAlert } from "@components/ui/AppAlert";

export function openMapsNavigation(lat: number, lng: number, name?: string) {
  const label = encodeURIComponent(name || "Lokasi Customer");
  const googleUrl = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
  const appleUrl = `maps://maps.apple.com/?daddr=${lat},${lng}&q=${label}`;

  if (Platform.OS === "ios") {
    ActionSheetIOS.showActionSheetWithOptions(
      { title: "Buka Navigasi dengan", options: ["Apple Maps", "Google Maps", "Batal"], cancelButtonIndex: 2 },
      (index) => {
        if (index === 0) Linking.openURL(appleUrl);
        if (index === 1) Linking.openURL(googleUrl);
      }
    );
  } else {
    showAppAlert({
      type: "info",
      title: "Buka Navigasi",
      message: "Pilih aplikasi peta:",
      actions: [
        { label: "Batal", style: "cancel" },
        { label: "Google Maps", onPress: () => Linking.openURL(googleUrl) },
      ],
    });
  }
}
