import React from "react";
import GradientPage from "@ui/GradientPage";
import BackHeader from "@ui/BackHeader";
import AddressForm from "@forms/AddressForm";
import { router } from "expo-router";

const AddAddressScreen = () => {
  return (
    <GradientPage>
      <BackHeader title="Add Address" backTo="/trainer/profile/address" />
      <AddressForm
        mode="create"
        onSubmit={(data) => alert(JSON.stringify(data, null, 2))}
        onCancel={() => router.push("/trainer/address")}
      />
    </GradientPage>
  );
};

export default AddAddressScreen;
