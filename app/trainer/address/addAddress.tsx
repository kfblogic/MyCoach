import React from "react";
import { View } from "react-native";
import HeaderActions, { useHeaderContentTop } from "@ui/BackChatHeader";
import AddressForm from "@forms/AddressForm";
import { router } from "expo-router";
import { C } from "@components/auth/AuthTokens";

const AddAddressScreen = () => {
  const headerTop = useHeaderContentTop();

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <HeaderActions backTo="back" title="Tambah Alamat" hideChat forceDark />
      <View style={{ flex: 1, paddingTop: headerTop }}>
        <AddressForm
          role="trainer"
          mode="create"
          onSubmit={() => router.replace("/trainer/address")}
          onCancel={() => router.back()}
        />
      </View>
    </View>
  );
};

export default AddAddressScreen;
