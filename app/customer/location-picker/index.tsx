import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  FlatList,
  ScrollView,
  Modal,
  Pressable,
  KeyboardAvoidingView,
  useWindowDimensions,
} from "react-native";
import MapView, { Marker, Circle, Region, PROVIDER_GOOGLE, MapPressEvent } from "react-native-maps";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import HeaderActions from "my-coach/components/ui/BackChatHeader";
import * as Location from "expo-location";
import { showAppAlert } from "@components/ui/AppAlert";
import { useCustomerLocations } from "@hooks/customer/useCustomerLocations";

type Params = {
  categoryId?: string;
  category?: string;
  returnTo?: string;
};

type Suggestion = {
  id: string;
  title: string;
  subtitle: string;
  type: "venue" | "manual";
  latitude: number;
  longitude: number;
};

type SelectedLocation = {
  id: string;
  placeName: string;
  addressDetail: string;
  fullAddress: string;
  latitude: number;
  longitude: number;
  isManual: boolean;
  updatedAt: number;
};

const STORAGE_KEYS = {
  selected: "customer_selected_workout_location_v1",
  history: "customer_workout_location_history_v1",
};

const HISTORY_LIMIT = 8;

const INITIAL_REGION: Region = {
  latitude: -6.2,
  longitude: 106.816666,
  latitudeDelta: 0.02,
  longitudeDelta: 0.02,
};


function buildFullAddress(placeName: string, detail: string) {
  return detail.trim() ? [placeName, detail].filter(Boolean).join(" • ") : placeName;
}

async function resolveAddressFromCoords(lat: number, lng: number): Promise<string | null> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&accept-language=id`;
    const res = await fetch(url, { headers: { "User-Agent": "MyCoachApp/1.0" } });
    const json = await res.json();
    if (!json?.address) return null;
    const a = json.address as Record<string, string>;
    const parts = [
      a.village || a.hamlet || a.quarter || a.suburb,
      a.city_district || a.municipality,
      a.city || a.county,
      a.state,
    ].filter(Boolean);
    return parts.join(", ") || json.display_name || null;
  } catch {
    return null;
  }
}

async function getCurrentUserLocation(): Promise<
  { ok: true; latitude: number; longitude: number } | { ok: false; reason: string }
> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") {
      return { ok: false, reason: "Izin lokasi ditolak. Aktifkan izin lokasi di pengaturan aplikasi." };
    }
    const enabled = await Location.hasServicesEnabledAsync();
    if (!enabled) {
      return { ok: false, reason: "GPS/Layanan lokasi perangkat sedang nonaktif. Aktifkan dulu lalu coba lagi." };
    }
    const pos = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("Timeout mengambil lokasi. Pastikan GPS aktif lalu coba lagi.")), 10000)),
    ]);
    return { ok: true, latitude: pos.coords.latitude, longitude: pos.coords.longitude };
  } catch (e: any) {
    return { ok: false, reason: e?.message || "Gagal mengambil lokasi saat ini." };
  }
}

function normalizeText(text: string) {
  return text.toLowerCase().trim();
}

function getRandomId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function uniqueByKey(items: SelectedLocation[]) {
  const map = new Map<string, SelectedLocation>();
  for (const item of items) {
    const key = `${item.latitude.toFixed(5)}-${item.longitude.toFixed(5)}-${normalizeText(item.placeName)}-${normalizeText(item.addressDetail)}`;
    const prev = map.get(key);
    if (!prev || prev.updatedAt < item.updatedAt) map.set(key, item);
  }
  return [...map.values()].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, HISTORY_LIMIT);
}

/**
 * Pencarian tempat sungguhan lewat Nominatim (OpenStreetMap) — layanan yang
 * sama yang sudah dipakai reverse-geocode di layar ini, jadi tidak ada kunci
 * API atau biaya baru. Sebelumnya daftar hasil di sini cuma MOCK_SUGGESTIONS
 * statis, sehingga user tidak bisa mencari alamat apa pun.
 */
async function searchPlaces(query: string): Promise<Suggestion[]> {
  const q = query.trim();
  if (q.length < 3) return [];
  const url =
    "https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=8" +
    "&countrycodes=id&accept-language=id&q=" + encodeURIComponent(q);
  try {
    const res = await fetch(url, { headers: { "User-Agent": "MyCoachID/1.0" } });
    if (!res.ok) return [];
    const rows = (await res.json()) as any[];
    return (rows ?? []).map((r, i) => {
      const name: string = r.name || (r.display_name ?? "").split(",")[0] || "Lokasi";
      const rest: string = (r.display_name ?? "").split(",").slice(1).join(",").trim();
      return {
        id: `osm-${r.osm_type ?? "x"}-${r.osm_id ?? i}`,
        title: name,
        subtitle: rest || (r.type ?? "Lokasi"),
        type: "venue" as const,
        latitude: Number(r.lat),
        longitude: Number(r.lon),
      };
    }).filter((x) => Number.isFinite(x.latitude) && Number.isFinite(x.longitude));
  } catch {
    return [];
  }
}

function LocationCard({ item, onPress }: { item: SelectedLocation; onPress: () => void }) {
  return (
    <TouchableOpacity activeOpacity={0.9} onPress={onPress} className="mb-3 rounded-2xl border border-white/10 bg-[#121212] p-4">
      <View className="flex-row items-start gap-3">
        <View className="h-10 w-10 items-center justify-center rounded-2xl bg-[#E7CA66]/10">
          <Ionicons name={item.isManual ? "home-outline" : "location-outline"} size={18} color="#E7CA66" />
        </View>

        <View className="flex-1">
          <View className="flex-row items-center gap-2">
            <Text className="text-[14px] font-extrabold text-white" numberOfLines={1}>
              {item.placeName}
            </Text>
            {item.isManual ? (
              <View className="rounded-full bg-[#E7CA66]/10 px-2 py-0.5">
                <Text className="text-[10px] font-bold text-[#E7CA66]">Manual</Text>
              </View>
            ) : null}
          </View>
          <Text className="mt-1 text-[11px] leading-4 text-white/60" numberOfLines={2}>
            {item.addressDetail || item.fullAddress}
          </Text>
        </View>

        <Ionicons name="chevron-forward" size={16} color="#E7CA66" />
      </View>
    </TouchableOpacity>
  );
}

function SearchBar({
  query,
  onChangeQuery,
  onSearch,
}: {
  query: string;
  onChangeQuery: (text: string) => void;
  onSearch: () => void;
}) {
  return (
    <View className="flex-row items-center gap-3 rounded-2xl border border-[#C79B44] bg-[#1C1B1B] px-4 py-3">
      <Ionicons name="search" size={18} color="#E7CA66" />
      <TextInput
        value={query}
        onChangeText={onChangeQuery}
        placeholder="Cari gym, hotel, mall, atau alamat..."
        placeholderTextColor="#9C8B5A"
        className="flex-1 text-[14px] text-white"
        returnKeyType="search"
        onSubmitEditing={onSearch}
      />
      <TouchableOpacity onPress={onSearch} activeOpacity={0.85} className="rounded-xl bg-white/5 px-3 py-2">
        <Text className="font-bold text-[#E7CA66]">Cari</Text>
      </TouchableOpacity>
    </View>
  );
}

function MapPanel({
  selected,
  minimized,
  onToggleMinimize,
  onClose,
  onMapPress,
  onMarkerDragEnd,
  mapRef,
  onMyLocation,
  locatingUser,
}: {
  selected: SelectedLocation | null;
  minimized: boolean;
  onToggleMinimize: () => void;
  onClose: () => void;
  onMapPress: (event: MapPressEvent) => void;
  onMarkerDragEnd: (event: any) => void;
  mapRef: React.RefObject<MapView | null>;
  onMyLocation: () => void;
  locatingUser: boolean;
}) {
  return (
    <View className="overflow-hidden rounded-[24px] border border-white/10 bg-[#141414]">
      <View className="flex-row items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
        <View className="flex-1">
          <Text className="font-extrabold text-white">Peta lokasi</Text>
          <Text className="mt-1 text-[11px] text-white/55" numberOfLines={1}>
            Geser pin atau tap area peta untuk memilih titik latihan.
          </Text>
        </View>

        <View className="flex-row items-center gap-2">
          <TouchableOpacity onPress={onMyLocation} disabled={locatingUser} className="h-10 w-10 items-center justify-center rounded-xl bg-[#E7CA66]/10">
            {locatingUser
              ? <ActivityIndicator size={16} color="#E7CA66" />
              : <Ionicons name="navigate" size={16} color="#E7CA66" />
            }
          </TouchableOpacity>
          <TouchableOpacity onPress={onToggleMinimize} className="h-10 w-10 items-center justify-center rounded-xl bg-white/5">
            <Ionicons name={minimized ? "expand" : "contract"} size={18} color="#E7CA66" />
          </TouchableOpacity>
          <TouchableOpacity onPress={onClose} className="h-10 w-10 items-center justify-center rounded-xl bg-white/5">
            <Ionicons name="close" size={18} color="#E7CA66" />
          </TouchableOpacity>
        </View>
      </View>

      <View className={minimized ? "h-48" : "h-80"}>
        <MapView
          ref={mapRef}
          style={{ flex: 1 }}
          provider={PROVIDER_GOOGLE}
          initialRegion={selected ? { latitude: selected.latitude, longitude: selected.longitude, latitudeDelta: 0.012, longitudeDelta: 0.012 } : INITIAL_REGION}
          showsUserLocation={true}
          showsMyLocationButton={false}
          onPress={onMapPress}
        >
          {selected ? (
            <>
              <Marker coordinate={{ latitude: selected.latitude, longitude: selected.longitude }} draggable onDragEnd={onMarkerDragEnd} />
              <Circle
                center={{ latitude: selected.latitude, longitude: selected.longitude }}
                radius={60}
                strokeColor="rgba(231,202,102,0.8)"
                fillColor="rgba(231,202,102,0.18)"
              />
            </>
          ) : null}
        </MapView>
      </View>

      <View className="gap-3 p-4">
        <View>
          <Text className="text-[12px] font-bold text-[#E7CA66]">Titik terpilih</Text>
          <Text className="mt-1 text-white leading-5" numberOfLines={3}>
            {selected ? selected.fullAddress : "Belum ada titik yang dipilih"}
          </Text>
          {selected ? (
            <Text className="mt-1 text-[11px] text-white/50">
              {selected.latitude.toFixed(6)}, {selected.longitude.toFixed(6)}
            </Text>
          ) : null}
        </View>

        <View className="rounded-2xl border border-white/10 bg-black/20 p-3">
          <Text className="text-[12px] font-bold text-white">Catatan</Text>
          <Text className="mt-1 text-[11px] leading-4 text-white/55">
            Jika lokasi tidak punya nama venue, isi nama sendiri seperti “Rumah saya”.
          </Text>
        </View>
      </View>
    </View>
  );
}

export default function LocationPickerScreen() {
  const params = useLocalSearchParams<Params>();
  const rawParams = useLocalSearchParams<Record<string, string>>();
  const { width } = useWindowDimensions();
  const compact = width < 380;
  const mapRef = useRef<MapView | null>(null);
  const scrollRef = useRef<ScrollView | null>(null);

  const [hydrated, setHydrated] = useState(false);
  const [query, setQuery] = useState("");
  const [showMapPanel, setShowMapPanel] = useState(false);
  const [mapMinimized, setMapMinimized] = useState(false);
  const [manualMode, setManualMode] = useState(false);
  const [selected, setSelected] = useState<SelectedLocation | null>(null);
  const [history, setHistory] = useState<SelectedLocation[]>([]);
  const [manualName, setManualName] = useState("");
  const [manualDetail, setManualDetail] = useState("");
  const [saving, setSaving] = useState(false);
  const [resolvedLabel, setResolvedLabel] = useState<string | null>(null);
  const [resolvingLabel, setResolvingLabel] = useState(false);
  const [locatingUser, setLocatingUser] = useState(false);

  // Alamat tersimpan customer (tabel customer.locations) — dulu hook ini ada
  // tapi tidak dipakai layar mana pun, jadi alamat yang sudah disimpan user
  // tidak pernah bisa dipilih sebagai lokasi latihan.
  const { addresses: savedAddresses } = useCustomerLocations();

  const [results, setResults] = useState<Suggestion[]>([]);
  const [searching, setSearching] = useState(false);

  // Debounce: Nominatim membatasi 1 permintaan/detik, dan mengetik cepat tanpa
  // jeda akan diblokir sebelum hasil pertama sempat muncul.
  useEffect(() => {
    const q = query.trim();
    if (q.length < 3) {
      setResults([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    let alive = true;
    const id = setTimeout(async () => {
      const found = await searchPlaces(q);
      if (!alive) return;
      setResults(found);
      setSearching(false);
    }, 600);
    return () => {
      alive = false;
      clearTimeout(id);
    };
  }, [query]);

  useEffect(() => {
    const init = async () => {
      try {
        const [savedSelected, savedHistory] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEYS.selected),
          AsyncStorage.getItem(STORAGE_KEYS.history),
        ]);

        if (savedSelected) {
          const parsed = JSON.parse(savedSelected) as SelectedLocation;
          setSelected(parsed);
          setManualName(parsed.placeName);
          setManualDetail(parsed.addressDetail);
          setManualMode(parsed.isManual);
        }

        if (savedHistory) {
          const parsedHistory = JSON.parse(savedHistory) as SelectedLocation[];
          if (Array.isArray(parsedHistory)) setHistory(uniqueByKey(parsedHistory));
        }
      } catch (e) {
        console.log("hydrate error", e);
      } finally {
        setHydrated(true);
      }
    };

    init();
  }, []);

  const goToMyLocation = useCallback(async () => {
    setLocatingUser(true);
    const result = await getCurrentUserLocation();
    setLocatingUser(false);
    if (!result.ok) {
      showAppAlert({ type: "error", title: "Tidak bisa ambil lokasi", message: result.reason });
      return;
    }
    const coords = result;
    mapRef.current?.animateToRegion({
      latitude: coords.latitude,
      longitude: coords.longitude,
      latitudeDelta: 0.012,
      longitudeDelta: 0.012,
    }, 800);
    // Update selected location ke posisi user
    setShowMapPanel(true);
    setMapMinimized(false);
    setManualMode(true);
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 150);
    const label = await resolveAddressFromCoords(coords.latitude, coords.longitude);
    setResolvedLabel(label);
    setSelected({
      id: getRandomId(),
      placeName: "Lokasi Saya",
      addressDetail: label || `${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`,
      fullAddress: label || `${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`,
      latitude: coords.latitude,
      longitude: coords.longitude,
      isManual: true,
      updatedAt: Date.now(),
    });
    setManualName("Lokasi Saya");
    setManualDetail(label || "");
  }, []);

  const persistSelected = async (next: SelectedLocation) => {
    await AsyncStorage.setItem(STORAGE_KEYS.selected, JSON.stringify(next));
    const nextHistory = uniqueByKey([{ ...next, updatedAt: Date.now() }, ...history]);
    await AsyncStorage.setItem(STORAGE_KEYS.history, JSON.stringify(nextHistory));
    setHistory(nextHistory);
  };

  const routeToTrainer = async (next: SelectedLocation) => {
    await persistSelected(next);
    setSelected(next);

    if (params.returnTo) {
      const { returnTo, ...restParams } = rawParams;
      router.push({ pathname: returnTo as any, params: restParams });
      return;
    }

    router.push({
      pathname: "/customer/trainer",
      params: {
        categoryId: params.categoryId,
        category: params.category,
        workoutLocation: JSON.stringify(next),
      },
    });
  };

  const openNewLocation = () => {
    setShowMapPanel(true);
    setMapMinimized(false);
    setManualMode(true);
    setSelected({
      id: getRandomId(),
      placeName: "",
      addressDetail: "",
      fullAddress: "",
      latitude: INITIAL_REGION.latitude,
      longitude: INITIAL_REGION.longitude,
      isManual: true,
      updatedAt: Date.now(),
    });
    setManualName("");
    setManualDetail("");
  };

  const chooseSuggestion = async (item: Suggestion) => {
    const isVenue = item.type === "venue";

    const next: SelectedLocation = {
      id: item.id,
      placeName: item.title,
      addressDetail: isVenue ? "" : item.subtitle,
      fullAddress: isVenue ? item.title : buildFullAddress(item.title, item.subtitle),
      latitude: item.latitude,
      longitude: item.longitude,
      isManual: !isVenue,
      updatedAt: Date.now(),
    };

    setSelected(next);
    setManualMode(!isVenue);
    setManualName(isVenue ? item.title : "");
    setManualDetail(isVenue ? "" : item.subtitle);
    setShowMapPanel(true);
    setMapMinimized(false);

    if (isVenue) {
      await routeToTrainer(next);
    }
  };

  const pickSavedAddress = async (addr: { id: string; name: string; address: string; raw: any }) => {
    const lat = Number(addr.raw?.latitude);
    const lng = Number(addr.raw?.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) {
      showAppAlert({
        type: "warning",
        title: "Alamat belum punya titik peta",
        message: "Buka Alamat Tersimpan lalu tandai titiknya di peta dulu.",
      });
      return;
    }
    const next: SelectedLocation = {
      id: addr.id,
      placeName: addr.name,
      addressDetail: addr.address,
      fullAddress: buildFullAddress(addr.name, addr.address),
      latitude: lat,
      longitude: lng,
      isManual: false,
      updatedAt: Date.now(),
    };
    setSelected(next);
    await routeToTrainer(next);
  };

  const pickHistory = async (item: SelectedLocation) => {
    const next = { ...item, updatedAt: Date.now() };
    setSelected(next);
    setManualMode(next.isManual);
    setManualName(next.placeName);
    setManualDetail(next.addressDetail);
    setShowMapPanel(true);
    setMapMinimized(false);
    await routeToTrainer(next);
  };

  const resolveAndUpdateLabel = async (latitude: number, longitude: number) => {
    setResolvingLabel(true);
    const label = await resolveAddressFromCoords(latitude, longitude);
    setResolvingLabel(false);
    setResolvedLabel(label);
    return label;
  };

  const onMapPress = async (event: MapPressEvent) => {
    const { latitude, longitude } = event.nativeEvent.coordinate;
    const label = await resolveAndUpdateLabel(latitude, longitude);

    const next: SelectedLocation = {
      id: getRandomId(),
      placeName: manualMode ? manualName.trim() || "Lokasi manual" : selected?.placeName || "Titik terpilih",
      addressDetail: manualMode ? manualDetail.trim() || label || "Alamat detail belum diisi" : selected?.addressDetail || label || "",
      fullAddress: manualMode
        ? buildFullAddress(manualName.trim() || "Lokasi manual", manualDetail.trim() || label || "Alamat detail belum diisi")
        : selected?.placeName || label || "Titik terpilih",
      latitude,
      longitude,
      isManual: manualMode,
      updatedAt: Date.now(),
    };

    setSelected(next);
  };

  const onMarkerDragEnd = async (event: any) => {
    const { latitude, longitude } = event.nativeEvent.coordinate;
    if (!selected) return;
    const label = await resolveAndUpdateLabel(latitude, longitude);
    setSelected({ ...selected, latitude, longitude, addressDetail: label || selected.addressDetail, updatedAt: Date.now() });
  };

  const confirmLocation = async () => {
    if (!selected) return;

    const finalName = (manualMode ? manualName : selected.placeName).trim();
    const finalDetail = manualMode ? manualDetail.trim() : selected.addressDetail.trim();

    if (!finalName) return;
    if (manualMode && !finalDetail) return;

    const next: SelectedLocation = {
      ...selected,
      placeName: finalName,
      addressDetail: finalDetail,
      fullAddress: finalDetail ? buildFullAddress(finalName, finalDetail) : finalName,
      isManual: manualMode || selected.isManual,
      updatedAt: Date.now(),
    };

    try {
      setSaving(true);
      await routeToTrainer(next);
    } catch (e) {
      console.log("save selected location error", e);
    } finally {
      setSaving(false);
    }
  };

  const canConfirm = !!selected && (!manualMode || (manualName.trim().length > 0 && manualDetail.trim().length > 0));

  return (
    <SafeAreaView className="flex-1 bg-[#0D0D0D]">
      <HeaderActions showChatDot backTo="back" onPressChat={() => router.push("/customer/message/CustomerChatList")} />

      <View className="px-4 pt-24">
        <View className="flex-row items-center justify-between">
          <Text className={`${compact ? "text-[18px]" : "text-[20px]"} font-extrabold text-white`}>
            Pilih lokasi latihan
          </Text>
          <View className="rounded-full bg-[#E7CA66]/10 px-3 py-1">
            <Text className="text-[11px] font-bold text-[#E7CA66]">Tersimpan lokal</Text>
          </View>
        </View>
        <Text className="mt-1 text-[12px] leading-5 text-white/60">
          Venue yang terdeteksi langsung cukup pakai nama tempat. Lokasi pribadi tetap butuh nama dan alamat detail.
        </Text>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1">
        <ScrollView ref={scrollRef} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>
          <View className="px-4 pt-4">
            <View className="mb-4 rounded-2xl border border-white/10 bg-[#141414] p-4">
              <View className="mb-3 flex-row items-center justify-between gap-3">
                <View className="flex-1 pr-2">
                  <Text className="text-[16px] font-extrabold text-white">Alamat tersimpan</Text>
                  <Text className="mt-1 text-[11px] text-white/55">Alamat yang kamu simpan di profil.</Text>
                </View>
                <TouchableOpacity
                  onPress={() => router.push("/customer/address")}
                  activeOpacity={0.9}
                  className="rounded-2xl border border-white/10 bg-[#1E1E1E] px-3 py-2.5"
                >
                  <Text className="text-[12px] font-bold text-white">Kelola</Text>
                </TouchableOpacity>
              </View>

              {savedAddresses.length ? (
                savedAddresses.map((addr) => (
                  <TouchableOpacity
                    key={addr.id}
                    activeOpacity={0.9}
                    onPress={() => pickSavedAddress(addr as any)}
                    className="mb-2 flex-row items-start gap-3 rounded-2xl border border-white/10 bg-[#101010] px-4 py-3"
                  >
                    <Ionicons name="bookmark-outline" size={16} color="#E7CA66" style={{ marginTop: 2 }} />
                    <View className="flex-1">
                      <View className="flex-row items-center gap-2">
                        <Text numberOfLines={1} className="text-[13px] font-semibold text-white">{addr.name}</Text>
                        {addr.isDefault ? (
                          <View className="rounded-full bg-[#E7CA66]/15 px-2 py-0.5">
                            <Text className="text-[10px] font-bold text-[#E7CA66]">Utama</Text>
                          </View>
                        ) : null}
                      </View>
                      <Text numberOfLines={2} className="mt-1 text-[11px] leading-4 text-white/55">{addr.address}</Text>
                    </View>
                  </TouchableOpacity>
                ))
              ) : (
                <View className="items-center rounded-2xl border border-white/10 bg-[#101010] p-4">
                  <Ionicons name="bookmark-outline" size={20} color="#E7CA66" />
                  <Text className="mt-2 font-bold text-white">Belum ada alamat tersimpan</Text>
                  <Text className="mt-1 text-center text-[11px] leading-4 text-white/55">
                    Simpan alamat di profil supaya bisa dipilih cepat setiap kali booking.
                  </Text>
                </View>
              )}
            </View>

            <View className="rounded-2xl border border-white/10 bg-[#141414] p-4">
              <View className="mb-3 flex-row items-center justify-between gap-3">
                <View className="flex-1 pr-2">
                  <Text className="text-[16px] font-extrabold text-white">Terakhir dipakai</Text>
                  <Text className="mt-1 text-[11px] text-white/55">Tap salah satu lokasi untuk langsung lanjut ke trainer.</Text>
                </View>

                <View className="flex-row items-center gap-2">
                  <TouchableOpacity onPress={goToMyLocation} disabled={locatingUser} activeOpacity={0.9} className="flex-row items-center gap-1.5 rounded-2xl bg-[#E7CA66]/10 border border-[#E7CA66]/30 px-3 py-2.5">
                    {locatingUser
                      ? <ActivityIndicator size={14} color="#E7CA66" />
                      : <Ionicons name="navigate" size={14} color="#E7CA66" />
                    }
                    <Text className="text-[12px] font-bold text-[#E7CA66]">Lokasi Saya</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={openNewLocation} activeOpacity={0.9} className="flex-row items-center gap-2 rounded-2xl bg-[#E7CA66] px-3 py-2.5">
                    <Text className="text-[12px] font-extrabold text-black">Pilih di Peta</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {history.length ? (
                <View className="max-h-80">
                  <FlatList
                    data={history}
                    keyExtractor={(item) => item.id}
                    renderItem={({ item }) => <LocationCard item={item} onPress={() => pickHistory(item)} />}
                    scrollEnabled={history.length > 4}
                  />
                </View>
              ) : (
                <View className="items-center rounded-2xl border border-white/10 bg-[#101010] p-4">
                  <Ionicons name="location-outline" size={20} color="#E7CA66" />
                  <Text className="mt-2 font-bold text-white">Belum ada history lokasi</Text>
                  <Text className="mt-1 text-center text-[11px] leading-4 text-white/55">
                    Gunakan tombol lokasi baru untuk memilih titik latihan pertama.
                  </Text>
                </View>
              )}
            </View>

            <View className="mt-4 rounded-2xl border border-white/10 bg-[#141414] p-4">
              <Text className="mb-3 text-[16px] font-extrabold text-white">Pencarian lokasi</Text>
              <SearchBar query={query} onChangeQuery={setQuery} onSearch={openNewLocation} />

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingTop: 12 }}>
                {["gym", "hotel", "cafe", "mall", "rumah saya"].map((item) => (
                  <TouchableOpacity
                    key={item}
                    onPress={() => {
                      setQuery(item);
                      openNewLocation();
                    }}
                    className="rounded-full border border-white/10 bg-[#1E1E1E] px-4 py-2"
                  >
                    <Text className="text-[12px] text-white">{item}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <View className="mt-3 overflow-hidden rounded-2xl border border-white/10 bg-[#101010]">
                <View className="flex-row items-center justify-between border-b border-white/10 px-4 py-3">
                  <Text className="font-bold text-[#E7CA66]">Hasil pencarian</Text>
                  {searching ? <ActivityIndicator size={14} color="#E7CA66" /> : null}
                </View>

                {query.trim().length < 3 ? (
                  <View className="px-4 py-5">
                    <Text className="text-center text-[11px] leading-4 text-white/50">
                      Ketik minimal 3 huruf — nama gym, jalan, atau area.
                    </Text>
                  </View>
                ) : !searching && results.length === 0 ? (
                  <View className="px-4 py-5">
                    <Text className="text-center text-[11px] leading-4 text-white/50">
                      Tidak ada lokasi cocok. Coba kata lain atau pilih titik di peta.
                    </Text>
                  </View>
                ) : (
                  results.map((item) => (
                    <TouchableOpacity
                      key={item.id}
                      onPress={() => chooseSuggestion(item)}
                      className="flex-row items-start gap-3 border-t border-white/10 px-4 py-3"
                    >
                      <Ionicons name="location-outline" size={16} color="#E7CA66" style={{ marginTop: 2 }} />
                      <View className="flex-1">
                        <Text numberOfLines={1} className="text-[13px] font-semibold text-white">{item.title}</Text>
                        <Text numberOfLines={2} className="mt-1 text-[11px] leading-4 text-white/55">{item.subtitle}</Text>
                      </View>
                    </TouchableOpacity>
                  ))
                )}
              </View>
            </View>
          </View>

          {showMapPanel && (
            <View className="mt-4 px-4">
              <MapPanel
                selected={selected}
                minimized={mapMinimized}
                onToggleMinimize={() => setMapMinimized((v) => !v)}
                onClose={() => setShowMapPanel(false)}
                onMapPress={onMapPress}
                onMarkerDragEnd={onMarkerDragEnd}
                mapRef={mapRef}
                onMyLocation={goToMyLocation}
                locatingUser={locatingUser}
              />

              <View className="mt-4 gap-3 rounded-[24px] border border-white/10 bg-[#141414] p-4">
                <View>
                  <Text className="text-[12px] font-bold text-[#E7CA66]">Titik terpilih</Text>
                  <Text className="mt-1 text-white" numberOfLines={3}>
                    {selected ? selected.fullAddress : "Belum ada titik yang dipilih"}
                  </Text>
                  {resolvingLabel ? (
                    <Text className="mt-1 text-[11px] text-[#E7CA66]/70">Mendeteksi alamat...</Text>
                  ) : resolvedLabel ? (
                    <Text className="mt-1 text-[11px] text-white/60" numberOfLines={2}>
                      {resolvedLabel}
                    </Text>
                  ) : null}
                  {selected ? (
                    <Text className="mt-1 text-[11px] text-white/50">
                      {selected.latitude.toFixed(6)}, {selected.longitude.toFixed(6)}
                    </Text>
                  ) : null}
                </View>

                <View className="rounded-2xl border border-white/10 bg-black/20 p-3">
                  <Text className="text-[12px] font-bold text-white">Aturan lokasi</Text>
                  <Text className="mt-1 text-[11px] leading-4 text-white/55">
                    Venue terdeteksi tidak perlu isi alamat detail. Lokasi pribadi tetap perlu nama dan detail alamat.
                  </Text>
                </View>

                {manualMode ? (
                  <View className="gap-3">
                    <View className="rounded-2xl border border-white/10 bg-[#181818] px-3 py-3">
                      <Text className="mb-1 text-[12px] text-[#C79B44]">Nama lokasi</Text>
                      <TextInput
                        value={manualName}
                        onChangeText={setManualName}
                        placeholder="Contoh: Rumah saya"
                        placeholderTextColor="#8B8B8B"
                        className="text-[14px] text-white"
                      />
                    </View>

                    <View className="rounded-2xl border border-white/10 bg-[#181818] px-3 py-3">
                      <Text className="mb-1 text-[12px] text-[#C79B44]">Alamat detail</Text>
                      <TextInput
                        value={manualDetail}
                        onChangeText={setManualDetail}
                        placeholder="Contoh: Jl. Melati No. 12, RT 03/RW 06"
                        placeholderTextColor="#8B8B8B"
                        className="min-h-[60px] text-[14px] text-white"
                        multiline
                      />
                    </View>
                  </View>
                ) : (
                  <View className="rounded-2xl border border-white/10 bg-[#181818] px-3 py-3">
                    <Text className="mb-1 text-[12px] text-[#C79B44]">Nama lokasi venue</Text>
                    <Text className="text-[14px] font-semibold text-white">
                      {selected?.placeName || "Venue belum dipilih"}
                    </Text>
                  </View>
                )}

                <TouchableOpacity
                  onPress={confirmLocation}
                  disabled={!canConfirm || saving}
                  className={`items-center rounded-2xl py-4 ${canConfirm && !saving ? "bg-[#E7CA66]" : "bg-[#E7CA66]/60"}`}
                  activeOpacity={0.9}
                >
                  {saving ? (
                    <ActivityIndicator color="#000" />
                  ) : (
                    <Text className="font-extrabold text-black">
                      {manualMode ? "Konfirmasi lokasi" : "Lanjut ke trainer"}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      {!hydrated ? (
        <Modal transparent animationType="fade" visible>
          <View className="flex-1 items-center justify-center bg-black/60">
            <View className="rounded-2xl border border-white/10 bg-[#141414] px-5 py-4">
              <ActivityIndicator color="#E7CA66" />
              <Text className="mt-3 text-white">Menyiapkan data lokal...</Text>
            </View>
          </View>
        </Modal>
      ) : null}
    </SafeAreaView>
  );
}
