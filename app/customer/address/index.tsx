import React, { useCallback } from "react";
import GradientPage from "@ui/GradientPage";
import BackHeader from "@ui/BackHeader";
import AddressList from "@ui/ListAddress";
import { router, useFocusEffect } from "expo-router";
import { useCustomerLocations } from "@hooks/customer/useCustomerLocations";

const CustomerAddressScreen = () => {
  const { addresses, loading, setDefaultAddress, deleteAddress, reload } =
    useCustomerLocations();

  useFocusEffect(
      useCallback(() => {
        reload?.();
      }, [reload])
    );

  const handleSelectAddress = async (address: any) => {
    // set sebagai default
    await setDefaultAddress(address.id);

    // (opsional) hitung isFar beneran di sini kalau mau, sekarang simple dulu:
    // const isFar = false;

    // router.push({
    //   pathname: "/customer/booking",
    //   params: {
    //     selectedName: address.name,
    //     selectedPhone: address.phone,
    //     selectedAddress: address.address,
    //     isFar: String(isFar),
    //   },
    // });
  };

  return (
    <GradientPage>
      <BackHeader title="Alamat Saya" backTo="/customer/profile" />
      <AddressList
        title="Pilih Alamat"
        role="customer"
        loading={loading}
        initialAddresses={addresses}
        onAdd={() => router.push("/customer/address/addAddress")}
        onEdit={(item) =>
          router.push({
            pathname: "/customer/address/updateAddress",
            params: { id: item.id },
          })
        }
        onDelete={(id) => deleteAddress(String(id))}
        onSelect={handleSelectAddress}
      />
    </GradientPage>
  );
};

export default CustomerAddressScreen;
