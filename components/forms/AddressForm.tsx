import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Modal,
  ActivityIndicator,
  Keyboard,
} from "react-native";
import MapView, { PROVIDER_GOOGLE, Region } from "react-native-maps";
import { LinearGradient } from "expo-linear-gradient";
import { CheckIcon, MapPinIcon, XMarkIcon, ArrowPathIcon } from "react-native-heroicons/solid";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import * as Location from "expo-location";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "@lib/supabase";
import { useTheme } from "@hooks/useTheme";
import { showAppAlert } from "@components/ui/AppAlert";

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
  /** Catatan patokan ("Rumah warna biru") — Figma Choose Address. */
  note?: string;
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

type CachePayload<T> = { ts: number; data: T };

type SearchOption = {
  type: "province" | "regency" | "district" | "village";
  code: string;
  name: string;
  label: string;
};

type GoogleAddressComponent = {
  long_name: string;
  short_name: string;
  types: string[];
};

type GoogleGeocodeResult = {
  formatted_address: string;
  types: string[];
  address_components: GoogleAddressComponent[];
};

type GoogleGeocodeResponse = {
  status: string;
  results: GoogleGeocodeResult[];
  error_message?: string;
};

type GoogleParsed = {
  formattedAddress: string;
  street?: string;
  streetNumber?: string;
  postalCode?: string;
  province?: string;
  regency?: string;
  district?: string;
  village?: string;
};

const WILAYAH_BASE = "https://wilayah.id/api";
const CACHE_TTL = 1000 * 60 * 60 * 24 * 14;
const GOOGLE_KEY = (process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY as string) || "";

const memCache = {
  provinces: null as Province[] | null,
  regencies: {} as Record<string, Regency[]>,
  districts: {} as Record<string, District[]>,
  villages: {} as Record<string, Village[]>,
};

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
  } catch { }
}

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

const genId = () =>
  `${Date.now()}-${Math.floor(Math.random() * 999999)
    .toString()
    .padStart(6, "0")}`;

const baseNorm = (s?: string | null) => {
  if (!s) return "";
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[.,]/g, " ")
    .replace(/\bpd\b/g, "pondok")
    .replace(/\s+/g, " ")
    .trim();
};

const compactNorm = (s?: string | null) => baseNorm(s).replace(/\s+/g, "");

const normProvince = (s?: string | null) => {
  let v = baseNorm(s);
  if (!v) return "";
  if (
    /daerah khusus ibu?kota jakarta/.test(v) ||
    /^dki jakarta$/.test(v) ||
    /^jakarta raya$/.test(v)
  ) {
    return "dki jakarta";
  }
  v = v.replace(/\bprovinsi\b/g, "").replace(/\bpropinsi\b/g, "").replace(/\s+/g, " ").trim();
  return v;
};

type RegencyNorm = { name: string; isKota: boolean; isKab: boolean };

const normRegency = (s?: string | null): RegencyNorm => {
  let v = baseNorm(s);
  if (!v) return { name: "", isKota: false, isKab: false };
  const isKota = /\bkota\b/.test(v);
  const isKab = /\bkabupaten\b|\bkab\b/.test(v);
  v = v
    .replace(/\bkota administrasi\b/g, "")
    .replace(/\bkota\b/g, "")
    .replace(/\bkabupaten\b/g, "")
    .replace(/\bkab\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return { name: v, isKota, isKab };
};

const normDistrict = (s?: string | null) => {
  let v = baseNorm(s);
  if (!v) return "";
  return v.replace(/\bkecamatan\b/g, "").replace(/\bkec\b/g, "").replace(/\s+/g, " ").trim();
};

const normVillage = (s?: string | null) => {
  let v = baseNorm(s);
  if (!v) return "";
  return v
    .replace(/\bkelurahan\b/g, "")
    .replace(/\bkel\b/g, "")
    .replace(/\bdesa\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
};

const toNum = (v: any, fb = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fb;
};

const distanceMeters = (a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) => {
  const R = 6371000;
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
  const dLng = ((b.longitude - a.longitude) * Math.PI) / 180;
  const la1 = (a.latitude * Math.PI) / 180;
  const la2 = (b.latitude * Math.PI) / 180;
  const x =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(la1) * Math.cos(la2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
  return R * c;
};

const pickComp = (comps: GoogleAddressComponent[], type: string) =>
  comps.find((c) => c.types.includes(type))?.long_name;

const parseGoogleResult = (res: GoogleGeocodeResult): GoogleParsed => {
  const comps = res.address_components || [];
  const street = pickComp(comps, "route");
  const streetNumber = pickComp(comps, "street_number");
  const postalCode = pickComp(comps, "postal_code");
  const province = pickComp(comps, "administrative_area_level_1");
  const regency =
    pickComp(comps, "administrative_area_level_2") ||
    pickComp(comps, "locality");
  const district =
    pickComp(comps, "administrative_area_level_3") ||
    pickComp(comps, "administrative_area_level_4") ||
    pickComp(comps, "sublocality_level_1") ||
    pickComp(comps, "sublocality_level_2");
  const village =
    pickComp(comps, "administrative_area_level_4") ||
    pickComp(comps, "sublocality_level_1") ||
    pickComp(comps, "neighborhood");

  let formattedAddress = (res.formatted_address || "").trim();
  formattedAddress = formattedAddress.replace(/\s+Indonesia$/i, "").replace(/,\s*Indonesia$/i, "").trim();

  return { formattedAddress, street, streetNumber, postalCode, province, regency, district, village };
};

const chooseBestGoogleResult = (results: GoogleGeocodeResult[]) => {
  const prefer = ["street_address", "premise", "subpremise", "route"];
  for (const t of prefer) {
    const hit = results.find((r) => r.types?.includes(t));
    if (hit) return hit;
  }
  return results[0];
};

async function googleReverseGeocode(lat: number, lng: number): Promise<GoogleParsed | null> {
  if (!GOOGLE_KEY) return null;
  try {
    const url =
      "https://maps.googleapis.com/maps/api/geocode/json" +
      `?latlng=${encodeURIComponent(`${lat},${lng}`)}` +
      `&key=${encodeURIComponent(GOOGLE_KEY)}` +
      `&language=id&region=id`;
    const res = await fetch(url);
    const json = (await res.json()) as GoogleGeocodeResponse;
    if (json.status !== "OK" || !json.results?.length) return null;
    const best = chooseBestGoogleResult(json.results);
    if (!best) return null;
    return parseGoogleResult(best);
  } catch {
    return null;
  }
}

async function nominatimReverseGeocode(lat: number, lng: number): Promise<GoogleParsed | null> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&accept-language=id`;
    const res = await fetch(url, { headers: { "User-Agent": "MyCoachApp/1.0" } });
    const json = await res.json();
    if (!json?.address) return null;
    const a = json.address as Record<string, string>;
    // Map Nominatim fields ke GoogleParsed
    const province = a.state || a.province || "";
    const regency = a.city || a.county || a.municipality || "";
    const district = a.city_district || a.suburb || a.quarter || a.municipality || "";
    const village = a.village || a.hamlet || a.quarter || a.suburb || "";
    const street = a.road || a.pedestrian || a.path || "";
    const postalCode = a.postcode || "";
    return {
      formattedAddress: json.display_name || "",
      street,
      streetNumber: a.house_number || "",
      postalCode,
      province,
      regency,
      district,
      village,
    };
  } catch {
    return null;
  }
}

async function googleForwardGeocode(query: string): Promise<{ latitude: number; longitude: number } | null> {
  if (!GOOGLE_KEY) throw new Error("Missing EXPO_PUBLIC_GOOGLE_MAPS_API_KEY");
  const url =
    "https://maps.googleapis.com/maps/api/geocode/json" +
    `?address=${encodeURIComponent(query)}` +
    `&key=${encodeURIComponent(GOOGLE_KEY)}` +
    `&language=id&region=id`;
  const res = await fetch(url);
  const json = (await res.json()) as GoogleGeocodeResponse;
  const best = json.results?.[0] as any;
  const loc = best?.geometry?.location;
  if (!loc) return null;
  return { latitude: Number(loc.lat), longitude: Number(loc.lng) };
}

const AddressForm: React.FC<Props> = ({
  role = "trainer",
  mode = "create",
  initial = {},
  onSubmit,
  onCancel,
}) => {
  const mapRef = useRef<MapView | null>(null);
  const { theme, colors } = useTheme();
  const isLight = theme === "light";
  const titleClass = isLight ? "text-[#0a0a0a]" : "text-neutral-50";
  const bodyClass = isLight ? "text-gray-700" : "text-neutral-300";
  const subtextClass = isLight ? "text-gray-600" : "text-neutral-400";
  const valueClass = isLight ? "text-gray-900" : "text-neutral-100";
  const placeholderClass = isLight ? "text-gray-500" : "text-neutral-500";
  const inputStyle = {
    backgroundColor: colors.input,
    borderColor: colors.border,
    color: colors.text,
  };
  const panelStyle = {
    backgroundColor: colors.surface,
    borderColor: colors.border,
  };
  const geoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const geoSeq = useRef(0);
  const lastGeoCoordRef = useRef<{ latitude: number; longitude: number } | null>(null);

  const [resolvingPin, setResolvingPin] = useState(false);
  const [pinHint, setPinHint] = useState<string | null>(null);

  const [makeDefault, setMakeDefault] = useState<boolean>(!!initial.is_default);
  const hasInitialCoords = typeof initial.latitude === "number" && typeof initial.longitude === "number";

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
  const [modalType, setModalType] = useState<"province" | "regency" | "district" | "village" | null>(null);

  const [searchText, setSearchText] = useState("");
  const [searchOptions, setSearchOptions] = useState<SearchOption[]>([]);
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);
  const [modalSearch, setModalSearch] = useState("");

  useEffect(() => {
    (async () => {
      try {
        setLoadingWilayah(true);
        const prov = await getProvinces();
        setProvinces(prov);

        if (initial.province_code) {
          const regs = await getRegencies(initial.province_code);
          setRegencies(regs);
        }
        if (initial.regency_code) {
          const dists = await getDistricts(initial.regency_code);
          setDistricts(dists);
        }
        if (initial.district_code) {
          const vils = await getVillages(initial.district_code);
          setVillages(vils);
        }
      } catch (e) {
        logErrorToServer({ error: e, tag: "AddressForm:init(load data wilayah)" });
      } finally {
        setLoadingWilayah(false);
      }
    })();

    (async () => {
      try {
        if (hasInitialCoords) {
          mapRef.current?.animateToRegion(
            {
              latitude: initial.latitude!,
              longitude: initial.longitude!,
              latitudeDelta: 0.02,
              longitudeDelta: 0.02,
            },
            500
          );
          return;
        }

        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted") return;

        const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Highest });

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
        logErrorToServer({ error: e, tag: "AddressForm: location error" });
      }
    })();
  }, [hasInitialCoords]);

  const openModal = (type: typeof modalType) => {
    setModalType(type);
    setModalVisible(true);
    setModalSearch("");
    Keyboard.dismiss();
  };

  const closeModal = () => {
    setModalVisible(false);
    setModalType(null);
  };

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
      logErrorToServer({ error: e, tag: "AddressForm:selectProvince(error)" });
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
      logErrorToServer({ error: e, tag: "AddressForm:selectRegency(error)" });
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
      logErrorToServer({ error: e, tag: "AddressForm:selectDistrict(error)" });
    }
  };

  const handleSelectVillage = (item: Village) => {
    setVillageCode(item.code);
    setVillageName(item.name);
    closeModal();
  };

  useEffect(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) {
      setSearchOptions([]);
      setShowSearchDropdown(false);
      return;
    }

    const opts: SearchOption[] = [];

    provinces.filter((p) => p.name.toLowerCase().includes(q)).forEach((p) => {
      opts.push({ type: "province", code: p.code, name: p.name, label: `${p.name} • Provinsi` });
    });

    regencies.filter((r) => r.name.toLowerCase().includes(q)).forEach((r) => {
      opts.push({ type: "regency", code: r.code, name: r.name, label: `${r.name} • Kab/Kota` });
    });

    districts.filter((d) => d.name.toLowerCase().includes(q)).forEach((d) => {
      opts.push({ type: "district", code: d.code, name: d.name, label: `${d.name} • Kecamatan` });
    });

    villages.filter((v) => v.name.toLowerCase().includes(q)).forEach((v) => {
      opts.push({ type: "village", code: v.code, name: v.name, label: `${v.name} • Kel/Desa` });
    });

    const sliced = opts.slice(0, 30);
    setSearchOptions(sliced);
    setShowSearchDropdown(sliced.length > 0);
  }, [searchText, provinces, regencies, districts, villages]);

  const geocodeAndCenter = async (text: string) => {
    try {
      const hit = await googleForwardGeocode(`${text}, Indonesia`);
      if (!hit) return;
      const r: Region = { latitude: hit.latitude, longitude: hit.longitude, latitudeDelta: 0.02, longitudeDelta: 0.02 };
      setRegion((prev) => ({ ...prev, ...r }));
      mapRef.current?.animateToRegion(r, 500);
    } catch (e) {
      logErrorToServer({ error: e, tag: "AddressForm: google forward geocode error" });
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
      await geocodeAndCenter(`${d.name}, ${regencyName}, ${provinceName}`);
      return;
    }

    if (opt.type === "village") {
      const v = villages.find((x) => x.code === opt.code);
      if (!v) return;
      handleSelectVillage(v);
      await geocodeAndCenter(`${v.name}, ${districtName}, ${regencyName}, ${provinceName}`);
    }
  };

  const MIN_MOVE_METERS = 10;
  const MAX_ZOOM_DELTA = 0.055;

  const updateWilayahFromRegion = useCallback(
    async (r: Region) => {
      const current = { latitude: toNum(r.latitude), longitude: toNum(r.longitude) };

      if (toNum(r.latitudeDelta, 0) > MAX_ZOOM_DELTA) {
        setPinHint("Zoom sedikit agar alamat lebih akurat.");
        return;
      }

      setPinHint(null);

      const last = lastGeoCoordRef.current;
      if (last && distanceMeters(last, current) < MIN_MOVE_METERS) return;
      lastGeoCoordRef.current = current;

      const seq = ++geoSeq.current;

      try {
        setResolvingPin(true);

        // let g = await googleReverseGeocode(current.latitude, current.longitude);
        // if (seq !== geoSeq.current) return;
        // if (!g) {
        let g = await nominatimReverseGeocode(current.latitude, current.longitude);
        // console.log(g);
        if (seq !== geoSeq.current) return;
        // }
        if (!g) return;

        const addressLine =
          (g.street ? `${g.street}${g.streetNumber ? ` ${g.streetNumber}` : ""}` : "") ||
          g.formattedAddress ||
          "";

        const full = [addressLine, g.village, g.district, g.regency, g.province, g.postalCode]
          .filter(Boolean)
          .map((x) => String(x).trim())
          .filter((x) => x.length > 0)
          .join(", ");

        if (full) setAddress(full);

        const nRegionProv = normProvince(g.province || "");
        const geoReg = normRegency(g.regency || "");
        const nDistrictName = normDistrict(g.district || "");
        const nVillageName = normVillage(g.village || "");

        let provList = provinces;
        if (!provList.length) {
          provList = await getProvinces();
          if (seq !== geoSeq.current) return;
          setProvinces(provList);
        }

        const foundProvince =
          (nRegionProv ? provList.find((p) => normProvince(p.name) === nRegionProv) : null) || null;

        let newProvinceCode = provinceCode;
        if (foundProvince && foundProvince.code !== provinceCode) {
          newProvinceCode = foundProvince.code;

          setProvinceCode(foundProvince.code);
          setProvinceName(foundProvince.name);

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

        let newRegencyCode = regencyCode;

        if (newProvinceCode) {
          let regs = memCache.regencies[newProvinceCode] || regencies;
          if (!regs.length) {
            regs = await getRegencies(newProvinceCode);
            if (seq !== geoSeq.current) return;
            setRegencies(regs);
          }

          let foundRegency: Regency | null = null;

          if (geoReg.name) {
            const candidates = regs.filter((rg) => {
              const nr = normRegency(rg.name);
              return nr.name === geoReg.name || nr.name.includes(geoReg.name) || geoReg.name.includes(nr.name);
            });

            if (candidates.length === 1) foundRegency = candidates[0];
            else if (candidates.length > 1) {
              if (geoReg.isKota) foundRegency = candidates.find((c) => normRegency(c.name).isKota) || candidates[0];
              else if (geoReg.isKab) foundRegency = candidates.find((c) => normRegency(c.name).isKab) || candidates[0];
              else foundRegency = candidates[0];
            }
          }

          if (foundRegency && foundRegency.code !== regencyCode) {
            newRegencyCode = foundRegency.code;
            setRegencyCode(foundRegency.code);
            setRegencyName(foundRegency.name);

            setDistrictCode("");
            setDistrictName("");
            setVillageCode("");
            setVillageName("");
            setDistricts([]);
            setVillages([]);
          }
        }

        let newDistrictCode = districtCode;

        if (newRegencyCode) {
          let dists = memCache.districts[newRegencyCode];

          if (!dists || dists.length === 0) {
            dists = await getDistricts(newRegencyCode);
            if (seq !== geoSeq.current) return;
            setDistricts(dists);
          } else {
            setDistricts(dists);
          }

          let foundDistrict: District | null = null;

          if (nDistrictName) {
            const targetA = normDistrict(nDistrictName);
            const targetB = compactNorm(targetA);

            const candidates = dists.filter((d) => {
              const a = normDistrict(d.name);
              const b = compactNorm(a);

              return (
                a === targetA ||
                b === targetB ||
                a.includes(targetA) ||
                targetA.includes(a) ||
                b.includes(targetB) ||
                targetB.includes(b)
              );
            });

            foundDistrict = candidates[0] || null;
          }

          if (foundDistrict && (foundDistrict.code !== districtCode || foundDistrict.name !== districtName)) {
            newDistrictCode = foundDistrict.code;

            setDistrictCode(foundDistrict.code);
            setDistrictName(foundDistrict.name);

            setVillageCode("");
            setVillageName("");
            setVillages([]);
          }
        }


        if (newDistrictCode) {
          let vils = memCache.villages[newDistrictCode] || villages;
          if (!vils.length) {
            vils = await getVillages(newDistrictCode);
            if (seq !== geoSeq.current) return;
            setVillages(vils);
          }

          let foundVillage: Village | null = null;

          if (nVillageName) {
            const targetA = normVillage(nVillageName);
            const targetB = compactNorm(targetA);

            const candidates = vils.filter((v) => {
              const a = normVillage(v.name);
              const b = compactNorm(a);

              return (
                a === targetA ||
                b === targetB ||
                a.includes(targetA) ||
                targetA.includes(a) ||
                b.includes(targetB) ||
                targetB.includes(b)
              );
            });

            foundVillage = candidates[0] || null;
          }

          if (foundVillage && (foundVillage.code !== villageCode || foundVillage.name !== villageName)) {
            setVillageCode(foundVillage.code);
            setVillageName(foundVillage.name);
          }

        }
      } catch (e) {
        logErrorToServer({ error: e, tag: "AddressForm: google reverse geocode error (pin)" });
      } finally {
        setResolvingPin(false);
      }
    },
    [
      provinces,
      regencies,
      districts,
      villages,
      provinceCode,
      regencyCode,
      districtCode,
      villageCode,
      regencyName,
      provinceName,
      districtName,
    ]
  );

  const onRegionChangeComplete = (r: Region) => {
    setRegion(r);
    if (geoTimer.current) clearTimeout(geoTimer.current);
    geoTimer.current = setTimeout(() => {
      updateWilayahFromRegion(r);
    }, 700);
  };

  const recenterToDevice = () => {
    const target = deviceRegion || region;
    mapRef.current?.animateToRegion(target, 500);
  };

  const handleSave = useCallback(async () => {
    if (!label || !phone || !provinceCode || !regencyCode || !districtCode || !villageCode || !address) {
      showAppAlert({ type: "warning", title: "Lengkapi Data", message: "Label, telepon, wilayah & alamat wajib diisi." });
      return;
    }

    try {
      setSaving(true);

      const {
        data: { user },
        error: userErr,
      } = await supabase.auth.getUser();

      if (userErr || !user) {
        logErrorToServer({ error: userErr, tag: "AddressForm:handleSave(gagal memuat akun)" });
        showAppAlert({ type: "error", title: "Error", message: "Gagal memuat akun." });
        return;
      }

      const tableName = role === "trainer" ? "trainer" : "customer";

      const { data: row } = await supabase.from(tableName).select("locations").eq("id", user.id).maybeSingle();

      const existing: LocationItem[] = Array.isArray(row?.locations) ? row!.locations : [];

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
        is_default: makeDefault,
      };

      let updated: LocationItem[];

      if (mode === "edit" && initial.id) {
        updated = existing.map((loc) => {
          if (loc.id === initial.id) return { ...loc, ...newItem };
          if (makeDefault) return { ...loc, is_default: false };
          return loc;
        });
      } else {
        updated = existing.map((loc) => (makeDefault ? { ...loc, is_default: false } : loc));
        updated.push(newItem);
      }

      if (!updated.some((loc) => loc.is_default)) {
        if (updated.length > 0) updated[0] = { ...updated[0], is_default: true };
      }

      const { error: upErr } = await supabase.from(tableName).update({ locations: updated }).eq("id", user.id);

      if (upErr) {
        logErrorToServer({ error: upErr, tag: "AddressForm:handleSave(gagal menyimpan alamat)" });
        showAppAlert({ type: "error", title: "Error", message: "Gagal menyimpan alamat." });
        return;
      }

      showAppAlert({
        type: "success",
        title: "Berhasil",
        message: `Alamat berhasil ${mode === "edit" ? "diperbarui" : "ditambahkan"}.`,
        actions: [{ label: "OK", onPress: () => onSubmit?.(newItem) }],
      });
    } catch (e) {
      logErrorToServer({ error: e, tag: "AddressForm:handleSave(error simpan)" });
      showAppAlert({ type: "error", title: "Error", message: "Terjadi kesalahan saat menyimpan." });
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
    makeDefault,
    onSubmit,
  ]);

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

  const filteredModalData = modalSearch.trim()
    ? modalData.filter((item) =>
        item.name.toLowerCase().includes(modalSearch.trim().toLowerCase())
      )
    : modalData;

  const title = mode === "create" ? "Tambah Alamat Baru" : "Edit Alamat";

  return (
    <View className="flex-1">
      <View className="px-4 pt-3 pb-2">
        <Text className={`text-xl font-semibold ${titleClass}`}>{title}</Text>
        <Text className={`mt-1 text-[11px] ${subtextClass}`}>
          Geser peta untuk memilih titik. Wilayah akan terisi otomatis berdasarkan posisi pin, atau pilih manual dari daftar.
        </Text>
      </View>

      <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: hp(6) }} keyboardShouldPersistTaps="handled">
        <View className="px-4 mt-2">
          <Text className="text-[#E7CA66] mb-1 text-[11px] font-semibold">Label Alamat</Text>
          <TextInput
            value={label}
            onChangeText={setLabel}
            placeholder="Rumah, Kantor, Studio, dll."
            placeholderTextColor={colors.placeholder}
            className="px-3.5 py-3 rounded-2xl border text-[12px]"
            style={inputStyle}
          />
        </View>

        <View className="px-4 mt-3">
          <Text className="text-[#E7CA66] mb-1 text-[11px] font-semibold">Nomor Telepon</Text>
          <TextInput
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            placeholder="08xxxxxxxxxx"
            placeholderTextColor={colors.placeholder}
            className="px-3.5 py-3 rounded-2xl border text-[12px]"
            style={inputStyle}
          />
        </View>

        <View className="px-4 mt-3">
          <Text className="text-[#E7CA66] mb-1 text-[11px] font-semibold">Cari Wilayah (opsional)</Text>
          <View className="relative">
            <TextInput
              value={searchText}
              onChangeText={setSearchText}
              placeholder="Ketik nama provinsi/kab/kec/kel..."
              placeholderTextColor={colors.placeholder}
              className="px-3.5 py-3 rounded-2xl border text-[12px]"
              style={inputStyle}
              onFocus={() => {
                if (searchOptions.length > 0) setShowSearchDropdown(true);
              }}
            />
            {showSearchDropdown && searchOptions.length > 0 && (
              <View className="absolute left-0 right-0 mt-2 border rounded-2xl max-h-[210px] z-20" style={panelStyle}>
                <ScrollView keyboardShouldPersistTaps="handled" className="max-h-[210px]">
                  {searchOptions.map((item) => (
                    <TouchableOpacity key={item.type + item.code} className="px-3 py-2.5" onPress={() => handleSearchSelect(item)}>
                      <Text className={`text-[11px] ${valueClass}`}>{item.label}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}
          </View>
        </View>

        <View className="px-4 mt-3 space-y-2">
          <View className="flex-row gap-2">
            <TouchableOpacity
              className="flex-1 px-3 py-3 rounded-2xl border justify-center"
              style={inputStyle}
              onPress={() => !loadingWilayah && openModal("province")}
            >
              <Text className={`text-[11px] ${provinceName ? valueClass : placeholderClass}`}>
                {provinceName || "Pilih Provinsi"}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              className="flex-1 px-3 py-3 rounded-2xl border justify-center"
              style={inputStyle}
              onPress={async () => {
                if (!provinceCode) {
                  showAppAlert({ type: "info", title: "Pilih Provinsi", message: "Pilih provinsi terlebih dahulu." });
                  return;
                }
                if (regencies.length === 0) {
                  const regs = await getRegencies(provinceCode);
                  setRegencies(regs);
                }
                openModal("regency");
              }}
            >
              <Text className={`text-[11px] ${regencyName ? valueClass : placeholderClass}`}>
                {regencyName || "Pilih Kab/Kota"}
              </Text>
            </TouchableOpacity>
          </View>

          <View className="flex-row gap-2">
            <TouchableOpacity
              className="flex-1 px-3 py-3 rounded-2xl border justify-center"
              style={inputStyle}
              onPress={async () => {
                if (!regencyCode) {
                  showAppAlert({ type: "info", title: "Pilih Kab/Kota", message: "Pilih kabupaten/kota terlebih dahulu." });
                  return;
                }
                if (districts.length === 0) {
                  const dists = await getDistricts(regencyCode);
                  setDistricts(dists);
                }
                openModal("district");
              }}
            >
              <Text className={`text-[11px] ${districtName ? valueClass : placeholderClass}`}>
                {districtName || "Pilih Kecamatan"}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              className="flex-1 px-3 py-3 rounded-2xl border justify-center"
              style={inputStyle}
              onPress={async () => {
                if (!districtCode) {
                  showAppAlert({ type: "info", title: "Pilih Kecamatan", message: "Pilih kecamatan terlebih dahulu." });
                  return;
                }
                if (villages.length === 0) {
                  const vils = await getVillages(districtCode);
                  setVillages(vils);
                }
                openModal("village");
              }}
            >
              <Text className={`text-[11px] ${villageName ? valueClass : placeholderClass}`}>
                {villageName || "Pilih Kel/Desa"}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <View className="px-4 mt-3">
          <Text className="text-[#E7CA66] mb-1 text-[11px] font-semibold">Alamat Lengkap</Text>
          <TextInput
            value={address}
            onChangeText={setAddress}
            multiline
            placeholder="Nama jalan, nomor rumah, blok, patokan, dsb."
            placeholderTextColor={colors.placeholder}
            className="px-3.5 py-3 rounded-2xl border text-[12px] min-h-[80px]"
            style={inputStyle}
            textAlignVertical="top"
          />
        </View>

        <View className="px-4 mt-4">
          <View className="rounded-3xl border overflow-hidden" style={{ borderColor: colors.border }}>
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

            {(resolvingPin || pinHint) && (
              <View className="absolute left-3 top-3 right-3">
                <View className="border rounded-2xl px-3 py-2" style={{ backgroundColor: isLight ? "rgba(255,255,255,0.92)" : "rgba(0,0,0,0.8)", borderColor: colors.border }}>
                  {pinHint ? (
                    <Text className="text-[10px] text-[#E7CA66]">{pinHint}</Text>
                  ) : (
                    <View className="flex-row items-center">
                      <ActivityIndicator color="#E7CA66" />
                      <Text className={`text-[10px] ${bodyClass} ml-2`}>Mendeteksi alamat dari pin...</Text>
                    </View>
                  )}
                </View>
              </View>
            )}

            <View pointerEvents="none" className="absolute left-1/2 top-1/2 -ml-4 -mt-8 items-center">
              <View className="bg-black/90 p-1.5 rounded-full border border-[#E7CA66] shadow-lg">
                <MapPinIcon color="#E7CA66" size={wp(6)} />
              </View>
            </View>

            <TouchableOpacity
              onPress={recenterToDevice}
              className="absolute right-3 bottom-3 p-2 rounded-full bg-black/85 border border-neutral-700"
            >
              <ArrowPathIcon color="#E7CA66" size={18} />
            </TouchableOpacity>
          </View>
        </View>

        <View className="px-4 mt-3">
          <View className="border rounded-2xl px-3 py-2.5" style={panelStyle}>
            <Text className="text-[#E7CA66] text-[10px] font-semibold mb-1">Ringkasan Lokasi</Text>
            <Text className={`text-[10px] ${bodyClass}`}>
              {villageName
                ? `${villageName}, ${districtName}, ${regencyName}, ${provinceName}`
                : districtName
                  ? `${districtName}, ${regencyName}, ${provinceName}`
                  : regencyName
                    ? `${regencyName}, ${provinceName}`
                    : provinceName || "Belum ada wilayah dipilih"}
            </Text>
            <Text className={`text-[9px] ${subtextClass}`}>
              Koordinat: {region.latitude.toFixed(5)}, {region.longitude.toFixed(5)}
            </Text>
          </View>
        </View>

        <View className="px-4 mt-4 flex-row items-center">
          <TouchableOpacity
            onPress={() => setMakeDefault((v) => !v)}
            activeOpacity={0.8}
            className={`w-5 h-5 mr-2 rounded-md border ${makeDefault ? "bg-[#E7CA66] border-[#E7CA66]" : "border-neutral-600"
              } items-center justify-center`}
          >
            {makeDefault && <CheckIcon size={14} color="#111111" />}
          </TouchableOpacity>
          <Text className={`text-[11px] ${bodyClass}`}>Jadikan sebagai alamat default</Text>
        </View>

        <View style={{ marginTop: 28, marginHorizontal: 16, gap: 10, paddingBottom: hp(2) }}>
          <TouchableOpacity
            disabled={saving}
            onPress={handleSave}
            activeOpacity={0.9}
            style={{ borderRadius: 16, overflow: "hidden" }}
          >
            <LinearGradient
              colors={saving ? ["#555", "#333"] : ["#E7CA66", "#C79B44"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={{
                paddingVertical: hp(1.9),
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {saving ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={{ color: "#111", fontWeight: "800", fontSize: wp(4), letterSpacing: 0.3 }}>
                  {mode === "create" ? "Simpan Alamat" : "Perbarui Alamat"}
                </Text>
              )}
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity
            disabled={saving}
            onPress={onCancel}
            activeOpacity={0.7}
            style={{ paddingVertical: hp(1.4), alignItems: "center" }}
          >
            <Text style={{ color: colors.subtext, fontSize: wp(3.4), fontWeight: "600" }}>Batal</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <Modal visible={modalVisible} transparent animationType="fade">
        <View className="flex-1 bg-black/60 justify-center items-center px-4">
          <View className="w-full max-w-md rounded-2xl border p-3 max-h-[80%]" style={panelStyle}>
            {/* Modal header */}
            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 10 }}>
              <View style={{ flex: 1 }}>
                <Text className="text-[#E7CA66] font-bold text-[14px]">
                  {modalType === "province"
                    ? "Pilih Provinsi"
                    : modalType === "regency"
                      ? "Pilih Kabupaten/Kota"
                      : modalType === "district"
                        ? "Pilih Kecamatan"
                        : "Pilih Kelurahan/Desa"}
                </Text>
                {filteredModalData.length !== modalData.length && (
                  <Text style={{ color: colors.subtext, fontSize: 10, marginTop: 2 }}>
                    {filteredModalData.length} dari {modalData.length} hasil
                  </Text>
                )}
              </View>
              <TouchableOpacity
                onPress={closeModal}
                style={{
                  width: 30, height: 30, borderRadius: 15,
                  backgroundColor: colors.surfaceMuted,
                  alignItems: "center", justifyContent: "center",
                }}
              >
                <XMarkIcon color="#E7CA66" size={16} />
              </TouchableOpacity>
            </View>

            {/* Modal search input */}
            <TextInput
              value={modalSearch}
              onChangeText={setModalSearch}
              placeholder="Cari..."
              placeholderTextColor={colors.placeholder}
              style={{
                backgroundColor: colors.input,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: 12,
                paddingHorizontal: 12,
                paddingVertical: 8,
                color: colors.text,
                fontSize: wp(3.2),
                marginBottom: 8,
              }}
            />

            <ScrollView style={{ maxHeight: 300 }} keyboardShouldPersistTaps="handled">
              {filteredModalData.length === 0 ? (
                <View style={{ padding: 20, alignItems: "center" }}>
                  <Text style={{ color: colors.subtext, fontSize: 12 }}>Tidak ada hasil.</Text>
                </View>
              ) : (
                filteredModalData.map((item) => (
                  <TouchableOpacity
                    key={item.code}
                    style={{
                      paddingVertical: 10, paddingHorizontal: 4,
                      borderBottomWidth: 1, borderBottomColor: colors.border,
                    }}
                    onPress={() => {
                      if (modalType === "province") handleSelectProvince(item as Province);
                      else if (modalType === "regency") handleSelectRegency(item as Regency);
                      else if (modalType === "district") handleSelectDistrict(item as District);
                      else if (modalType === "village") handleSelectVillage(item as Village);
                    }}
                  >
                    <Text style={{ color: colors.text, fontSize: wp(3.2) }}>{item.name}</Text>
                  </TouchableOpacity>
                ))
              )}
            </ScrollView>

            <TouchableOpacity
              onPress={closeModal}
              style={{
                marginTop: 10, paddingVertical: 10, borderRadius: 12,
                borderWidth: 1, alignItems: "center",
                backgroundColor: colors.surfaceMuted, borderColor: colors.border,
              }}
            >
              <Text className="text-[#E7CA66] font-semibold text-[11px]">Tutup</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

export default AddressForm;
