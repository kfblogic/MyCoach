// components/auth/LocationHierarchyPicker.tsx
// Dark-only (C/F token) hierarchical address picker for the auth wizard —
// negara/provinsi/kota/kecamatan/desa + kode pos auto-detect. Reuses the same
// data source/cache as components/address-hierarchy-picker (lib/regionApi) but
// with its own dark styling, since screens in this scope never call useTheme().
import React, { useEffect, useRef, useState } from "react";
import { View, Text, TextInput, TouchableOpacity, Modal, FlatList, ActivityIndicator, KeyboardAvoidingView, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { RFValue } from "react-native-responsive-fontsize";
import { ChevronDownIcon, CrossIcon as XMarkIcon, LockSquareIcon as LockClosedIcon } from "@lib/icons";
import { C, F } from "./AuthTokens";
import { SearchIcon } from "./icons";
import {
  type RegionItem,
  type AddressParts,
  DEFAULT_ADDRESS_PARTS,
  composeAddress,
  fetchProvinces,
  fetchCities,
  fetchDistricts,
  fetchVillages,
  resolvePostalCode,
} from "@lib/regionApi";

export type { AddressParts };
export { DEFAULT_ADDRESS_PARTS };

type Props = {
  value: AddressParts;
  onChange: (next: AddressParts) => void;
};

function FieldRow({
  label,
  value,
  onPress,
  disabled = false,
  locked = false,
}: {
  label: string;
  value: string;
  onPress: () => void;
  disabled?: boolean;
  locked?: boolean;
}) {
  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={onPress}
      disabled={disabled || locked}
      style={{
        backgroundColor: C.surface,
        borderColor: C.border,
        borderWidth: 1,
        borderRadius: 12,
        paddingHorizontal: wp("4%"),
        paddingVertical: hp("1.6%"),
        opacity: disabled ? 0.5 : 1,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
      }}
    >
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: F.body, fontSize: RFValue(10), color: C.textSecondary, marginBottom: 3 }}>{label}</Text>
        <Text style={{ fontFamily: F.bodyMedium, fontSize: RFValue(14), color: value ? C.textPrimary : C.placeholder }} numberOfLines={1}>
          {value || `Pilih ${label.toLowerCase()}`}
        </Text>
      </View>
      {locked ? <LockClosedIcon size={16} color={C.textMuted} /> : <ChevronDownIcon size={16} color={C.textMuted} />}
    </TouchableOpacity>
  );
}

function RegionModal({
  visible,
  title,
  loading,
  items,
  onClose,
  onPick,
}: {
  visible: boolean;
  title: string;
  loading: boolean;
  items: RegionItem[];
  onClose: () => void;
  onPick: (item: RegionItem) => void;
}) {
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!visible) setQuery("");
  }, [visible]);

  const filtered = query.trim()
    ? items.filter((it) => it.name.toLowerCase().includes(query.trim().toLowerCase()))
    : items;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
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
              <Text style={{ fontFamily: F.heading, fontSize: RFValue(20), color: C.textPrimary }}>{title}</Text>
              <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <XMarkIcon size={20} color={C.textMuted} />
              </TouchableOpacity>
            </View>

            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                backgroundColor: C.surfaceAlt,
                borderWidth: 1,
                borderColor: C.border,
                borderRadius: 12,
                paddingHorizontal: wp("4%"),
                marginBottom: hp("1.5%"),
              }}
            >
              <TextInput
                placeholder="Ketik untuk cari..."
                placeholderTextColor={C.placeholder}
                value={query}
                onChangeText={setQuery}
                autoFocus
                style={{ flex: 1, paddingVertical: hp("1.6%"), fontFamily: F.body, fontSize: RFValue(14), color: C.textPrimary }}
              />
              <SearchIcon />
            </View>

            {loading ? (
              <ActivityIndicator color={C.primary} style={{ marginVertical: hp("3%") }} />
            ) : (
              <FlatList
                data={filtered}
                keyExtractor={(item) => item.id}
                style={{ maxHeight: hp("45%") }}
                keyboardShouldPersistTaps="handled"
                renderItem={({ item }) => (
                  <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={() => onPick(item)}
                    style={{
                      paddingVertical: hp("1.6%"),
                      paddingHorizontal: wp("3%"),
                      borderRadius: 10,
                      backgroundColor: C.surface,
                      marginBottom: 8,
                      borderWidth: 1,
                      borderColor: C.border,
                    }}
                  >
                    <Text style={{ fontFamily: F.body, fontSize: RFValue(13), color: C.textSecondary }}>{item.name}</Text>
                  </TouchableOpacity>
                )}
                ListEmptyComponent={
                  <Text style={{ fontFamily: F.body, fontSize: RFValue(12), color: C.textMuted, paddingVertical: hp("2%") }}>
                    Tidak ditemukan.
                  </Text>
                }
              />
            )}
          </View>
        </SafeAreaView>
      </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export default function LocationHierarchyPicker({ value, onChange }: Props) {
  const draft = value ?? DEFAULT_ADDRESS_PARTS;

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
  const [manualPostal, setManualPostal] = useState(false);

  const loadedProvinces = useRef(false);

  useEffect(() => {
    if (loadedProvinces.current) return;
    loadedProvinces.current = true;
    (async () => {
      setLoadingProvinces(true);
      const provinces = await fetchProvinces();
      console.log(provinces);
      setProvinceOptions(provinces);
      setLoadingProvinces(false);
    })();
  }, []);

  const emit = (patch: Partial<AddressParts>) => {
    const next: AddressParts = { ...draft, ...patch };
    next.formattedAddress = composeAddress(next);
    onChange(next);
  };

  const pickProvince = async (item: RegionItem) => {
    emit({
      provinceId: item.id, provinceName: item.name,
      cityId: "", cityName: "", districtId: "", districtName: "", villageId: "", villageName: "", postalCode: "",
    });
    setProvinceOpen(false);
    setCityOptions([]); setDistrictOptions([]); setVillageOptions([]);
    setPostalNote(""); setManualPostal(false);
    setLoadingCities(true);
    setCityOptions(await fetchCities(item.id));
    setLoadingCities(false);
    setCityOpen(true);
  };

  const pickCity = async (item: RegionItem) => {
    emit({
      cityId: item.id, cityName: item.name,
      districtId: "", districtName: "", villageId: "", villageName: "", postalCode: "",
    });
    setCityOpen(false);
    setDistrictOptions([]); setVillageOptions([]);
    setPostalNote(""); setManualPostal(false);
    setLoadingDistricts(true);
    setDistrictOptions(await fetchDistricts(item.id));
    setLoadingDistricts(false);
    setDistrictOpen(true);
  };

  const pickDistrict = async (item: RegionItem) => {
    emit({ districtId: item.id, districtName: item.name, villageId: "", villageName: "", postalCode: "" });
    setDistrictOpen(false);
    setVillageOptions([]);
    setPostalNote(""); setManualPostal(false);
    setLoadingVillages(true);
    setVillageOptions(await fetchVillages(item.id));
    setLoadingVillages(false);
    setVillageOpen(true);
  };

  const pickVillage = async (item: RegionItem) => {
    emit({ villageId: item.id, villageName: item.name, postalCode: "" });
    setVillageOpen(false);
    setLoadingPostal(true);
    setPostalNote("Mendeteksi kode pos otomatis...");
    const { code, auto } = await resolvePostalCode(item.name, draft.districtName);
    emit({ villageId: item.id, villageName: item.name, postalCode: code });
    setPostalNote(auto ? "Kode pos terdeteksi otomatis." : "Kode pos belum ditemukan, isi manual.");
    setManualPostal(!auto);
    setLoadingPostal(false);
  };

  return (
    <View style={{ gap: 10 }}>
      <FieldRow label="Negara" value="Indonesia" onPress={() => {}} locked />
      <FieldRow label="Provinsi" value={draft.provinceName} onPress={() => setProvinceOpen(true)} />
      <FieldRow label="Kota / Kabupaten" value={draft.cityName} onPress={() => setCityOpen(true)} disabled={!draft.provinceId} />
      <FieldRow label="Kecamatan" value={draft.districtName} onPress={() => setDistrictOpen(true)} disabled={!draft.cityId} />
      <FieldRow label="Desa / Kelurahan" value={draft.villageName} onPress={() => setVillageOpen(true)} disabled={!draft.districtId} />

      <View style={{ backgroundColor: C.surface, borderColor: C.border, borderWidth: 1, borderRadius: 12, paddingHorizontal: wp("4%"), paddingVertical: hp("1.6%") }}>
        <Text style={{ fontFamily: F.body, fontSize: RFValue(10), color: C.textSecondary, marginBottom: 3 }}>Kode Pos</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          {loadingPostal && <ActivityIndicator color={C.primary} size="small" />}
          <Text style={{ fontFamily: F.bodyMedium, fontSize: RFValue(14), color: draft.postalCode ? C.textPrimary : C.placeholder }}>
            {draft.postalCode || "-"}
          </Text>
        </View>
        {!!postalNote && (
          <Text style={{ fontFamily: F.body, fontSize: RFValue(10), color: C.textMuted, marginTop: 4 }}>{postalNote}</Text>
        )}
        {manualPostal && (
          <TextInput
            value={draft.postalCode}
            onChangeText={(t) => emit({ postalCode: t.replace(/[^0-9]/g, "").slice(0, 5) })}
            placeholder="Masukkan kode pos"
            placeholderTextColor={C.placeholder}
            keyboardType="numeric"
            style={{ fontFamily: F.body, fontSize: RFValue(14), color: C.textPrimary, marginTop: 8, borderTopWidth: 1, borderTopColor: C.border, paddingTop: 8 }}
          />
        )}
      </View>

      <View style={{ backgroundColor: C.surface, borderColor: C.border, borderWidth: 1, borderRadius: 12, paddingHorizontal: wp("4%"), paddingVertical: hp("1.2%") }}>
        <Text style={{ fontFamily: F.body, fontSize: RFValue(10), color: C.textSecondary, marginBottom: 4 }}>Alamat Lengkap</Text>
        <TextInput
          value={draft.addressDetail}
          onChangeText={(t) => emit({ addressDetail: t })}
          placeholder="Nama gym/lokasi, jalan, blok, RT/RW"
          placeholderTextColor={C.placeholder}
          multiline
          style={{ fontFamily: F.body, fontSize: RFValue(14), color: C.textPrimary, minHeight: hp("6%"), textAlignVertical: "top" }}
        />
      </View>

      <RegionModal visible={provinceOpen} title="Pilih Provinsi" loading={loadingProvinces} items={provinceOptions} onClose={() => setProvinceOpen(false)} onPick={pickProvince} />
      <RegionModal visible={cityOpen} title="Pilih Kota / Kabupaten" loading={loadingCities} items={cityOptions} onClose={() => setCityOpen(false)} onPick={pickCity} />
      <RegionModal visible={districtOpen} title="Pilih Kecamatan" loading={loadingDistricts} items={districtOptions} onClose={() => setDistrictOpen(false)} onPick={pickDistrict} />
      <RegionModal visible={villageOpen} title="Pilih Desa / Kelurahan" loading={loadingVillages} items={villageOptions} onClose={() => setVillageOpen(false)} onPick={pickVillage} />
    </View>
  );
}
