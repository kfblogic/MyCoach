import React from "react";
import GradientPage from "@ui/GradientPage";
import BackHeader from "@ui/BackHeader";
import AddressForm from "@forms/AddressForm";
import { router } from "expo-router";

const UpdateAddressScreen = () => {
  return (
    <GradientPage>
      <BackHeader title="Update Address" backTo="/customer/address" />
      <AddressForm
        mode="update"
        initialData={{
          name: "Coach Riko",
          phone: "081234567890",
          country: "Indonesia",
          province: "Jawa Barat",
          city: "Bandung",
          address: "Jl. Kebugaran No. 12, Bandung",
          latitude: -6.9175,
          longitude: 107.6191,
        }}
        onSubmit={(data) => alert(JSON.stringify(data, null, 2))}
        onCancel={() => router.push("/customer/address")}
      />
    </GradientPage>
  );
};

export default UpdateAddressScreen;
