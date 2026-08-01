// components/ui/LocationBubble.tsx
// Gelembung "lokasi dibagikan" di chat: preview peta statis + pilihan aplikasi
// peta saat ditekan (Google Maps / Apple Maps / Gojek, sesuai platform dan
// aplikasi yang benar-benar terpasang).
//
// Dipisah dari ChatScreen supaya ChatScreen tidak ikut menanggung import
// react-native-maps di semua jalur render pesan.
import React from "react";
import { View, Text, TouchableOpacity, Platform, Linking } from "react-native";
import MapView, { Marker } from "react-native-maps";
import { MapPinIcon } from "react-native-heroicons/solid";
import { showAppAlert } from "@components/ui/AppAlert";
import { useTranslation } from "@lib/i18n/useTranslation";

export type SharedLocation = { latitude: number; longitude: number; label?: string };

type Choice = { label: string; url: string; fallback?: string };

function buildChoices(loc: SharedLocation): Choice[] {
  const { latitude: lat, longitude: lng, label } = loc;
  const q = `${lat},${lng}`;
  const name = encodeURIComponent(label ?? "Shared location");
  const gmapsWeb = `https://www.google.com/maps/search/?api=1&query=${q}`;

  if (Platform.OS === "ios") {
    return [
      { label: "Apple Maps", url: `http://maps.apple.com/?ll=${q}&q=${name}` },
      { label: "Google Maps", url: `comgooglemaps://?q=${q}&center=${q}`, fallback: gmapsWeb },
    ];
  }

  return [
    { label: "Google Maps", url: `geo:${q}?q=${q}(${name})`, fallback: gmapsWeb },
    // Deep link GoRide: kalau Gojek tidak terpasang, `canOpenURL` gagal dan
    // kita beri tahu user alih-alih diam-diam membuka peta lain.
    { label: "Gojek", url: `gojek://goride?dropoff_latitude=${lat}&dropoff_longitude=${lng}` },
  ];
}

async function openChoice(c: Choice) {
  try {
    const ok = await Linking.canOpenURL(c.url);
    if (ok) {
      await Linking.openURL(c.url);
      return;
    }
  } catch {
    // jatuh ke fallback di bawah
  }
  if (c.fallback) {
    await Linking.openURL(c.fallback);
    return;
  }
  showAppAlert({
    type: "warning",
    title: `${c.label} tidak tersedia`,
    message: `Aplikasi ${c.label} sepertinya belum terpasang di perangkat ini.`,
  });
}

export function LocationBubble({
  location,
  isMe,
  textColor,
  surfaceColor,
}: {
  location: SharedLocation;
  isMe: boolean;
  textColor: string;
  surfaceColor: string;
}) {
  const { t } = useTranslation();
  const onPress = () => {
    const choices = buildChoices(location);
    showAppAlert({
      type: "info",
      title: t("cChat", "openLocation"),
      message: location.label ?? t("cChat", "sharedLocation"),
      actions: [
        ...choices.map((c) => ({ label: c.label, onPress: () => void openChoice(c) })),
        { label: t("common", "cancel"), onPress: () => {}, style: "cancel" as const },
      ],
    });
  };

  return (
    <TouchableOpacity
      activeOpacity={0.9}
      onPress={onPress}
      style={{
        marginTop: 8,
        borderRadius: 12,
        overflow: "hidden",
        backgroundColor: surfaceColor,
      }}
    >
      {/* Peta preview sengaja tidak interaktif — seluruh gelembung yang jadi
          tombol, sama seperti pratinjau lokasi di aplikasi chat lain. */}
      <View style={{ height: 130, width: 210 }} pointerEvents="none">
        <MapView
          style={{ flex: 1 }}
          initialRegion={{
            latitude: location.latitude,
            longitude: location.longitude,
            latitudeDelta: 0.005,
            longitudeDelta: 0.005,
          }}
          scrollEnabled={false}
          zoomEnabled={false}
          rotateEnabled={false}
          pitchEnabled={false}
          toolbarEnabled={false}
          liteMode
        >
          <Marker coordinate={{ latitude: location.latitude, longitude: location.longitude }} />
        </MapView>
      </View>

      <View style={{ flexDirection: "row", alignItems: "center", padding: 8, gap: 8 }}>
        <MapPinIcon size={16} color={isMe ? "#000" : "#E7CA66"} />
        <Text style={{ color: textColor, flex: 1 }} numberOfLines={1}>
          {location.label ?? t("cChat", "sharedLocation")}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

export default LocationBubble;
