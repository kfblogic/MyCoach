// app/customer/address/index.tsx — Figma_Customer/Home/Choose Address.png
// Memilih alamat = menetapkan lokasi latihan aktif. Semua fitur lain (pencarian
// coach, slot booking, checkout) membaca lokasi aktif itu, jadi alamat tersimpan
// dan "pakai lokasi sekarang" bermuara ke satu sumber.
import React, { useCallback, useState } from "react";
import { View, Text, ScrollView, TouchableOpacity, RefreshControl, Modal } from "react-native";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import * as Location from "expo-location";

import HeaderActions, { useHeaderContentTop } from "@ui/BackChatHeader";
import { showAppAlert } from "@ui/AppAlert";
import { CategoryLoader } from "@ui/CategoryLoader";
import { useCustomerLocations, type UiAddress } from "@hooks/customer/useCustomerLocations";
import { setWorkoutLocation } from "@hooks/customer/useWorkoutLocation";
import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import { heightPercentageToDP as hp } from "react-native-responsive-screen";
import { svgIcon } from "@lib/icons";
import DirectionSvg from "@icons/direction.svg";
import FlagSvg from "@icons/flag.svg";
import MoreSvg from "@icons/more.svg";
import AddSvg from "@icons/add.svg";
import BookmarkSvg from "@icons/bookmark.svg";

const CurrentLocationIcon = svgIcon(DirectionSvg);
const NoteIcon = svgIcon(FlagSvg);
const MoreIcon = svgIcon(MoreSvg);
const AddIcon = svgIcon(AddSvg);
const BookmarkIcon = svgIcon(BookmarkSvg);

const H_PAD = cw(4.3);

export default function CustomerAddressScreen() {
  const router = useRouter();
  const headerTop = useHeaderContentTop();
  // Dua pintu masuk ke daftar alamat yang sama:
  //  - Home / checkout  -> "Choose Address": memilih = menetapkan lokasi latihan aktif.
  //  - Profile          -> "Saved Address" (Figma_Customer/Profile/Saved Address.png):
  //    murni kelola alamat, tanpa tombol "Use Current Location", tap kartu = edit.
  const { manage } = useLocalSearchParams<{ manage?: string }>();
  const isManage = manage === "1";
  const { addresses, loading, reload, deleteAddress, setDefaultAddress } = useCustomerLocations();

  const [refreshing, setRefreshing] = useState(false);
  const [locating, setLocating] = useState(false);
  const [menuFor, setMenuFor] = useState<UiAddress | null>(null);

  useFocusEffect(
    useCallback(() => {
      reload?.();
    }, [reload])
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await reload?.();
    } finally {
      setRefreshing(false);
    }
  };

  const handleSelect = async (address: UiAddress) => {
    if (isManage) {
      router.push({ pathname: "/customer/address/updateAddress", params: { id: String(address.id) } });
      return;
    }
    const raw: any = address.raw ?? {};
    if (typeof raw.latitude !== "number" || typeof raw.longitude !== "number") {
      showAppAlert({
        type: "warning",
        title: "Koordinat belum ada",
        message: "Alamat ini belum punya titik peta. Edit alamatnya dulu untuk menentukan lokasi.",
      });
      return;
    }

    await setDefaultAddress(String(address.id));
    await setWorkoutLocation({
      id: String(address.id),
      placeName: address.name,
      fullAddress: address.address,
      latitude: raw.latitude,
      longitude: raw.longitude,
      note: raw.note ?? undefined,
      isManual: false,
    });
    router.back();
  };

  const useCurrentLocation = async () => {
    try {
      setLocating(true);
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) {
        showAppAlert({
          type: "warning",
          title: "Izin lokasi diperlukan",
          message: "Izinkan akses lokasi untuk memakai posisi saat ini.",
        });
        return;
      }

      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const [place] = await Location.reverseGeocodeAsync({
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
      }).catch(() => [] as any[]);

      const label = [place?.name, place?.street, place?.district, place?.city]
        .filter(Boolean)
        .join(", ");

      await setWorkoutLocation({
        id: "current",
        placeName: place?.name || "Current Location",
        fullAddress: label || `${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`,
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
        isManual: true,
      });
      router.back();
    } catch {
      showAppAlert({ type: "error", title: "Gagal", message: "Tidak bisa membaca lokasi saat ini." });
    } finally {
      setLocating(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <HeaderActions backTo="back" title={isManage ? "Saved Address" : "Choose Address"} forceDark hideChat />

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: H_PAD, paddingTop: headerTop, paddingBottom: hp("6%") }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={C.primary} colors={[C.primary]} />
        }
      >
        {isManage ? null : (
          <TouchableOpacity
            activeOpacity={0.85}
            disabled={locating}
            onPress={useCurrentLocation}
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: cw(2.4),
              backgroundColor: locating ? C.primaryHover : C.primary,
              borderRadius: cw(3.2),
              paddingVertical: cw(3.6),
            }}
          >
            <CurrentLocationIcon size={cw(4.6)} color={C.bg} />
            <Text style={{ fontFamily: F.bodyMedium, fontSize: cw(3.9), color: C.bg }}>
              {locating ? "Mencari lokasi…" : "Use Current Location"}
            </Text>
          </TouchableOpacity>
        )}

        {loading && addresses.length === 0 ? (
          <View style={{ paddingVertical: hp("6%") }}>
            <CategoryLoader size={150} label="Memuat alamat…" />
          </View>
        ) : addresses.length === 0 ? (
          // Tanpa ini layarnya hanya hitam kosong di bawah judul, dan tidak ada
          // cara membedakan "belum punya alamat" dari "gagal memuat".
          <View style={{ alignItems: "center", paddingVertical: hp("6%"), gap: cw(2) }}>
            <BookmarkIcon size={cw(9)} color={C.textMuted} />
            <Text
              style={{ fontFamily: F.bodyMedium, fontSize: cw(3.9), color: C.textSecondary }}
            >
              Belum ada alamat tersimpan
            </Text>
            <Text
              style={{
                fontFamily: F.body,
                fontSize: cw(3.3),
                color: C.textMuted,
                textAlign: "center",
                lineHeight: cw(5),
                maxWidth: cw(70),
              }}
            >
              Tambahkan alamat supaya tidak perlu mengisinya lagi setiap memesan.
            </Text>
          </View>
        ) : (
          addresses.map((address) => {
            const note = (address.raw as any)?.note as string | undefined;
            return (
              <TouchableOpacity
                key={address.id}
                activeOpacity={0.85}
                onPress={() => handleSelect(address)}
                style={{
                  backgroundColor: C.surface,
                  borderRadius: cw(3.2),
                  padding: cw(3.6),
                  marginTop: hp("1.6%"),
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <BookmarkIcon size={cw(4.2)} color={C.primary} />
                  <Text
                    numberOfLines={1}
                    style={{ flex: 1, fontFamily: F.bodyMedium, fontSize: cw(4.2), color: C.textPrimary, marginLeft: cw(2.2) }}
                  >
                    {address.name}
                  </Text>
                  <TouchableOpacity
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    onPress={() => setMenuFor(address)}
                  >
                    <MoreIcon size={cw(4.4)} color={C.textSecondary} />
                  </TouchableOpacity>
                </View>

                <Text
                  style={{
                    fontFamily: F.body,
                    fontSize: cw(3.4),
                    color: C.textSecondary,
                    lineHeight: cw(5),
                    marginTop: cw(1.6),
                  }}
                >
                  {address.address}
                </Text>

                {note ? (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: cw(1.8), marginTop: cw(1.6) }}>
                    <NoteIcon size={cw(3.6)} color={C.textMuted} />
                    <Text style={{ fontFamily: F.body, fontSize: cw(3.2), color: C.textMuted }}>{note}</Text>
                  </View>
                ) : null}
              </TouchableOpacity>
            );
          })
        )}

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => router.push("/customer/address/addAddress")}
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: cw(2.4),
            borderWidth: 1,
            borderColor: C.primary,
            borderRadius: cw(3.2),
            paddingVertical: cw(3.6),
            marginTop: hp("2%"),
          }}
        >
          <AddIcon size={cw(4.4)} color={C.primary} />
          <Text style={{ fontFamily: F.bodyMedium, fontSize: cw(3.9), color: C.primary }}>Add Address</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Menu "..." per alamat */}
      <Modal visible={!!menuFor} transparent animationType="fade" onRequestClose={() => setMenuFor(null)}>
        <TouchableOpacity
          style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" }}
          activeOpacity={1}
          onPress={() => setMenuFor(null)}
        >
          <View
            style={{
              backgroundColor: C.surface,
              borderTopLeftRadius: cw(5),
              borderTopRightRadius: cw(5),
              paddingVertical: cw(3),
              paddingBottom: cw(7),
            }}
          >
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => {
                const target = menuFor;
                setMenuFor(null);
                if (target) router.push({ pathname: "/customer/address/updateAddress", params: { id: String(target.id) } });
              }}
              style={{ paddingVertical: cw(3.6), paddingHorizontal: cw(5) }}
            >
              <Text style={{ fontFamily: F.body, fontSize: cw(3.8), color: C.textPrimary }}>Edit Address</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={async () => {
                const target = menuFor;
                setMenuFor(null);
                if (target) await setDefaultAddress(String(target.id));
              }}
              style={{ paddingVertical: cw(3.6), paddingHorizontal: cw(5) }}
            >
              <Text style={{ fontFamily: F.body, fontSize: cw(3.8), color: C.textPrimary }}>Set as Default</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => {
                const target = menuFor;
                setMenuFor(null);
                if (!target) return;
                showAppAlert({
                  type: "warning",
                  title: "Hapus Alamat",
                  message: `Hapus "${target.name}" dari daftar alamat?`,
                  actions: [
                    { label: "Batal", style: "cancel" },
                    {
                      label: "Hapus",
                      style: "destructive",
                      onPress: () => void deleteAddress(String(target.id)),
                    },
                  ],
                });
              }}
              style={{ paddingVertical: cw(3.6), paddingHorizontal: cw(5) }}
            >
              <Text style={{ fontFamily: F.body, fontSize: cw(3.8), color: C.error }}>Delete Address</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}
