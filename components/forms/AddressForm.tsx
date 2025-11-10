import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Modal,
  ActivityIndicator,
  Alert,
  Keyboard,
} from "react-native";
import MapView, { PROVIDER_GOOGLE, Region } from "react-native-maps";
import { LinearGradient } from "expo-linear-gradient";
import {
  CheckIcon,
  MapPinIcon,
  XMarkIcon,
  ArrowPathIcon,
} from "react-native-heroicons/outline";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import * as Location from "expo-location";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "@lib/supabase";

type Role = "trainer" | "customer";
type Mode = "create" | "edit";

export type LocationItem = {
  id: string;
  label: string;
  phone: string;
  province_code: string;
  province_name: string;
  regency_code: string;
  regency_name: string;
  district_code: string;
  district_name: string;
  village_code: string;
  village_name: string;
  address: string;
  latitude: number;
  longitude: number;
  is_default?: boolean;
  updated_at?: string;
};

type Props = {
  role?: Role;
  mode?: Mode;
  initial?: Partial<LocationItem>;
  onSubmit?: (payload: LocationItem) => void;
  onCancel?: () => void;
};

type Province = { code: string; name: string };
type Regency = { code: string; name: string };
type District = { code: string; name: string };
type Village = { code: string; name: string };

const WILAYAH_BASE = "https://wilayah.id/api";
const CACHE_TTL = 1000 * 60 * 60 * 24 * 14; // 14 hari

type CachePayload<T> = { ts: number; data: T };

const memCache = {
  provinces: null as Province[] | null,
  regencies: {} as Record<string, Regency[]>,
  districts: {} as Record<string, District[]>,
  villages: {} as Record<string, Village[]>,
};

/* ========== Cache helpers ========== */
async function loadFromStorage<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachePayload<T>;
    if (!parsed.ts || !parsed.data) return null;
    if (Date.now() - parsed.ts > CACHE_TTL) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

async function saveToStorage<T>(key: string, data: T): Promise<void> {
  try {
    const payload: CachePayload<T> = { ts: Date.now(), data };
    await AsyncStorage.setItem(key, JSON.stringify(payload));
  } catch {
    // ignore
  }
}

/* ========== Wilayah fetch (cached) ========== */

async function getProvinces(): Promise<Province[]> {
  if (memCache.provinces) return memCache.provinces;
  const key = "wilayah_provinces_v1";
  const cached = await loadFromStorage<Province[]>(key);
  if (cached) {
    memCache.provinces = cached;
    return cached;
  }
  const res = await fetch(`${WILAYAH_BASE}/provinces.json`);
  const json = await res.json();
  const data = (json?.data ?? []) as Province[];
  memCache.provinces = data;
  saveToStorage(key, data);
  return data;
}

async function getRegencies(provinceCode: string): Promise<Regency[]> {
  if (memCache.regencies[provinceCode]) return memCache.regencies[provinceCode];
  const key = `wilayah_regencies_${provinceCode}_v1`;
  const cached = await loadFromStorage<Regency[]>(key);
  if (cached) {
    memCache.regencies[provinceCode] = cached;
    return cached;
  }
  const res = await fetch(`${WILAYAH_BASE}/regencies/${provinceCode}.json`);
  const json = await res.json();
  const data = (json?.data ?? []) as Regency[];
  memCache.regencies[provinceCode] = data;
  saveToStorage(key, data);
  return data;
}

async function getDistricts(regencyCode: string): Promise<District[]> {
  if (memCache.districts[regencyCode]) return memCache.districts[regencyCode];
  const key = `wilayah_districts_${regencyCode}_v1`;
  const cached = await loadFromStorage<District[]>(key);
  if (cached) {
    memCache.districts[regencyCode] = cached;
    return cached;
  }
  const res = await fetch(`${WILAYAH_BASE}/districts/${regencyCode}.json`);
  const json = await res.json();
  const data = (json?.data ?? []) as District[];
  memCache.districts[regencyCode] = data;
  saveToStorage(key, data);
  return data;
}

async function getVillages(districtCode: string): Promise<Village[]> {
  if (memCache.villages[districtCode]) return memCache.villages[districtCode];
  const key = `wilayah_villages_${districtCode}_v1`;
  const cached = await loadFromStorage<Village[]>(key);
  if (cached) {
    memCache.villages[districtCode] = cached;
    return cached;
  }
  const res = await fetch(`${WILAYAH_BASE}/villages/${districtCode}.json`);
  const json = await res.json();
  const data = (json?.data ?? []) as Village[];
  memCache.villages[districtCode] = data;
  saveToStorage(key, data);
  return data;
}

/* ========== Utils ========== */

const genId = () =>
  `${Date.now()}-${Math.floor(Math.random() * 999999)
    .toString()
    .padStart(6, "0")}`;

const norm = (s?: string | null) =>
  (s || "")
    .toLowerCase()
    .replace(
      /kota administrasi|kota|kabupaten|kab\.?|kec\.?|kecamatan|kelurahan|desa|provinsi/g,
      ""
    )
    .replace(/-/g, " ")
    .replace(/\s+/g, " ")
    .trim();

type SearchOption = {
  type: "province" | "regency" | "district" | "village";
  code: string;
  name: string;
  label: string;
};

/* ========== Component ========== */

const AddressForm: React.FC<Props> = ({
  role = "trainer",
  mode = "create",
  initial = {},
  onSubmit,
  onCancel,
}) => {
  const mapRef = useRef<MapView | null>(null);
  const geoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [loadingWilayah, setLoadingWilayah] = useState(true);
  const [saving, setSaving] = useState(false);

  const [provinces, setProvinces] = useState<Province[]>([]);
  const [regencies, setRegencies] = useState<Regency[]>([]);
  const [districts, setDistricts] = useState<District[]>([]);
  const [villages, setVillages] = useState<Village[]>([]);

  const [provinceCode, setProvinceCode] = useState(initial.province_code ?? "");
  const [provinceName, setProvinceName] = useState(initial.province_name ?? "");
  const [regencyCode, setRegencyCode] = useState(initial.regency_code ?? "");
  const [regencyName, setRegencyName] = useState(initial.regency_name ?? "");
  const [districtCode, setDistrictCode] = useState(initial.district_code ?? "");
  const [districtName, setDistrictName] = useState(initial.district_name ?? "");
  const [villageCode, setVillageCode] = useState(initial.village_code ?? "");
  const [villageName, setVillageName] = useState(initial.village_name ?? "");

  const [label, setLabel] = useState(initial.label ?? "");
  const [phone, setPhone] = useState(initial.phone ?? "");
  const [address, setAddress] = useState(initial.address ?? "");

  const [region, setRegion] = useState<Region>({
    latitude: initial.latitude ?? -6.1753924,
    longitude: initial.longitude ?? 106.8271528,
    latitudeDelta: 0.03,
    longitudeDelta: 0.03,
  });
  const [deviceRegion, setDeviceRegion] = useState<Region | null>(null);

  const [modalVisible, setModalVisible] = useState(false);
  const [modalType, setModalType] = useState<
    "province" | "regency" | "district" | "village" | null
  >(null);

  const [searchText, setSearchText] = useState("");
  const [searchOptions, setSearchOptions] = useState<SearchOption[]>([]);
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);

  /* ========== Init ========== */
  useEffect(() => {
    (async () => {
      try {
        setLoadingWilayah(true);
        const prov = await getProvinces();
        setProvinces(prov);
      } catch (e) {
        console.error("load provinces error", e);
        Alert.alert("Error", "Gagal memuat data wilayah.");
      } finally {
        setLoadingWilayah(false);
      }
    })();

    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted") return;

        const loc = await Location.getCurrentPositionAsync({});
        const r: Region = {
          latitude: loc.coords.latitude,
          longitude: loc.coords.longitude,
          latitudeDelta: 0.02,
          longitudeDelta: 0.02,
        };
        setRegion((prev) => ({ ...prev, ...r }));
        setDeviceRegion(r);
        mapRef.current?.animateToRegion(r, 500);
      } catch (e) {
        console.log("location error", e);
      }
    })();
  }, []);

  /* ========== Modal helpers ========== */
  const openModal = (type: typeof modalType) => {
    setModalType(type);
    setModalVisible(true);
    Keyboard.dismiss();
  };

  const closeModal = () => {
    setModalVisible(false);
    setModalType(null);
  };

  /* ========== Select wilayah (manual) ========== */

  const handleSelectProvince = async (item: Province) => {
    setProvinceCode(item.code);
    setProvinceName(item.name);
    setRegencyCode("");
    setRegencyName("");
    setDistrictCode("");
    setDistrictName("");
    setVillageCode("");
    setVillageName("");
    setRegencies([]);
    setDistricts([]);
    setVillages([]);
    closeModal();
    try {
      const regs = await getRegencies(item.code);
      setRegencies(regs);
    } catch (e) {
      console.error(e);
    }
  };

  const handleSelectRegency = async (item: Regency) => {
    setRegencyCode(item.code);
    setRegencyName(item.name);
    setDistrictCode("");
    setDistrictName("");
    setVillageCode("");
    setVillageName("");
    setDistricts([]);
    setVillages([]);
    closeModal();
    try {
      const dists = await getDistricts(item.code);
      setDistricts(dists);
    } catch (e) {
      console.error(e);
    }
  };

  const handleSelectDistrict = async (item: District) => {
    setDistrictCode(item.code);
    setDistrictName(item.name);
    setVillageCode("");
    setVillageName("");
    setVillages([]);
    closeModal();
    try {
      const vils = await getVillages(item.code);
      setVillages(vils);
    } catch (e) {
      console.error(e);
    }
  };

  const handleSelectVillage = (item: Village) => {
    setVillageCode(item.code);
    setVillageName(item.name);
    closeModal();
  };

  /* ========== Inline search dropdown ========== */

  useEffect(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) {
      setSearchOptions([]);
      setShowSearchDropdown(false);
      return;
    }

    const opts: SearchOption[] = [];

    provinces
      .filter((p) => p.name.toLowerCase().includes(q))
      .forEach((p) =>
        opts.push({
          type: "province",
          code: p.code,
          name: p.name,
          label: `${p.name} • Provinsi`,
        })
      );

    regencies
      .filter((r) => r.name.toLowerCase().includes(q))
      .forEach((r) =>
        opts.push({
          type: "regency",
          code: r.code,
          name: r.name,
          label: `${r.name} • Kab/Kota`,
        })
      );

    districts
      .filter((d) => d.name.toLowerCase().includes(q))
      .forEach((d) =>
        opts.push({
          type: "district",
          code: d.code,
          name: d.name,
          label: `${d.name} • Kecamatan`,
        })
      );

    villages
      .filter((v) => v.name.toLowerCase().includes(q))
      .forEach((v) =>
        opts.push({
          type: "village",
          code: v.code,
          name: v.name,
          label: `${v.name} • Kel/Desa`,
        })
      );

    const sliced = opts.slice(0, 30);
    setSearchOptions(sliced);
    setShowSearchDropdown(sliced.length > 0);
  }, [searchText, provinces, regencies, districts, villages]);

  const geocodeAndCenter = async (text: string) => {
    try {
      const results = await Location.geocodeAsync(`${text}, Indonesia`);
      if (results && results[0]) {
        const { latitude, longitude } = results[0];
        const r: Region = {
          latitude,
          longitude,
          latitudeDelta: 0.02,
          longitudeDelta: 0.02,
        };
        setRegion((prev) => ({ ...prev, ...r }));
        mapRef.current?.animateToRegion(r, 500);
      }
    } catch (e) {
      console.log("geocode error", e);
    }
  };

  const handleSearchSelect = async (opt: SearchOption) => {
    setSearchText(opt.label);
    setShowSearchDropdown(false);
    Keyboard.dismiss();

    if (opt.type === "province") {
      const p = provinces.find((x) => x.code === opt.code);
      if (!p) return;
      await handleSelectProvince(p);
      await geocodeAndCenter(p.name);
      return;
    }

    if (opt.type === "regency") {
      const r = regencies.find((x) => x.code === opt.code);
      if (!r) return;
      await handleSelectRegency(r);
      await geocodeAndCenter(r.name);
      return;
    }

    if (opt.type === "district") {
      const d = districts.find((x) => x.code === opt.code);
      if (!d) return;
      await handleSelectDistrict(d);
      await geocodeAndCenter(d.name);
      return;
    }

    if (opt.type === "village") {
      const v = villages.find((x) => x.code === opt.code);
      if (!v) return;
      handleSelectVillage(v);
      await geocodeAndCenter(v.name);
    }
  };

  /* ========== Map & auto-fill dari pin ========== */

  const updateWilayahFromRegion = useCallback(
    async (r: Region) => {
      try {
        const [geo] = await Location.reverseGeocodeAsync({
          latitude: r.latitude,
          longitude: r.longitude,
        });
        if (!geo) return;

        // pastikan provinces ada
        let provList = provinces;
        if (!provList || provList.length === 0) {
          provList = await getProvinces();
          setProvinces(provList);
        }

        const gProvince = norm(geo.region || geo.subregion || geo.city);
        const gCity = norm(geo.city || geo.subregion || geo.district);
        const gDistrict = norm(geo.district);
        const gVillage = norm(geo.name);

        // --- Province ---
        let newProvinceCode = provinceCode;
        let newProvinceName = provinceName;
        const pMatch =
          provList.find((p) => norm(p.name) === gProvince) ||
          provList.find((p) => norm(p.name).includes(gProvince));
        if (pMatch) {
          newProvinceCode = pMatch.code;
          newProvinceName = pMatch.name;
          if (pMatch.code !== provinceCode || pMatch.name !== provinceName) {
            setProvinceCode(pMatch.code);
            setProvinceName(pMatch.name);
            setRegencyCode("");
            setRegencyName("");
            setDistrictCode("");
            setDistrictName("");
            setVillageCode("");
            setVillageName("");
            setRegencies([]);
            setDistricts([]);
            setVillages([]);
          }
        }

        // --- Regency ---
        let newRegencyCode = regencyCode;
        let newRegencyName = regencyName;
        if (newProvinceCode) {
          let regs = memCache.regencies[newProvinceCode] || regencies;
          if (!regs || regs.length === 0) {
            regs = await getRegencies(newProvinceCode);
            setRegencies(regs);
          }
          const rMatch =
            regs.find((rg) => norm(rg.name) === gCity) ||
            regs.find((rg) => norm(rg.name).includes(gCity));
          if (rMatch) {
            newRegencyCode = rMatch.code;
            newRegencyName = rMatch.name;
            if (rMatch.code !== regencyCode || rMatch.name !== regencyName) {
              setRegencyCode(rMatch.code);
              setRegencyName(rMatch.name);
              setDistrictCode("");
              setDistrictName("");
              setVillageCode("");
              setVillageName("");
              setDistricts([]);
              setVillages([]);
            }
          }
        }

        // --- District ---
        let newDistrictCode = districtCode;
        let newDistrictName = districtName;
        if (newRegencyCode) {
          let dists = memCache.districts[newRegencyCode] || districts;
          if (!dists || dists.length === 0) {
            dists = await getDistricts(newRegencyCode);
            setDistricts(dists);
          }
          const dMatch =
            dists.find((d) => norm(d.name) === gDistrict) ||
            dists.find((d) => norm(d.name).includes(gDistrict));
          if (dMatch) {
            newDistrictCode = dMatch.code;
            newDistrictName = dMatch.name;
            if (dMatch.code !== districtCode || dMatch.name !== districtName) {
              setDistrictCode(dMatch.code);
              setDistrictName(dMatch.name);
              setVillageCode("");
              setVillageName("");
              setVillages([]);
            }
          }
        }

        // --- Village ---
        if (newDistrictCode) {
          let vils = memCache.villages[newDistrictCode] || villages;
          if (!vils || vils.length === 0) {
            vils = await getVillages(newDistrictCode);
            setVillages(vils);
          }
          const vMatch =
            vils.find((v) => norm(v.name) === gVillage) ||
            vils.find((v) => norm(v.name).includes(gVillage));
          if (
            vMatch &&
            (vMatch.code !== villageCode || vMatch.name !== villageName)
          ) {
            setVillageCode(vMatch.code);
            setVillageName(vMatch.name);
          }
        }
      } catch (e) {
        console.log("reverse geocode error", e);
      }
    },
    [
      provinces,
      regencies,
      districts,
      villages,
      provinceCode,
      provinceName,
      regencyCode,
      regencyName,
      districtCode,
      districtName,
      villageCode,
      villageName,
    ]
  );

  const onRegionChangeComplete = (r: Region) => {
    setRegion(r);
    if (geoTimer.current) clearTimeout(geoTimer.current);
    geoTimer.current = setTimeout(() => updateWilayahFromRegion(r), 600);
  };

  const recenterToDevice = () => {
    const target = deviceRegion || region;
    mapRef.current?.animateToRegion(target, 500);
  };

  /* ========== Save ke Supabase ========== */

  const handleSave = useCallback(async () => {
    if (
      !label ||
      !phone ||
      !provinceCode ||
      !regencyCode ||
      !districtCode ||
      !villageCode ||
      !address
    ) {
      Alert.alert(
        "Lengkapi Data",
        "Label, telepon, wilayah & alamat wajib diisi."
      );
      return;
    }

    try {
      setSaving(true);

      const {
        data: { user },
        error: userErr,
      } = await supabase.auth.getUser();
      if (userErr || !user) {
        console.error(userErr);
        Alert.alert("Error", "Gagal memuat akun.");
        return;
      }

      const tableName = role === "trainer" ? "trainer" : "customers";

      const { data: row, error: rowErr } = await supabase
        .from(tableName)
        .select("locations")
        .eq("id", user.id)
        .maybeSingle();

      if (rowErr) {
        console.error(rowErr);
        Alert.alert("Error", "Gagal membaca data lokasi.");
        return;
      }

      const existing: LocationItem[] = Array.isArray(row?.locations)
        ? row!.locations
        : [];

      const now = new Date().toISOString();
      const id = mode === "edit" && initial.id ? initial.id : genId();

      const newItem: LocationItem = {
        id,
        label: label.trim(),
        phone: phone.trim(),
        province_code: provinceCode,
        province_name: provinceName,
        regency_code: regencyCode,
        regency_name: regencyName,
        district_code: districtCode,
        district_name: districtName,
        village_code: villageCode,
        village_name: villageName,
        address: address.trim(),
        latitude: region.latitude,
        longitude: region.longitude,
        updated_at: now,
        is_default:
          existing.length === 0
            ? true
            : existing.find((l) => l.id === id)?.is_default ?? false,
      };

      let updated: LocationItem[];
      if (mode === "edit" && initial.id) {
        updated = existing.map((loc) =>
          loc.id === initial.id ? { ...loc, ...newItem } : loc
        );
      } else {
        updated = [...existing, newItem];
      }

      const { error: upErr } = await supabase
        .from(tableName)
        .update({ locations: updated })
        .eq("id", user.id);

      if (upErr) {
        console.error(upErr);
        Alert.alert("Error", "Gagal menyimpan alamat.");
        return;
      }

      onSubmit?.(newItem);
      Alert.alert(
        "Berhasil",
        `Alamat berhasil ${mode === "edit" ? "diperbarui" : "ditambahkan"}.`
      );
    } catch (e) {
      console.error(e);
      Alert.alert("Error", "Terjadi kesalahan saat menyimpan.");
    } finally {
      setSaving(false);
    }
  }, [
    role,
    mode,
    initial?.id,
    label,
    phone,
    provinceCode,
    provinceName,
    regencyCode,
    regencyName,
    districtCode,
    districtName,
    villageCode,
    villageName,
    address,
    region,
    onSubmit,
  ]);

  /* ========== Modal data ========== */

  const modalData =
    modalType === "province"
      ? provinces
      : modalType === "regency"
      ? regencies
      : modalType === "district"
      ? districts
      : modalType === "village"
      ? villages
      : [];

  const title = mode === "create" ? "Add New Address" : "Edit Address";

  /* ========== Render ========== */

  return (
    <View className="flex-1">
      {/* Header */}
      <View className="px-4 pt-3 pb-2">
        <Text className="text-xl font-semibold text-neutral-50">{title}</Text>
        <Text className="mt-1 text-[11px] text-neutral-400">
          Geser peta untuk memilih titik. Wilayah akan terisi otomatis
          berdasarkan posisi pin, atau pilih manual dari daftar.
        </Text>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: hp(6) }}
        keyboardShouldPersistTaps="handled"
      >
        {/* Label */}
        <View className="px-4 mt-2">
          <Text className="text-[#E7CA66] mb-1 text-[11px] font-semibold">
            Label Alamat
          </Text>
          <TextInput
            value={label}
            onChangeText={setLabel}
            placeholder="Rumah, Kantor, Studio, dll."
            placeholderTextColor="#7a7a7a"
            className="bg-[#090909] text-neutral-100 px-3.5 py-3 rounded-2xl border border-neutral-800 text-[12px]"
          />
        </View>

        {/* Phone */}
        <View className="px-4 mt-3">
          <Text className="text-[#E7CA66] mb-1 text-[11px] font-semibold">
            Nomor Telepon
          </Text>
          <TextInput
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            placeholder="08xxxxxxxxxx"
            placeholderTextColor="#7a7a7a"
            className="bg-[#090909] text-neutral-100 px-3.5 py-3 rounded-2xl border border-neutral-800 text-[12px]"
          />
        </View>

        {/* Search inline */}
        <View className="px-4 mt-3">
          <Text className="text-[#E7CA66] mb-1 text-[11px] font-semibold">
            Cari Wilayah (opsional)
          </Text>
          <View className="relative">
            <TextInput
              value={searchText}
              onChangeText={setSearchText}
              placeholder="Ketik nama provinsi/kab/kec/kel..."
              placeholderTextColor="#7a7a7a"
              className="bg-[#090909] text-neutral-100 px-3.5 py-3 rounded-2xl border border-neutral-800 text-[12px]"
              onFocus={() => {
                if (searchOptions.length > 0) setShowSearchDropdown(true);
              }}
            />
            {showSearchDropdown && searchOptions.length > 0 && (
              <View className="absolute left-0 right-0 mt-2 bg-[#050505] border border-neutral-800 rounded-2xl max-h-[210px] z-20">
                <ScrollView
                  keyboardShouldPersistTaps="handled"
                  className="max-h-[210px]"
                >
                  {searchOptions.map((item) => (
                    <TouchableOpacity
                      key={item.type + item.code}
                      className="px-3 py-2.5"
                      onPress={() => handleSearchSelect(item)}
                    >
                      <Text className="text-[11px] text-neutral-100">
                        {item.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}
          </View>
        </View>

        {/* Wilayah selectors */}
        <View className="px-4 mt-3 space-y-2">
          <View className="flex-row gap-2">
            <TouchableOpacity
              className="flex-1 bg-[#090909] px-3 py-3 rounded-2xl border border-neutral-800 justify-center"
              onPress={() => !loadingWilayah && openModal("province")}
            >
              <Text
                className={`text-[11px] ${
                  provinceName ? "text-neutral-100" : "text-neutral-500"
                }`}
              >
                {provinceName || "Pilih Provinsi"}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              className="flex-1 bg-[#090909] px-3 py-3 rounded-2xl border border-neutral-800 justify-center"
              onPress={async () => {
                if (!provinceCode) {
                  Alert.alert(
                    "Pilih Provinsi",
                    "Pilih provinsi terlebih dahulu."
                  );
                  return;
                }
                if (regencies.length === 0) {
                  const regs = await getRegencies(provinceCode);
                  setRegencies(regs);
                }
                openModal("regency");
              }}
            >
              <Text
                className={`text-[11px] ${
                  regencyName ? "text-neutral-100" : "text-neutral-500"
                }`}
              >
                {regencyName || "Pilih Kab/Kota"}
              </Text>
            </TouchableOpacity>
          </View>

          <View className="flex-row gap-2">
            <TouchableOpacity
              className="flex-1 bg-[#090909] px-3 py-3 rounded-2xl border border-neutral-800 justify-center"
              onPress={async () => {
                if (!regencyCode) {
                  Alert.alert(
                    "Pilih Kab/Kota",
                    "Pilih kabupaten/kota terlebih dahulu."
                  );
                  return;
                }
                if (districts.length === 0) {
                  const dists = await getDistricts(regencyCode);
                  setDistricts(dists);
                }
                openModal("district");
              }}
            >
              <Text
                className={`text-[11px] ${
                  districtName ? "text-neutral-100" : "text-neutral-500"
                }`}
              >
                {districtName || "Pilih Kecamatan"}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              className="flex-1 bg-[#090909] px-3 py-3 rounded-2xl border border-neutral-800 justify-center"
              onPress={async () => {
                if (!districtCode) {
                  Alert.alert(
                    "Pilih Kecamatan",
                    "Pilih kecamatan terlebih dahulu."
                  );
                  return;
                }
                if (villages.length === 0) {
                  const vils = await getVillages(districtCode);
                  setVillages(vils);
                }
                openModal("village");
              }}
            >
              <Text
                className={`text-[11px] ${
                  villageName ? "text-neutral-100" : "text-neutral-500"
                }`}
              >
                {villageName || "Pilih Kel/Desa"}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Address */}
        <View className="px-4 mt-3">
          <Text className="text-[#E7CA66] mb-1 text-[11px] font-semibold">
            Alamat Lengkap
          </Text>
          <TextInput
            value={address}
            onChangeText={setAddress}
            multiline
            placeholder="Nama jalan, nomor rumah, blok, patokan, dsb."
            placeholderTextColor="#7a7a7a"
            className="bg-[#090909] text-neutral-100 px-3.5 py-3 rounded-2xl border border-neutral-800 text-[12px] min-h-[80px]"
            textAlignVertical="top"
          />
        </View>

        {/* Map */}
        <View className="px-4 mt-4">
          <View className="rounded-3xl border border-neutral-800 overflow-hidden">
            <MapView
              ref={(ref) => {
                mapRef.current = ref;
              }}
              provider={PROVIDER_GOOGLE}
              style={{ width: "100%", height: hp(30) }}
              region={region}
              onRegionChangeComplete={onRegionChangeComplete}
              customMapStyle={[]}
              showsUserLocation
              showsMyLocationButton={false}
            />

            {/* center pin */}
            <View
              pointerEvents="none"
              className="absolute left-1/2 top-1/2 -ml-4 -mt-8 items-center"
            >
              <View className="bg-black/90 p-1.5 rounded-full border border-[#E7CA66] shadow-lg">
                <MapPinIcon color="#E7CA66" size={wp(6)} />
              </View>
            </View>

            {/* recenter */}
            <TouchableOpacity
              onPress={recenterToDevice}
              className="absolute right-3 bottom-3 p-2 rounded-full bg-black/85 border border-neutral-700"
            >
              <ArrowPathIcon color="#E7CA66" size={18} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Summary */}
        <View className="px-4 mt-3">
          <View className="bg-[#050505] border border-neutral-800 rounded-2xl px-3 py-2.5">
            <Text className="text-[#E7CA66] text-[10px] font-semibold mb-1">
              Ringkasan Lokasi
            </Text>
            <Text className="text-[10px] text-neutral-300">
              {villageName
                ? `${villageName}, ${districtName}, ${regencyName}, ${provinceName}`
                : districtName
                ? `${districtName}, ${regencyName}, ${provinceName}`
                : regencyName
                ? `${regencyName}, ${provinceName}`
                : provinceName || "Belum ada wilayah dipilih"}
            </Text>
            <Text className="text-[9px] text-neutral-500">
              Koordinat: {region.latitude.toFixed(5)},{" "}
              {region.longitude.toFixed(5)}
            </Text>
          </View>
        </View>

        {/* Actions */}
        <View className="mb-[-2] mt-6 mr-2 ml-2 flex-row justify-between ">
          <View className="mr-1 border border-[#E7CA66]  rounded-full w-fit self-center px-[78px] py-[19px]">
            <TouchableOpacity
              disabled={saving}
              onPress={onCancel}
              activeOpacity={0.8}
            >
              <Text className="text-[#E7CA66] font-semibold text-[12px] text-center">
                Batal
              </Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            disabled={saving}
            onPress={handleSave}
            activeOpacity={0.9}
            className="flex-1 py-2 p-2 rounded-full overflow-hidden"
          >
            <LinearGradient
              colors={saving ? ["#7a7a7a", "#5a5a5a"] : ["#E7CA66", "#C79B44"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                paddingHorizontal: wp(1),
                paddingVertical: hp(1),
                borderRadius: 50,
              }}
            >
              {saving ? (
                <ActivityIndicator color="#111" />
              ) : (
                <View className=" flex-1 py-3 rounded items-center justify-center">
                  <Text className="rounded ml-2 text-[12px] font-extrabold text-[#111]">
                    {mode === "create" ? "Simpan Alamat" : "Perbarui Alamat"}
                  </Text>
                </View>
              )}
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Modal pilih wilayah */}
      <Modal visible={modalVisible} transparent animationType="fade">
        <View className="flex-1 bg-black/60 justify-center items-center px-4">
          <View className="w-full max-w-md bg-[#050505] rounded-2xl border border-neutral-800 p-3 max-h-[80%]">
            <View className="flex-row items-center mb-2">
              <Text className="text-[#E7CA66] font-semibold text-[14px]">
                {modalType === "province"
                  ? "Pilih Provinsi"
                  : modalType === "regency"
                  ? "Pilih Kabupaten/Kota"
                  : modalType === "district"
                  ? "Pilih Kecamatan"
                  : "Pilih Kelurahan/Desa"}
              </Text>
              <TouchableOpacity onPress={closeModal} className="ml-auto p-1">
                <XMarkIcon color="#E7CA66" size={20} />
              </TouchableOpacity>
            </View>

            <ScrollView
              className="max-h-[65%]"
              keyboardShouldPersistTaps="handled"
            >
              {modalData.map((item) => (
                <TouchableOpacity
                  key={item.code}
                  className="py-2 border-b border-neutral-900"
                  onPress={() => {
                    if (modalType === "province")
                      handleSelectProvince(item as Province);
                    else if (modalType === "regency")
                      handleSelectRegency(item as Regency);
                    else if (modalType === "district")
                      handleSelectDistrict(item as District);
                    else if (modalType === "village")
                      handleSelectVillage(item as Village);
                  }}
                >
                  <Text className="text-[11px] text-neutral-100">
                    {item.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <TouchableOpacity
              onPress={closeModal}
              className="mt-3 py-2.5 rounded-xl bg-[#090909] border border-neutral-700 items-center"
            >
              <Text className="text-[#E7CA66] font-semibold text-[11px]">
                Tutup
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

export default AddressForm;
