import React from "react";
import GradientPage from "@ui/GradientPage";
import BackHeader from "@ui/BackHeader";
import AddressForm from "@forms/AddressForm";
import { router } from "expo-router";

const AddAddressScreen = () => {
  return (
    <GradientPage>
      <BackHeader
        title="Add Address"
        backTo="/trainer/address"
      />
      <AddressForm
        role="trainer"
        mode="create"
        onSubmit={() => router.replace("/trainer/address")}
        onCancel={() => router.back()}
      />
    </GradientPage>
  );
};

export default AddAddressScreen;
