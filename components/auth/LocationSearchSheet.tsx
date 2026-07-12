import React, { useEffect, useRef, useState } from "react";
import { View, Text, TextInput, TouchableOpacity, Modal, FlatList, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { RFValue } from "react-native-responsive-fontsize";
import { C, F } from "./AuthTokens";
import { SearchIcon } from "./icons";
import { XMarkIcon } from "react-native-heroicons/outline";

export type LocationResult = {
  label: string;
  latitude: number;
  longitude: number;
};

type Props = {
  visible: boolean;
  onClose: () => void;
  onSelect: (result: LocationResult) => void;
};

export default function LocationSearchSheet({ visible, onClose, onSelect }: Props) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<LocationResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [picked, setPicked] = useState<LocationResult | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!visible) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    setErrorText(null);
    if (query.trim().length < 3) {
      setResults([]);
      return;
    }
    debounceRef.current = setTimeout(async () => {
      try {
        setLoading(true);
        setErrorText(null);
        const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
          query
        )}&countrycodes=id&format=json&accept-language=id&limit=8`;
        const res = await fetch(url, { headers: { "User-Agent": "MyCoachApp/1.0" } });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        const mapped: LocationResult[] = Array.isArray(json)
          ? json.map((item: any) => ({
              label: item.display_name,
              latitude: parseFloat(item.lat),
              longitude: parseFloat(item.lon),
            }))
          : [];
        setResults(mapped);
      } catch (e) {
        setResults([]);
        setErrorText("Gagal memuat lokasi. Periksa koneksi internet kamu dan coba lagi.");
      } finally {
        setLoading(false);
      }
    }, 400);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, visible]);

  const handleSave = () => {
    if (!picked) return;
    onSelect(picked);
    setQuery("");
    setResults([]);
    setPicked(null);
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" }}>
        <SafeAreaView
          style={{
            backgroundColor: C.bg,
            borderTopLeftRadius: 12,
            borderTopRightRadius: 12,
            borderWidth: 1,
            borderColor: C.border,
            maxHeight: hp("75%"),
          }}
        >
          <View style={{ padding: wp("6%") }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: hp("2%") }}>
              <Text style={{ fontFamily: F.heading, fontSize: RFValue(22), color: C.textPrimary }}>Select Location</Text>
              <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <XMarkIcon size={20} color={C.textMuted} />
              </TouchableOpacity>
            </View>

            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                backgroundColor: C.surface,
                borderWidth: 1,
                borderColor: C.border,
                borderRadius: 12,
                paddingHorizontal: wp("4%"),
                marginBottom: hp("1.5%"),
              }}
            >
              <TextInput
                placeholder="Cari lokasi..."
                placeholderTextColor={C.placeholder}
                value={query}
                onChangeText={setQuery}
                style={{ flex: 1, paddingVertical: hp("1.6%"), fontFamily: F.body, fontSize: RFValue(14), color: C.textPrimary }}
              />
              <SearchIcon />
            </View>

            {loading ? <ActivityIndicator color={C.primary} style={{ marginVertical: hp("2%") }} /> : null}

            {!loading && errorText ? (
              <Text style={{ fontFamily: F.body, fontSize: RFValue(12), color: C.error, marginBottom: hp("1%") }}>{errorText}</Text>
            ) : null}
            {!loading && !errorText && query.trim().length >= 3 && results.length === 0 ? (
              <Text style={{ fontFamily: F.body, fontSize: RFValue(12), color: C.textMuted, marginBottom: hp("1%") }}>
                Lokasi tidak ditemukan. Coba kata kunci lain.
              </Text>
            ) : null}

            <FlatList
              data={results}
              keyExtractor={(item, idx) => `${item.latitude}-${item.longitude}-${idx}`}
              style={{ maxHeight: hp("35%") }}
              renderItem={({ item }) => {
                const active = picked?.label === item.label;
                return (
                  <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={() => setPicked(item)}
                    style={{
                      paddingVertical: hp("1.6%"),
                      paddingHorizontal: wp("3%"),
                      borderRadius: 10,
                      backgroundColor: active ? C.primarySurface : C.surface,
                      marginBottom: 8,
                      borderWidth: 1,
                      borderColor: active ? C.primary : C.border,
                    }}
                  >
                    <Text style={{ fontFamily: F.body, fontSize: RFValue(13), color: active ? C.primary : C.textSecondary }}>
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                );
              }}
            />

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={handleSave}
              disabled={!picked}
              style={{
                backgroundColor: C.primary,
                borderRadius: 12,
                paddingVertical: hp("1.8%"),
                alignItems: "center",
                marginTop: hp("2%"),
                opacity: picked ? 1 : 0.5,
              }}
            >
              <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(14), color: "#1C1C1C" }}>Save</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}
