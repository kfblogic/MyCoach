import React from "react";
import GradientPage from "@ui/GradientPage";
import BackHeader from "@ui/BackHeader";
import AddressForm from "@forms/AddressForm";
import { router } from "expo-router";

const AddAddressScreen = () => {
  return (
    <GradientPage>
      <BackHeader title="Add Address" backTo="/customer/address" />
      <AddressForm
        role="customer"
        mode="create"
        onSubmit={() => router.replace("/customer/address")}
        onCancel={() => router.back()}
      />
    </GradientPage>
  );
};

export default AddAddressScreen;
