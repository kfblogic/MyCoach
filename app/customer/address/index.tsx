import React from "react";
import GradientPage from "@ui/GradientPage";
import BackHeader from "@ui/BackHeader";
import AddressList from "@ui/ListAddress";
import { router } from "expo-router";

const CustomerAddressScreen = () => {
  const handleSelectAddress = (address: any) => {
    const isFar =
      address.address.toLowerCase().includes("jakarta") || false; // contoh logika jarak

    router.push({
      pathname: "/customer/booking",
      params: {
        selectedName: address.name,
        selectedPhone: address.phone,
        selectedAddress: address.address,
        isFar: String(isFar),
      },
    });
  };

  return (
    <GradientPage>
      <BackHeader title="Alamat Saya" backTo="/customer/profile" />
      <AddressList
        title="Pilih Alamat"
        initialAddresses={[
          {
            id: 1,
            name: "Abraar Rizqi",
            phone: "081234567890",
            address: "Jl. Mawar No. 21, Bandung, Jawa Barat",
            isDefault: true,
          },
          {
            id: 2,
            name: "Rina Setiawan",
            phone: "082145678912",
            address: "Jl. Pelita Raya No. 5, Jakarta Selatan",
          },
        ]}
        onAdd={() => router.push("/customer/address/addAddress")}
        onEdit={(item) =>
          router.push({
            pathname: "/customer/address/updateAddress",
            params: { id: item.id, name: item.name },
          })
        }
        onDelete={(id) => console.log("Hapus alamat ID:", id)}
        onSelect={(item: any) => handleSelectAddress(item)}
        role="customer"
      />
    </GradientPage>
  );
};

export default CustomerAddressScreen;
