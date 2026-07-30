// app/customer/address/index.tsx — Figma_Customer/Profile/Saved Address.png
// Route ini sebelumnya DIRUJUK tapi tidak pernah ada (link mati dari
// addAddress.tsx dan ListAddress). Sekarang dibangun di atas hook
// useCustomerLocations yang sudah lengkap tapi selama ini tidak dipakai siapa pun.
import React, { useCallback, useState } from "react";
import { useFocusEffect, useRouter } from "expo-router";
import GradientPage from "@ui/GradientPage";
import BackHeader from "@ui/BackHeader";
import AddressList from "@ui/ListAddress";
import { showAppAlert } from "@ui/AppAlert";
import { useCustomerLocations, type UiAddress } from "@hooks/customer/useCustomerLocations";
import { setWorkoutLocation } from "@hooks/customer/useWorkoutLocation";

export default function CustomerAddressScreen() {
  const router = useRouter();
  const { addresses, loading, reload, deleteAddress, setDefaultAddress } = useCustomerLocations();
  const [refreshing, setRefreshing] = useState(false);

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

  // Memilih alamat = menjadikannya lokasi latihan aktif. Semua fitur lain
  // (pencarian coach, slot booking, checkout) membaca lokasi aktif itu, jadi
  // alamat tersimpan dan "pilih titik langsung" bermuara ke satu sumber.
  const handleSelect = async (address: UiAddress) => {
    const raw: any = address.raw ?? {};
    if (typeof raw.latitude !== "number" || typeof raw.longitude !== "number") {
      showAppAlert({
        type: "warning",
        title: "Koordinat belum ada",
        message: "Alamat ini belum punya titik peta. Edit alamatnya dulu untuk menentukan lokasi.",
      });
      return;
    }
    await setDefaultAddress(address.id as string);
    await setWorkoutLocation({
      id: String(address.id),
      placeName: address.name,
      fullAddress: address.address,
      latitude: raw.latitude,
      longitude: raw.longitude,
      isManual: false,
    });
    showAppAlert({
      type: "success",
      title: "Lokasi latihan diperbarui",
      message: `${address.name} dipakai sebagai lokasi latihan.`,
    });
  };

  return (
    <GradientPage>
      <BackHeader title="Saved Address" backTo="back" />
      <AddressList
        title="Saved Address"
        role="customer"
        loading={loading}
        initialAddresses={addresses}
        refreshing={refreshing}
        onRefresh={handleRefresh}
        onAdd={() => router.push("/customer/address/addAddress")}
        onEdit={(item) => router.push({ pathname: "/customer/address/updateAddress", params: { id: String(item.id) } })}
        onDelete={(id) => deleteAddress(id as string)}
        onSelect={handleSelect}
      />
    </GradientPage>
  );
}
