// components/customer/CustomerAddressForm.tsx
// Figma_Customer/Profile/Saved Address-1..-6.png — form Add/Edit Address customer.
//
// Beda dari components/forms/AddressForm.tsx (dipakai trainer): tidak ada peta,
// tidak ada nomor telepon, dan hierarki wilayahnya Province -> City -> Subdistrict
// -> Post Code (Figma tidak punya langkah kelurahan; nama kelurahan ikut terbawa
// dari entri kode pos yang dipilih). Data wilayah tetap dari lib/regionApi.ts yang
// sama supaya tidak ada dua sumber wilayah di app.
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import MapView, { Marker, PROVIDER_GOOGLE } from "react-native-maps";
import * as Location from "expo-location";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { heightPercentageToDP as hp } from "react-native-responsive-screen";

import HeaderActions, { useHeaderContentTop } from "@ui/BackChatHeader";
import { showAppAlert } from "@ui/AppAlert";
import { supabase } from "@lib/supabase";
import { logErrorToServer } from "@lib/errorLogger";
import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import { svgIcon } from "@lib/icons";
import { fetchProvinces, fetchCities, fetchDistricts, type RegionItem } from "@lib/regionApi";
import type { LocationItem } from "@forms/AddressForm";

import SearchSvg from "@icons/search.svg";
import CrossSvg from "@icons/cross.svg";
import BackSvg from "@icons/back.svg";
import ChevronRightSvg from "@icons/chevron-right.svg";
import LocationSvg from "@icons/location.svg";

const SearchIcon = svgIcon(SearchSvg);
const CloseIcon = svgIcon(CrossSvg);
const BackIcon = svgIcon(BackSvg);
const ChevronIcon = svgIcon(ChevronRightSvg);
const PinIcon = svgIcon(LocationSvg);

const H_PAD = cw(4.3);

type PostalItem = { code: string; village: string };
type Step = "province" | "city" | "district" | "postal";

type PlaceResult = {
  id: string;
  title: string;
  address: string;
  latitude: number;
  longitude: number;
  road?: string;
  houseNumber?: string;
  province?: string;
  city?: string;
  district?: string;
  village?: string;
  postcode?: string;
};

const genId = () =>
  `${Date.now()}-${Math.floor(Math.random() * 999999).toString().padStart(6, "0")}`;

/**
 * POI (mis. nama gym) sering tidak punya road/house_number di Nominatim — fallback
 * lama cuma memakai `p.title` (nama tempat) sehingga field Street jadi nama, bukan
 * alamat. Ambil beberapa segmen pertama display_name (buang segmen nama tempat)
 * supaya yang tersimpan tetap rincian alamat (jalan/kelurahan/kota), bukan nama.
 */
function detailFromAddress(p: PlaceResult): string {
  const parts = p.address.split(",").map((s) => s.trim()).filter(Boolean);
  const rest = parts[0] && parts[0].toLowerCase() === (p.title ?? "").trim().toLowerCase() ? parts.slice(1) : parts;
  const detail = rest.slice(0, 3).join(", ");
  return detail || p.title || p.address;
}

async function searchPlaces(query: string): Promise<PlaceResult[]> {
  const url =
    "https://nominatim.openstreetmap.org/search" +
    `?q=${encodeURIComponent(query)}&format=json&countrycodes=id&addressdetails=1&limit=15`;
  const res = await fetch(url, { headers: { "User-Agent": "MyCoachApp/1.0" } });
  const json = await res.json();
  if (!Array.isArray(json)) return [];
  return json.map((r: any) => {
    const a = r.address ?? {};
    return {
      id: String(r.place_id),
      title: r.name || a.road || String(r.display_name ?? "").split(",")[0],
      address: String(r.display_name ?? ""),
      latitude: Number(r.lat),
      longitude: Number(r.lon),
      road: a.road,
      houseNumber: a.house_number,
      province: a.state,
      city: a.city || a.county || a.municipality,
      district: a.city_district || a.suburb || a.municipality,
      village: a.village || a.hamlet || a.quarter || a.suburb,
      postcode: a.postcode,
    };
  });
}

/** Reverse geocode Nominatim (gratis, tanpa API key) — dipakai saat pin digeser/di-tap/GPS. */
async function reverseGeocode(lat: number, lng: number): Promise<PlaceResult | null> {
  try {
    const url =
      `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}` +
      "&format=json&addressdetails=1&accept-language=id";
    const res = await fetch(url, { headers: { "User-Agent": "MyCoachApp/1.0" } });
    const r = await res.json();
    if (!r?.address) return null;
    const a = r.address as Record<string, string>;
    return {
      id: String(r.place_id ?? `${lat},${lng}`),
      title: a.road || String(r.display_name ?? "").split(",")[0] || "Lokasi",
      address: String(r.display_name ?? ""),
      latitude: lat,
      longitude: lng,
      road: a.road,
      houseNumber: a.house_number,
      province: a.state,
      city: a.city || a.county || a.municipality,
      district: a.city_district || a.suburb || a.municipality,
      village: a.village || a.hamlet || a.quarter || a.suburb,
      postcode: a.postcode,
    };
  } catch {
    return null;
  }
}

/** Kode pos per kecamatan — kodepos.vercel.app dicari per nama kecamatan lalu difilter. */
async function fetchPostalCodes(districtName: string): Promise<PostalItem[]> {
  const clean = districtName.replace(/^kecamatan\s+/i, "").trim();
  try {
    const res = await fetch(`https://kodepos.vercel.app/search?q=${encodeURIComponent(clean)}`);
    const json = await res.json();
    if (json?.statusCode !== 200 || !Array.isArray(json.data)) return [];
    // API mencocokkan kata kunci di semua kolom, jadi "Menteng" juga memulangkan
    // kelurahan "Menteng Dalam" (kecamatan Tebet). Saring ke kecamatan yang dipilih.
    const target = clean.toLowerCase();
    const seen = new Set<string>();
    const out: PostalItem[] = [];
    for (const item of json.data) {
      const code = String(item.code ?? "");
      const itemDistrict = String(item.district ?? "").toLowerCase();
      if (!code || seen.has(code)) continue;
      if (itemDistrict && itemDistrict !== target) continue;
      seen.add(code);
      out.push({ code, village: String(item.village ?? "") });
    }
    return out.sort((a, b) => a.code.localeCompare(b.code));
  } catch (e) {
    logErrorToServer({ error: e, tag: "CustomerAddressForm:fetchPostalCodes" });
    return [];
  }
}

export default function CustomerAddressForm({
  mode,
  initial,
  onDone,
}: {
  mode: "create" | "edit";
  initial?: Partial<LocationItem>;
  onDone: () => void;
}) {
  const headerTop = useHeaderContentTop();
  const insets = useSafeAreaInsets();

  const [label, setLabel] = useState(initial?.label ?? "");
  const [street, setStreet] = useState(initial?.address ?? "");
  const [note, setNote] = useState(initial?.note ?? "");

  const [province, setProvince] = useState<RegionItem | null>(
    initial?.province_name ? { id: initial.province_code ?? "", name: initial.province_name } : null
  );
  const [city, setCity] = useState<RegionItem | null>(
    initial?.regency_name ? { id: initial.regency_code ?? "", name: initial.regency_name } : null
  );
  const [district, setDistrict] = useState<RegionItem | null>(
    initial?.district_name ? { id: initial.district_code ?? "", name: initial.district_name } : null
  );
  const [postal, setPostal] = useState<PostalItem | null>(
    initial?.village_name ? { code: "", village: initial.village_name } : null
  );
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(
    typeof initial?.latitude === "number" && typeof initial?.longitude === "number"
      ? { latitude: initial.latitude, longitude: initial.longitude }
      : null
  );

  const [saving, setSaving] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [streetOpen, setStreetOpen] = useState(false);
  const [regionStep, setRegionStep] = useState<Step | null>(null);
  const [locatingUser, setLocatingUser] = useState(false);
  const [resolvingPin, setResolvingPin] = useState(false);

  const regionSummary = useMemo(() => {
    const parts = [province?.name, city?.name, district?.name, postal?.code].filter(Boolean);
    return parts.length ? parts.join(", ") : "";
  }, [province, city, district, postal]);

  const applyPlace = (p: PlaceResult) => {
    setCoords({ latitude: p.latitude, longitude: p.longitude });
    const line = [p.road, p.houseNumber].filter(Boolean).join(" ");
    setStreet(line || detailFromAddress(p));
    if (p.province) setProvince({ id: "", name: p.province.toUpperCase() });
    if (p.city) setCity({ id: "", name: p.city.toUpperCase() });
    if (p.district) setDistrict({ id: "", name: p.district.toUpperCase() });
    if (p.postcode) setPostal({ code: p.postcode, village: p.village ?? "" });
    setSearchOpen(false);
  };

  // Pin digeser/di-tap di peta -> update titik + reverse-geocode isi ulang field
  // wilayah supaya alamat detail tetap sinkron dgn koordinat yang benar-benar dipilih.
  const onPinMove = async (lat: number, lng: number) => {
    setCoords({ latitude: lat, longitude: lng });
    setResolvingPin(true);
    const place = await reverseGeocode(lat, lng);
    setResolvingPin(false);
    if (place) applyPlace(place);
  };

  const useMyLocation = async () => {
    try {
      setLocatingUser(true);
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        showAppAlert({ type: "warning", title: "Izin lokasi ditolak", message: "Aktifkan izin lokasi di pengaturan aplikasi." });
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      await onPinMove(pos.coords.latitude, pos.coords.longitude);
    } catch (e: any) {
      showAppAlert({ type: "error", title: "Gagal ambil lokasi", message: e?.message || "Coba lagi." });
    } finally {
      setLocatingUser(false);
    }
  };

  const composed = useCallback(
    () =>
      [street, postal?.village, district?.name, city?.name, province?.name, postal?.code]
        .filter(Boolean)
        .join(", "),
    [street, postal, district, city, province]
  );

  const handleSave = async () => {
    if (!label.trim()) {
      showAppAlert({ type: "warning", title: "Lengkapi Data", message: "Address Name wajib diisi." });
      return;
    }
    if (!province || !city || !district) {
      showAppAlert({ type: "warning", title: "Lengkapi Data", message: "Pilih Province, City, dan Subdistrict dulu." });
      return;
    }
    if (!street.trim()) {
      showAppAlert({ type: "warning", title: "Lengkapi Data", message: "Isi nama jalan / nomor bangunan." });
      return;
    }

    setSaving(true);
    try {
      let point = coords;
      if (!point) {
        // Alamat yang diisi manual belum punya titik peta; cari dari teks alamatnya.
        const hits = await searchPlaces(composed());
        if (hits[0]) point = { latitude: hits[0].latitude, longitude: hits[0].longitude };
      }
      if (!point) {
        showAppAlert({
          type: "warning",
          title: "Titik lokasi belum ketemu",
          message: "Pakai \"Search your address\" di atas untuk memilih lokasinya di peta, supaya coach bisa menemukan alamat ini.",
        });
        return;
      }

      const { data: auth } = await supabase.auth.getUser();
      const uid = auth.user?.id;
      if (!uid) {
        showAppAlert({ type: "error", title: "Error", message: "Gagal memuat akun." });
        return;
      }

      const { data: row } = await supabase.from("customer").select("locations").eq("id", uid).maybeSingle();
      const existing: LocationItem[] = Array.isArray(row?.locations) ? (row!.locations as LocationItem[]) : [];

      const item: LocationItem = {
        id: mode === "edit" && initial?.id ? String(initial.id) : genId(),
        label: label.trim(),
        phone: initial?.phone ?? "",
        province_code: province.id,
        province_name: province.name,
        regency_code: city.id,
        regency_name: city.name,
        district_code: district.id,
        district_name: district.name,
        village_code: "",
        village_name: postal?.village ?? "",
        address: composed(),
        latitude: point.latitude,
        longitude: point.longitude,
        note: note.trim() || undefined,
        is_default: initial?.is_default ?? existing.length === 0,
        updated_at: new Date().toISOString(),
      };

      const next =
        mode === "edit" && initial?.id
          ? existing.map((l) => (l.id === initial.id ? { ...l, ...item } : l))
          : [...existing, item];

      const { error } = await supabase.from("customer").update({ locations: next }).eq("id", uid);
      if (error) throw error;
      onDone();
    } catch (e: any) {
      logErrorToServer({ error: e, tag: "CustomerAddressForm:save" });
      showAppAlert({ type: "error", title: "Gagal", message: e?.message ?? "Tidak dapat menyimpan alamat." });
    } finally {
      setSaving(false);
    }
  };

  const fieldStyle = {
    backgroundColor: C.surface,
    borderRadius: cw(3.2),
    paddingHorizontal: cw(4),
    paddingVertical: cw(4),
  } as const;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <HeaderActions backTo="back" title={mode === "create" ? "Add Address" : "Edit Address"} forceDark hideChat />

      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: H_PAD, paddingTop: headerTop, paddingBottom: hp("4%") }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Search your address */}
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => setSearchOpen(true)}
            style={{ ...fieldStyle, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}
          >
            <Text
              numberOfLines={1}
              style={{
                flex: 1,
                fontFamily: F.body,
                fontSize: cw(3.7),
                color: coords ? C.textPrimary : C.placeholder,
              }}
            >
              {coords ? street || "Lokasi terpilih" : "Search your address"}
            </Text>
            <SearchIcon size={cw(4.8)} color={C.primary} />
          </TouchableOpacity>

          {/* Peta titik lokasi — geser pin atau tap peta utk pas-kan titik,
              lengkap dgn reverse-geocode gratis (Nominatim) supaya alamat detail
              ikut ter-update sesuai titik yang benar-benar dipilih. */}
          {coords ? (
            <View
              style={{
                marginTop: hp("1.6%"),
                borderRadius: cw(3.2),
                overflow: "hidden",
                borderWidth: 1,
                borderColor: C.border,
              }}
            >
              <MapView
                style={{ height: hp("22%") }}
                provider={PROVIDER_GOOGLE}
                region={{ latitude: coords.latitude, longitude: coords.longitude, latitudeDelta: 0.01, longitudeDelta: 0.01 }}
                onPress={(e) => onPinMove(e.nativeEvent.coordinate.latitude, e.nativeEvent.coordinate.longitude)}
              >
                <Marker
                  coordinate={coords}
                  draggable
                  onDragEnd={(e) => onPinMove(e.nativeEvent.coordinate.latitude, e.nativeEvent.coordinate.longitude)}
                />
              </MapView>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: cw(2),
                  paddingHorizontal: cw(3.5),
                  paddingVertical: cw(2.4),
                  backgroundColor: C.surface,
                }}
              >
                <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.body, fontSize: cw(2.9), color: C.textSecondary }}>
                  {resolvingPin ? "Mendeteksi alamat..." : `${coords.latitude.toFixed(6)}, ${coords.longitude.toFixed(6)}`}
                </Text>
                <TouchableOpacity
                  onPress={useMyLocation}
                  disabled={locatingUser}
                  style={{ flexDirection: "row", alignItems: "center", gap: cw(1.2) }}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  {locatingUser ? (
                    <ActivityIndicator size="small" color={C.primary} />
                  ) : (
                    <PinIcon size={cw(4)} color={C.primary} />
                  )}
                  <Text style={{ fontFamily: F.bodyMedium, fontSize: cw(3.1), color: C.primary }}>Lokasi Saya</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={useMyLocation}
              disabled={locatingUser}
              style={{ ...fieldStyle, marginTop: hp("1.6%"), flexDirection: "row", alignItems: "center", justifyContent: "center", gap: cw(2) }}
            >
              {locatingUser ? (
                <ActivityIndicator size="small" color={C.primary} />
              ) : (
                <PinIcon size={cw(4.4)} color={C.primary} />
              )}
              <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.6), color: C.primary }}>Gunakan Lokasi Saya</Text>
            </TouchableOpacity>
          )}

          <Text
            style={{
              fontFamily: F.body,
              fontSize: cw(3.5),
              color: C.textPrimary,
              marginTop: hp("2.4%"),
              marginBottom: cw(2),
            }}
          >
            Address Name
          </Text>
          <TextInput
            value={label}
            onChangeText={setLabel}
            placeholder="House"
            placeholderTextColor={C.placeholder}
            style={{ ...fieldStyle, fontFamily: F.body, fontSize: cw(3.7), color: C.textPrimary }}
          />

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => setRegionStep("province")}
            style={{
              ...fieldStyle,
              marginTop: hp("1.6%"),
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: cw(2),
            }}
          >
            <Text
              numberOfLines={1}
              style={{ flex: 1, fontFamily: F.body, fontSize: cw(3.7), color: regionSummary ? C.textPrimary : C.placeholder }}
            >
              {regionSummary || "Province, City, Subdistrict, Post Code"}
            </Text>
            <ChevronIcon size={cw(4.4)} color={C.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => setStreetOpen(true)}
            style={{
              ...fieldStyle,
              marginTop: hp("1.6%"),
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: cw(2),
            }}
          >
            <Text
              numberOfLines={1}
              style={{ flex: 1, fontFamily: F.body, fontSize: cw(3.7), color: street ? C.textPrimary : C.placeholder }}
            >
              {street || "Street Name, Building, Housing Number"}
            </Text>
            <ChevronIcon size={cw(4.4)} color={C.textSecondary} />
          </TouchableOpacity>

          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="Notes"
            placeholderTextColor={C.placeholder}
            style={{ ...fieldStyle, marginTop: hp("1.6%"), fontFamily: F.body, fontSize: cw(3.7), color: C.textPrimary }}
          />
        </ScrollView>

        <View style={{ paddingHorizontal: H_PAD, paddingBottom: insets.bottom + cw(3), paddingTop: cw(2) }}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={handleSave}
            disabled={saving}
            style={{
              backgroundColor: C.primary,
              borderRadius: cw(3.2),
              paddingVertical: cw(4),
              alignItems: "center",
              opacity: saving ? 0.7 : 1,
            }}
          >
            {saving ? (
              <ActivityIndicator color={C.bg} />
            ) : (
              <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(4), color: C.bg }}>
                {mode === "create" ? "Save Address" : "Update Address"}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      <SearchAddressSheet visible={searchOpen} onClose={() => setSearchOpen(false)} onPick={applyPlace} />

      <RegionSheet
        step={regionStep}
        province={province}
        city={city}
        district={district}
        onClose={() => setRegionStep(null)}
        onBack={(s) => setRegionStep(s)}
        onPickProvince={(p) => {
          setProvince(p);
          setCity(null);
          setDistrict(null);
          setPostal(null);
          setRegionStep("city");
        }}
        onPickCity={(c) => {
          setCity(c);
          setDistrict(null);
          setPostal(null);
          setRegionStep("district");
        }}
        onPickDistrict={(d) => {
          setDistrict(d);
          setPostal(null);
          setRegionStep("postal");
        }}
        onPickPostal={(p) => {
          setPostal(p);
          setRegionStep(null);
        }}
      />

      <StreetSheet
        visible={streetOpen}
        value={street}
        onCancel={() => setStreetOpen(false)}
        onSave={(v) => {
          setStreet(v);
          setStreetOpen(false);
        }}
      />
    </View>
  );
}

// ── Sheets ───────────────────────────────────────────────────────────────────

function SheetShell({
  visible,
  title,
  onClose,
  onBack,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  onBack?: () => void;
  children: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" }}>
          <View
            style={{
              backgroundColor: C.bg,
              borderTopLeftRadius: cw(6),
              borderTopRightRadius: cw(6),
              paddingHorizontal: H_PAD,
              paddingTop: cw(5),
              paddingBottom: insets.bottom + cw(3),
              maxHeight: hp("72%"),
              flexShrink: 1,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: cw(3), marginBottom: cw(4), flexShrink: 0 }}>
              {onBack ? (
                <TouchableOpacity onPress={onBack} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                  <BackIcon size={cw(5)} color={C.textPrimary} />
                </TouchableOpacity>
              ) : null}
              <Text style={{ flex: 1, fontFamily: F.bodySemiBold, fontSize: cw(4.6), color: C.textPrimary }}>{title}</Text>
              <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                <CloseIcon size={cw(4.6)} color={C.textPrimary} />
              </TouchableOpacity>
            </View>
            {children}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Breadcrumb({ text }: { text: string }) {
  return (
    <View
      style={{
        backgroundColor: C.primarySurface,
        borderRadius: cw(2.4),
        paddingHorizontal: cw(4),
        paddingVertical: cw(3.2),
        marginBottom: cw(3),
      }}
    >
      <Text numberOfLines={1} style={{ fontFamily: F.bodyMedium, fontSize: cw(3.5), color: C.primary }}>
        {text.toUpperCase()}
      </Text>
    </View>
  );
}

function OptionRow({
  label,
  onPress,
  uppercase,
}: {
  label: string;
  onPress: () => void;
  uppercase?: boolean;
}) {
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      style={{
        backgroundColor: C.surface,
        borderRadius: cw(2.4),
        paddingHorizontal: cw(4),
        paddingVertical: cw(3.4),
        marginBottom: cw(2.4),
      }}
    >
      {/* Figma menulis nama wilayah kapital semua; kode pos biarkan apa adanya. */}
      <Text style={{ fontFamily: F.body, fontSize: cw(3.5), color: C.textPrimary }}>
        {uppercase ? label.toUpperCase() : label}
      </Text>
    </TouchableOpacity>
  );
}

function RegionSheet({
  step,
  province,
  city,
  district,
  onClose,
  onBack,
  onPickProvince,
  onPickCity,
  onPickDistrict,
  onPickPostal,
}: {
  step: Step | null;
  province: RegionItem | null;
  city: RegionItem | null;
  district: RegionItem | null;
  onClose: () => void;
  onBack: (step: Step) => void;
  onPickProvince: (p: RegionItem) => void;
  onPickCity: (c: RegionItem) => void;
  onPickDistrict: (d: RegionItem) => void;
  onPickPostal: (p: PostalItem) => void;
}) {
  const [items, setItems] = useState<RegionItem[]>([]);
  const [postals, setPostals] = useState<PostalItem[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!step) return;
    let alive = true;
    (async () => {
      setLoading(true);
      try {
        if (step === "province") {
          const r = await fetchProvinces();
          if (alive) setItems(r);
        } else if (step === "city") {
          const r = province?.id ? await fetchCities(province.id) : [];
          if (alive) setItems(r);
        } else if (step === "district") {
          const r = city?.id ? await fetchDistricts(city.id) : [];
          if (alive) setItems(r);
        } else {
          const r = district?.name ? await fetchPostalCodes(district.name) : [];
          if (alive) setPostals(r);
        }
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [step, province?.id, city?.id, district?.name]);

  if (!step) return null;

  const title =
    step === "province" ? "Select Province"
    : step === "city" ? "Select City"
    : step === "district" ? "Select Subdistrict"
    : "Select Post Code";

  const crumb =
    step === "city" ? province?.name
    : step === "district" ? [province?.name, city?.name].filter(Boolean).join(", ")
    : step === "postal" ? [province?.name, city?.name, district?.name].filter(Boolean).join(", ")
    : null;

  const back =
    step === "city" ? () => onBack("province")
    : step === "district" ? () => onBack("city")
    : step === "postal" ? () => onBack("district")
    : undefined;

  // Level di bawah provinsi butuh id dari wilayah.id. Kalau nama wilayah datang
  // dari hasil pencarian peta (tanpa id), cascade tidak bisa lanjut — user diminta
  // memilih ulang dari provinsi.
  const missingParent =
    (step === "city" && !province?.id) || (step === "district" && !city?.id);

  return (
    <SheetShell visible title={title} onClose={onClose} onBack={back}>
      {crumb ? <Breadcrumb text={crumb} /> : null}
      {loading ? (
        <ActivityIndicator color={C.primary} style={{ marginVertical: cw(8) }} />
      ) : missingParent ? (
        <Text style={{ fontFamily: F.body, fontSize: cw(3.4), color: C.textSecondary, marginVertical: cw(6) }}>
          Wilayah ini berasal dari hasil pencarian peta. Pilih ulang mulai dari Province untuk melanjutkan.
        </Text>
      ) : (
        <ScrollView showsVerticalScrollIndicator keyboardShouldPersistTaps="handled">
          {step === "postal"
            ? (postals.length === 0 ? (
                <Text style={{ fontFamily: F.body, fontSize: cw(3.4), color: C.textSecondary, marginVertical: cw(6) }}>
                  Kode pos tidak ditemukan untuk kecamatan ini.
                </Text>
              ) : (
                postals.map((p) => (
                  <OptionRow key={p.code} label={p.village ? `${p.code} — ${p.village}` : p.code} onPress={() => onPickPostal(p)} />
                ))
              ))
            : items.map((it) => (
                <OptionRow
                  key={it.id}
                  label={it.name}
                  uppercase
                  onPress={() =>
                    step === "province" ? onPickProvince(it) : step === "city" ? onPickCity(it) : onPickDistrict(it)
                  }
                />
              ))}
        </ScrollView>
      )}
    </SheetShell>
  );
}

function SearchAddressSheet({
  visible,
  onClose,
  onPick,
}: {
  visible: boolean;
  onClose: () => void;
  onPick: (p: PlaceResult) => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PlaceResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) {
      setQuery("");
      setResults([]);
      setError(null);
    }
  }, [visible]);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 3) {
      setResults([]);
      return;
    }
    let alive = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const r = await searchPlaces(q);
        if (alive) setResults(r);
      } catch (e) {
        logErrorToServer({ error: e, tag: "CustomerAddressForm:searchPlaces" });
        if (alive) setError("Pencarian gagal. Cek koneksi lalu coba lagi.");
      } finally {
        if (alive) setLoading(false);
      }
    }, 500);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [query]);

  return (
    <SheetShell visible={visible} title="Search Address" onClose={onClose}>
      <View style={{ flexShrink: 0 }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: C.surface,
            borderRadius: cw(2.4),
            paddingHorizontal: cw(4),
            marginBottom: cw(3),
          }}
        >
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search your address"
            placeholderTextColor={C.placeholder}
            autoFocus
            style={{ flex: 1, paddingVertical: cw(3.4), fontFamily: F.body, fontSize: cw(3.6), color: C.textPrimary }}
          />
          <SearchIcon size={cw(4.8)} color={C.primary} />
        </View>

        {loading ? <ActivityIndicator color={C.primary} style={{ marginVertical: cw(6) }} /> : null}
        {error ? (
          <Text style={{ fontFamily: F.body, fontSize: cw(3.4), color: C.error, marginBottom: cw(3) }}>{error}</Text>
        ) : null}
        {!loading && !error && query.trim().length >= 3 && results.length === 0 ? (
          <Text style={{ fontFamily: F.body, fontSize: cw(3.4), color: C.textSecondary, marginVertical: cw(6) }}>
            Alamat tidak ditemukan.
          </Text>
        ) : null}
      </View>

      <FlatList
        data={results}
        keyExtractor={(r) => r.id}
        style={{ flex: 1 }}
        showsVerticalScrollIndicator
        keyboardShouldPersistTaps="handled"
        initialNumToRender={8}
        windowSize={5}
        renderItem={({ item: r }) => (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => onPick(r)}
            style={{
              backgroundColor: C.surface,
              borderRadius: cw(2.4),
              padding: cw(3.4),
              marginBottom: cw(2.4),
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: cw(2) }}>
              <PinIcon size={cw(4)} color={C.textSecondary} />
              <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.bodyMedium, fontSize: cw(3.8), color: C.textPrimary }}>
                {r.title}
              </Text>
            </View>
            <Text style={{ fontFamily: F.body, fontSize: cw(3.2), color: C.textSecondary, lineHeight: cw(4.8), marginTop: cw(1) }}>
              {r.address}
            </Text>
          </TouchableOpacity>
        )}
      />
    </SheetShell>
  );
}

function StreetSheet({
  visible,
  value,
  onCancel,
  onSave,
}: {
  visible: boolean;
  value: string;
  onCancel: () => void;
  onSave: (v: string) => void;
}) {
  const [text, setText] = useState(value);
  useEffect(() => {
    if (visible) setText(value);
  }, [visible, value]);

  return (
    <SheetShell visible={visible} title="Street Name, Building, Housing Number" onClose={onCancel}>
      <TextInput
        value={text}
        onChangeText={setText}
        multiline
        autoFocus
        placeholder="Jl. Pahlawan No. 123, Blok B"
        placeholderTextColor={C.placeholder}
        style={{
          backgroundColor: C.surface,
          borderRadius: cw(2.4),
          padding: cw(4),
          minHeight: cw(28),
          textAlignVertical: "top",
          fontFamily: F.body,
          fontSize: cw(3.6),
          color: C.textPrimary,
          marginBottom: cw(4),
        }}
      />
      <View style={{ flexDirection: "row", gap: cw(2.6) }}>
        <TouchableOpacity
          onPress={onCancel}
          style={{ flex: 1, borderWidth: 1, borderColor: C.primary, borderRadius: cw(3), paddingVertical: cw(3.6), alignItems: "center" }}
        >
          <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.8), color: C.primary }}>Cancel</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => onSave(text.trim())}
          style={{ flex: 1, backgroundColor: C.primary, borderRadius: cw(3), paddingVertical: cw(3.6), alignItems: "center" }}
        >
          <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.8), color: C.bg }}>Save</Text>
        </TouchableOpacity>
      </View>
    </SheetShell>
  );
}
