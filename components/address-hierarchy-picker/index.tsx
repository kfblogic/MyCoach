// components/AddressHierarchyPicker.tsx
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Modal,
  FlatList,
  ActivityIndicator,
  Pressable,
  useWindowDimensions,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "@lib/supabase";
import { logErrorToServer } from "@lib/errorLogger";
import { useTheme } from "@hooks/useTheme";

type RegionItem = {
  id: string;
  name: string;
};

export type AddressParts = {
  country: string;
  provinceId: string;
  provinceName: string;
  cityId: string;
  cityName: string;
  districtId: string;
  districtName: string;
  villageId: string;
  villageName: string;
  postalCode: string;
  addressDetail: string;
  formattedAddress: string;
};

type PostalRow = {
  postal_code: string;
  province_id: string | null;
  city_id: string | null;
  district_id: string | null;
  village_id: string | null;
};

type GoogleAddressComponent = {
  long_name: string;
  short_name: string;
  types: string[];
};

type GoogleGeocodeResult = {
  address_components?: GoogleAddressComponent[];
};

type GoogleGeocodeResponse = {
  status: string;
  results?: GoogleGeocodeResult[];
};

type Props = {
  value: AddressParts;
  onChange: (next: AddressParts) => void;
  apiBaseUrl?: string;
};

const DEFAULT_VALUE: AddressParts = {
  country: "Indonesia",
  provinceId: "",
  provinceName: "",
  cityId: "",
  cityName: "",
  districtId: "",
  districtName: "",
  villageId: "",
  villageName: "",
  postalCode: "",
  addressDetail: "",
  formattedAddress: "",
};

const GOOGLE_KEY = (process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY as string) || "";

function normalizeText(s: string) {
  return s.toLowerCase().trim();
}

function compactLabel(value?: string | null) {
  return value?.trim() || "";
}

function composeAddress(parts: AddressParts) {
  return [
    parts.addressDetail,
    parts.villageName,
    parts.districtName,
    parts.cityName,
    parts.provinceName,
    parts.country ?? "Indonesia",
    parts.postalCode ? `Kode Pos ${parts.postalCode}` : "",
  ]
    .filter(Boolean)
    .join(", ");
}

function serializeAddress(parts: AddressParts) {
  return JSON.stringify(parts);
}

function pickGoogleComponent(comps: GoogleAddressComponent[], type: string) {
  return comps.find((item) => item.types.includes(type))?.long_name;
}

async function resolvePostalCodeWithGoogle(parts: AddressParts) {
  if (!GOOGLE_KEY) return null;

  const query = [
    parts.villageName,
    parts.districtName,
    parts.cityName,
    parts.provinceName,
    "Indonesia",
  ]
    .filter(Boolean)
    .join(", ");

  if (!query.trim()) return null;

  const url =
    "https://maps.googleapis.com/maps/api/geocode/json" +
    `?address=${encodeURIComponent(query)}` +
    `&key=${encodeURIComponent(GOOGLE_KEY)}` +
    `&language=id&region=id`;

  const res = await fetch(url);
  const json = (await res.json()) as GoogleGeocodeResponse;
  if (json.status !== "OK" || !json.results?.length) return null;

  for (const result of json.results) {
    const postalCode = pickGoogleComponent(result.address_components ?? [], "postal_code");
    if (/^\d{5}$/.test(postalCode ?? "")) {
      return postalCode ?? null;
    }
  }

  return null;
}

function FieldCard({
  label,
  value,
  onPress,
  disabled = false,
  rightIcon = "chevron-down",
  subtitle,
}: {
  label: string;
  value: string;
  onPress: () => void;
  disabled?: boolean;
  rightIcon?: keyof typeof Ionicons.glyphMap;
  subtitle?: string;
}) {
  const { theme } = useTheme();
  return (
    <TouchableOpacity
      activeOpacity={0.88}
      onPress={onPress}
      disabled={disabled}
      style={{
        backgroundColor: theme === "light" ? "#F9FAFB" : "#111111",
        borderColor: theme === "light" ? "#D1D5DB" : "rgba(255,255,255,0.08)",
        borderWidth: 1,
        borderRadius: 18,
        paddingHorizontal: 14,
        paddingVertical: 12,
        opacity: disabled ? 0.55 : 1,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: "#C79B44", fontSize: 12, marginBottom: 4 }}>{label}</Text>
          <Text style={{ color: theme === "light" ? "#1F2937" : "#fff", fontSize: 14, fontWeight: "600" }} numberOfLines={1}>
            {value || "-"}
          </Text>
          {!!subtitle && (
            <Text style={{ color: theme === "light" ? "#6B7280" : "#8B8B8B", fontSize: 11, marginTop: 4 }} numberOfLines={1}>
              {subtitle}
            </Text>
          )}
        </View>
        <Ionicons name={rightIcon} size={16} color="#E7CA66" />
      </View>
    </TouchableOpacity>
  );
}

function SearchableModal(props: {
  visible: boolean;
  title: string;
  searchPlaceholder: string;
  loading: boolean;
  items: RegionItem[];
  onClose: () => void;
  onPick: (item: RegionItem) => void;
}) {
  const { visible, title, searchPlaceholder, loading, items, onClose, onPick } = props;
  const { height } = useWindowDimensions();
  const [search, setSearch] = useState("");
  const { theme } = useTheme();

  useEffect(() => {
    if (!visible) setSearch("");
  }, [visible]);

  const filtered = useMemo(() => {
    const q = normalizeText(search);
    if (!q) return items;
    return items.filter((item) => normalizeText(item.name).includes(q));
  }, [items, search]);

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.55)" }} onPress={onClose} />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
        }}
      >
        <View
          style={{
            backgroundColor: theme === "light" ? "#FFFFFF" : "#0F0F10",
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            borderWidth: 1,
            borderColor: theme === "light" ? "#E5E7EB" : "rgba(255,255,255,0.08)",
            height: height * 0.84,
            overflow: "hidden",
          }}
        >
          <SafeAreaView edges={["bottom"]} style={{ flex: 1 }}>
            <View
              style={{
                paddingHorizontal: 16,
                paddingTop: 12,
                paddingBottom: 12,
                borderBottomWidth: 1,
                borderBottomColor: theme === "light" ? "#E5E7EB" : "rgba(255,255,255,0.08)",
              }}
            >
              <View style={{ alignItems: "center", marginBottom: 12 }}>
                <View
                  style={{
                    width: 44,
                    height: 4,
                    borderRadius: 999,
                    backgroundColor: theme === "light" ? "rgba(0,0,0,0.18)" : "rgba(255,255,255,0.18)",
                  }}
                />
              </View>

              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text style={{ color: theme === "light" ? "#111827" : "#fff", fontSize: 16, fontWeight: "700" }}>{title}</Text>
                  <Text style={{ color: theme === "light" ? "#4B5563" : "#A3A3A3", fontSize: 11, marginTop: 2 }}>
                    Cari atau pilih dari daftar
                  </Text>
                </View>

                <TouchableOpacity
                  onPress={onClose}
                  activeOpacity={0.8}
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 14,
                    backgroundColor: theme === "light" ? "#F3F4F6" : "rgba(255,255,255,0.06)",
                    alignItems: "center",
                    justifyContent: "center",
                    borderWidth: 1,
                    borderColor: theme === "light" ? "#E5E7EB" : "rgba(255,255,255,0.08)",
                  }}
                >
                  <Ionicons name="close" size={18} color={theme === "light" ? "#374151" : "#E5E7EB"} />
                </TouchableOpacity>
              </View>

              <View
                style={{
                  marginTop: 12,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 10,
                  backgroundColor: theme === "light" ? "#F9FAFB" : "#1C1B1B",
                  borderWidth: 1,
                  borderColor: "#C79B44",
                  borderRadius: 16,
                  paddingHorizontal: 12,
                  paddingVertical: 11,
                }}
              >
                <Ionicons name="search" size={18} color="#E7CA66" />
                <TextInput
                  value={search}
                  onChangeText={setSearch}
                  placeholder={searchPlaceholder}
                  placeholderTextColor={theme === "light" ? "#9CA3AF" : "#9C8B5A"}
                  style={{ color: theme === "light" ? "#0A0A0A" : "#fff", flex: 1, fontSize: 14 }}
                  returnKeyType="search"
                  autoCorrect={false}
                  autoCapitalize="none"
                />
              </View>
            </View>

            {loading ? (
              <View style={{ padding: 24, alignItems: "center" }}>
                <ActivityIndicator color="#E7CA66" />
                <Text style={{ color: theme === "light" ? "#4B5563" : "#CFCFCF", marginTop: 10 }}>Memuat data...</Text>
              </View>
            ) : (
              <FlatList
                data={filtered}
                keyExtractor={(item) => item.id}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                contentContainerStyle={{ paddingBottom: 24 }}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    onPress={() => onPick(item)}
                    activeOpacity={0.85}
                    style={{
                      paddingHorizontal: 16,
                      paddingVertical: 14,
                      borderBottomWidth: 1,
                      borderBottomColor: theme === "light" ? "#F3F4F6" : "rgba(255,255,255,0.06)",
                    }}
                  >
                    <Text style={{ color: theme === "light" ? "#1F2937" : "#fff", fontWeight: "600", fontSize: 14 }} numberOfLines={2}>
                      {item.name}
                    </Text>
                  </TouchableOpacity>
                )}
                ListEmptyComponent={
                  <Text style={{ color: theme === "light" ? "#6B7280" : "#888", padding: 16 }}>Tidak ada hasil.</Text>
                }
              />
            )}
          </SafeAreaView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function PostalState({
  loading,
  postalCode,
  note,
  onManualPress,
  manualEnabled,
}: {
  loading: boolean;
  postalCode: string;
  note?: string;
  onManualPress: () => void;
  manualEnabled: boolean;
}) {
  const { theme } = useTheme();
  return (
    <View
      style={{
        backgroundColor: theme === "light" ? "#F9FAFB" : "#111111",
        borderColor: theme === "light" ? "#D1D5DB" : "rgba(255,255,255,0.08)",
        borderWidth: 1,
        borderRadius: 18,
        paddingHorizontal: 14,
        paddingVertical: 12,
      }}
    >
      <Text style={{ color: "#C79B44", fontSize: 12, marginBottom: 4 }}>Kode Pos</Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        {loading ? <ActivityIndicator color="#E7CA66" /> : null}
        <Text style={{ color: theme === "light" ? "#1F2937" : "#fff", fontSize: 14, fontWeight: "700" }}>
          {postalCode || "-"}
        </Text>
      </View>

      {!!note && (
        <Text style={{ color: theme === "light" ? "#4B5563" : "#8B8B8B", fontSize: 11, marginTop: 6 }} numberOfLines={2}>
          {note}
        </Text>
      )}

      {!postalCode && manualEnabled && (
        <TouchableOpacity
          onPress={onManualPress}
          activeOpacity={0.85}
          style={{
            marginTop: 10,
            alignSelf: "flex-start",
            backgroundColor: "rgba(231,202,102,0.12)",
            borderWidth: 1,
            borderColor: "rgba(231,202,102,0.35)",
            borderRadius: 999,
            paddingHorizontal: 12,
            paddingVertical: 8,
          }}
        >
          <Text style={{ color: "#E7CA66", fontSize: 12, fontWeight: "700" }}>
            Input kode pos manual
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

function TextField({
  label,
  value,
  onChangeText,
  placeholder,
  multiline = false,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder: string;
  multiline?: boolean;
}) {
  const { theme } = useTheme();
  return (
    <View
      style={{
        backgroundColor: theme === "light" ? "#F9FAFB" : "#111111",
        borderColor: theme === "light" ? "#D1D5DB" : "rgba(255,255,255,0.08)",
        borderWidth: 1,
        borderRadius: 18,
        paddingHorizontal: 14,
        paddingVertical: 12,
      }}
    >
      <Text style={{ color: "#C79B44", fontSize: 12, marginBottom: 6 }}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme === "light" ? "#9CA3AF" : "#8B8B8B"}
        style={{
          color: theme === "light" ? "#1F2937" : "#fff",
          fontSize: 14,
          minHeight: multiline ? 90 : undefined,
          textAlignVertical: multiline ? "top" : "center",
        }}
        multiline={multiline}
      />
    </View>
  );
}

async function fetchJson(url: string) {
  const res = await fetch(url);
  return res.json();
}

export default function AddressHierarchyPicker({ value, onChange, apiBaseUrl }: Props) {
  const { theme } = useTheme();
  const base = apiBaseUrl ?? "https://api-regional-indonesia.vercel.app";
  const [draft, setDraft] = useState<AddressParts>(value ?? DEFAULT_VALUE);
  const draftRef = useRef<AddressParts>(value ?? DEFAULT_VALUE);
  const lastEmittedRef = useRef(serializeAddress(value ?? DEFAULT_VALUE));

  const [provinceOptions, setProvinceOptions] = useState<RegionItem[]>([]);
  const [cityOptions, setCityOptions] = useState<RegionItem[]>([]);
  const [districtOptions, setDistrictOptions] = useState<RegionItem[]>([]);
  const [villageOptions, setVillageOptions] = useState<RegionItem[]>([]);

  const [loadingProvinces, setLoadingProvinces] = useState(false);
  const [loadingCities, setLoadingCities] = useState(false);
  const [loadingDistricts, setLoadingDistricts] = useState(false);
  const [loadingVillages, setLoadingVillages] = useState(false);
  const [loadingPostal, setLoadingPostal] = useState(false);

  const [provinceOpen, setProvinceOpen] = useState(false);
  const [cityOpen, setCityOpen] = useState(false);
  const [districtOpen, setDistrictOpen] = useState(false);
  const [villageOpen, setVillageOpen] = useState(false);

  const [postalNote, setPostalNote] = useState("");
  const [manualPostalMode, setManualPostalMode] = useState(false);

  const provinceCache = useRef<Record<string, RegionItem[]>>({});
  const cityCache = useRef<Record<string, RegionItem[]>>({});
  const districtCache = useRef<Record<string, RegionItem[]>>({});
  const villageCache = useRef<Record<string, RegionItem[]>>({});

  useEffect(() => {
    const incoming = value ?? DEFAULT_VALUE;
    const incomingKey = serializeAddress(incoming);
    if (incomingKey === serializeAddress(draftRef.current)) return;

    lastEmittedRef.current = incomingKey;
    draftRef.current = incoming;
    setDraft(incoming);
  }, [value]);

  useEffect(() => {
    draftRef.current = draft;

    const draftKey = serializeAddress(draft);
    if (draftKey === lastEmittedRef.current) return;

    lastEmittedRef.current = draftKey;
    onChange(draft);
  }, [draft, onChange]);

  const updateDraft = (patch: Partial<AddressParts>) => {
    setDraft((prev) => {
      const next: AddressParts = {
        ...prev,
        ...patch,
      };
      next.formattedAddress = composeAddress(next);
      draftRef.current = next;
      return next;
    });
  };

  const resetBelowProvince = (keep: Partial<AddressParts>) => {
    updateDraft({
      ...keep,
      cityId: "",
      cityName: "",
      districtId: "",
      districtName: "",
      villageId: "",
      villageName: "",
      postalCode: "",
    });
    setPostalNote("");
    setManualPostalMode(false);
  };

  const resetBelowCity = (keep: Partial<AddressParts>) => {
    updateDraft({
      ...keep,
      districtId: "",
      districtName: "",
      villageId: "",
      villageName: "",
      postalCode: "",
    });
    setPostalNote("");
    setManualPostalMode(false);
  };

  const resetBelowDistrict = (keep: Partial<AddressParts>) => {
    updateDraft({
      ...keep,
      villageId: "",
      villageName: "",
      postalCode: "",
    });
    setPostalNote("");
    setManualPostalMode(false);
  };

  const loadProvinces = async () => {
    try {
      setLoadingProvinces(true);
      if (provinceCache.current.all) {
        setProvinceOptions(provinceCache.current.all);
        return;
      }
      const json = await fetchJson(`${base}/api/provinces?sort=name`);
      let items: RegionItem[] = Array.isArray(json?.data)
        ? json.data.map((x: any) => ({ id: String(x.id), name: String(x.name) }))
        : [];
      items.sort((a, b) => a.name.localeCompare(b.name));
      provinceCache.current.all = items;
      setProvinceOptions(items);
    } catch (e) {
      await logErrorToServer({ error: e, tag: "address-picker:loadProvinces" });
      setProvinceOptions([]);
    } finally {
      setLoadingProvinces(false);
    }
  };

  const loadCities = async (provinceId: string) => {
    try {
      setLoadingCities(true);
      if (cityCache.current[provinceId]) {
        setCityOptions(cityCache.current[provinceId]);
        return;
      }
      const json = await fetchJson(`${base}/api/cities/${provinceId}?sort=name`);
      let items: RegionItem[] = Array.isArray(json?.data)
        ? json.data.map((x: any) => ({ id: String(x.id), name: String(x.name) }))
        : [];
      items.sort((a, b) => a.name.localeCompare(b.name));
      cityCache.current[provinceId] = items;
      setCityOptions(items);
    } catch (e) {
      await logErrorToServer({ error: e, tag: "address-picker:loadCities" });
      setCityOptions([]);
    } finally {
      setLoadingCities(false);
    }
  };

  const loadDistricts = async (cityId: string) => {
    try {
      setLoadingDistricts(true);
      if (districtCache.current[cityId]) {
        setDistrictOptions(districtCache.current[cityId]);
        return;
      }
      const json = await fetchJson(`${base}/api/districts/${cityId}?sort=name`);
      let items: RegionItem[] = Array.isArray(json?.data)
        ? json.data.map((x: any) => ({ id: String(x.id), name: String(x.name) }))
        : [];
      items.sort((a, b) => a.name.localeCompare(b.name));
      districtCache.current[cityId] = items;
      setDistrictOptions(items);
    } catch (e) {
      await logErrorToServer({ error: e, tag: "address-picker:loadDistricts" });
      setDistrictOptions([]);
    } finally {
      setLoadingDistricts(false);
    }
  };

  const loadVillages = async (districtId: string) => {
    try {
      setLoadingVillages(true);
      if (villageCache.current[districtId]) {
        setVillageOptions(villageCache.current[districtId]);
        return;
      }
      const json = await fetchJson(`${base}/api/villages/${districtId}?sort=name`);
      let items: RegionItem[] = Array.isArray(json?.data)
        ? json.data.map((x: any) => ({ id: String(x.id), name: String(x.name) }))
        : [];
      items.sort((a, b) => a.name.localeCompare(b.name));
      villageCache.current[districtId] = items;
      setVillageOptions(items);
    } catch (e) {
      await logErrorToServer({ error: e, tag: "address-picker:loadVillages" });
      setVillageOptions([]);
    } finally {
      setLoadingVillages(false);
    }
  };

  const resolvePostalCode = async (villageName: string, districtName: string) => {
    try {
      setLoadingPostal(true);
      setPostalNote("Mendeteksi kode pos otomatis...");

      // Mengambil parameter query langsung dari nama desa
      const res = await fetch(`https://kodepos.vercel.app/search?q=${encodeURIComponent(villageName.trim())}`);
      const json = await res.json();
<<<<<<< HEAD
      console.log(json);
=======
>>>>>>> fb92c287dde103f434ba6f25723544c23882ef0f

      if (json.statusCode === 200 && Array.isArray(json.data) && json.data.length > 0) {
        const targetDistrict = districtName.toLowerCase().replace(/kecamatan\s+/i, '').trim();
        let bestMatch = json.data[0];
        
        // Memastikan hasilnya benar-benar berada di kecamatan (district) yang sama
        for (const item of json.data) {
          if (item.district && item.district.toLowerCase().includes(targetDistrict)) {
            bestMatch = item;
            break;
          }
        }

        // Mengambil `code` yang berisi kode pos[cite: 1]
        updateDraft({ postalCode: String(bestMatch.code) });
        setPostalNote("Kode pos terdeteksi otomatis.");
        setManualPostalMode(false);
      } else {
        updateDraft({ postalCode: "" });
        setPostalNote("Kode pos belum ditemukan. Silakan isi manual.");
        setManualPostalMode(true);
      }

    } catch (e) {
      await logErrorToServer({ error: e, tag: "address-picker:resolvePostalCode" });
      updateDraft({ postalCode: "" });
      setPostalNote("Gagal mendeteksi kode pos. Silakan isi manual.");
      setManualPostalMode(true);
    } finally {
      setLoadingPostal(false);
    }
  };

  useEffect(() => {
    loadProvinces();
  }, []);

  const pickProvince = async (item: RegionItem) => {
    resetBelowProvince({
      provinceId: item.id,
      provinceName: item.name,
    });

    setProvinceOpen(false);
    setCityOptions([]);
    setDistrictOptions([]);
    setVillageOptions([]);
    await loadCities(item.id);
    setCityOpen(true);
  };

  const pickCity = async (item: RegionItem) => {
    resetBelowCity({
      cityId: item.id,
      cityName: item.name,
    });

    setCityOpen(false);
    setDistrictOptions([]);
    setVillageOptions([]);
    await loadDistricts(item.id);
    setDistrictOpen(true);
  };

  const pickDistrict = async (item: RegionItem) => {
    resetBelowDistrict({
      districtId: item.id,
      districtName: item.name,
    });

    setDistrictOpen(false);
    setVillageOptions([]);
    await loadVillages(item.id);
    setVillageOpen(true);
  };

  const pickVillage = async (item: RegionItem) => {
    updateDraft({
      villageId: item.id,
      villageName: item.name,
      postalCode: "",
    });

    setVillageOpen(false);

    await resolvePostalCode(item.name, draft.districtName);
  };

  const addressSummary = [
    compactLabel(draft.provinceName),
    compactLabel(draft.cityName),
    compactLabel(draft.districtName),
    compactLabel(draft.villageName),
  ]
    .filter(Boolean)
    .join(" • ");

  return (
    <View style={{ gap: 12 }}>
      <FieldCard label="Negara" value="Indonesia" onPress={() => {}} disabled rightIcon="lock-closed" />

      <FieldCard
        label="Provinsi"
        value={draft.provinceName || "Pilih provinsi"}
        onPress={() => setProvinceOpen(true)}
        subtitle={draft.provinceName ? "Tersimpan" : undefined}
      />

      <FieldCard
        label="Kota / Kabupaten"
        value={draft.cityName || "Pilih kota / kabupaten"}
        onPress={() => draft.provinceId && setCityOpen(true)}
        disabled={!draft.provinceId}
        subtitle={draft.cityName ? "Tersimpan" : undefined}
      />

      <FieldCard
        label="Kecamatan"
        value={draft.districtName || "Pilih kecamatan"}
        onPress={() => draft.cityId && setDistrictOpen(true)}
        disabled={!draft.cityId}
        subtitle={draft.districtName ? "Tersimpan" : undefined}
      />

      <FieldCard
        label="Desa / Kelurahan"
        value={draft.villageName || "Pilih desa / kelurahan"}
        onPress={() => draft.districtId && setVillageOpen(true)}
        disabled={!draft.districtId}
        subtitle={draft.villageName ? "Tersimpan" : undefined}
      />

      <PostalState
        loading={loadingPostal}
        postalCode={draft.postalCode}
        note={postalNote}
        manualEnabled={manualPostalMode}
        onManualPress={() => setManualPostalMode(true)}
      />

      {manualPostalMode && (
        <TextField
          label="Kode Pos Manual"
          value={draft.postalCode}
          onChangeText={(v) => updateDraft({ postalCode: v.replace(/[^0-9]/g, "").slice(0, 5) })}
          placeholder="Masukkan kode pos jika belum terdeteksi"
        />
      )}

      <View
        style={{
          backgroundColor: theme === "light" ? "#F9FAFB" : "#111111",
          borderColor: theme === "light" ? "#D1D5DB" : "rgba(255,255,255,0.08)",
          borderWidth: 1,
          borderRadius: 18,
          paddingHorizontal: 14,
          paddingVertical: 12,
        }}
      >
        <Text style={{ color: "#C79B44", fontSize: 12, marginBottom: 4 }}>Ringkasan Alamat</Text>
        <Text style={{ color: theme === "light" ? "#1F2937" : "#fff", fontSize: 14, fontWeight: "600" }} numberOfLines={2}>
          {addressSummary || "-"}
        </Text>
      </View>

      <TextField
        label="Alamat Lengkap"
        value={draft.addressDetail}
        onChangeText={(v) => updateDraft({ addressDetail: v })}
        placeholder="Contoh: Jl. Mawar No. 12, Blok A, RT 02/RW 05, dekat masjid"
        multiline
      />

      <View
        style={{
          backgroundColor: theme === "light" ? "#F9FAFB" : "#111111",
          borderColor: theme === "light" ? "#D1D5DB" : "rgba(255,255,255,0.08)",
          borderWidth: 1,
          borderRadius: 18,
          paddingHorizontal: 14,
          paddingVertical: 12,
        }}
      >
        <Text style={{ color: "#C79B44", fontSize: 12, marginBottom: 4 }}>Alamat Tersusun</Text>
        <Text style={{ color: theme === "light" ? "#1F2937" : "#fff", fontSize: 14, fontWeight: "600" }} numberOfLines={3}>
          {[
            draft.addressDetail,
            draft.villageName,
            draft.districtName,
            draft.cityName,
            draft.provinceName,
            draft.country ?? "Indonesia",
            draft.postalCode ? `Kode Pos ${draft.postalCode}` : "",
          ]
            .filter(Boolean)
            .join(", ") || "-"}
        </Text>
      </View>

      <SearchableModal
        visible={provinceOpen}
        title="Pilih Provinsi"
        searchPlaceholder="Cari provinsi..."
        loading={loadingProvinces}
        items={provinceOptions}
        onClose={() => setProvinceOpen(false)}
        onPick={pickProvince}
      />

      <SearchableModal
        visible={cityOpen}
        title="Pilih Kota / Kabupaten"
        searchPlaceholder="Cari kota / kabupaten..."
        loading={loadingCities}
        items={cityOptions}
        onClose={() => setCityOpen(false)}
        onPick={pickCity}
      />

      <SearchableModal
        visible={districtOpen}
        title="Pilih Kecamatan"
        searchPlaceholder="Cari kecamatan..."
        loading={loadingDistricts}
        items={districtOptions}
        onClose={() => setDistrictOpen(false)}
        onPick={pickDistrict}
      />

      <SearchableModal
        visible={villageOpen}
        title="Pilih Desa / Kelurahan"
        searchPlaceholder="Cari desa / kelurahan..."
        loading={loadingVillages}
        items={villageOptions}
        onClose={() => setVillageOpen(false)}
        onPick={pickVillage}
      />
    </View>
  );
}
