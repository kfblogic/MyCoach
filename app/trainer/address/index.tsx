// app/trainer/address/index.tsx
import React, { useCallback, useState } from "react";
import { View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import HeaderActions, { useHeaderContentTop } from "@ui/BackChatHeader";
import AddressList from "@ui/ListAddress";
import { useTrainerLocations } from "@hooks/trainer/useTrainerLocations";
import { C } from "@components/auth/AuthTokens";

const TrainerAddressScreen = () => {
  const router = useRouter();
  const headerTop = useHeaderContentTop();
  const { addresses, loading, setDefaultAddress, deleteAddress, reload } = useTrainerLocations();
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

  const handleSelectAddress = async (address: any) => {
    await setDefaultAddress(address.id);
  };

  const handleAdd = () => {
    router.push("/trainer/address/addAddress");
  };

  const handleEdit = (item: any) => {
    // item = UiAddress
    router.push({
      pathname: "/trainer/address/updateAddress",
      params: { id: item.id },
    });
  };

  const handleDelete = async (id: string) => {
    await deleteAddress(id);
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <HeaderActions backTo="/trainer/profile" title="Alamat Saya" hideChat forceDark />
      <View style={{ flex: 1, paddingTop: headerTop }}>
        <AddressList
          title="Alamat Saya"
          role="trainer"
          loading={loading}
          initialAddresses={addresses}
          onAdd={handleAdd}
          onEdit={handleEdit}
          onDelete={handleDelete}
          onSelect={handleSelectAddress}
          refreshing={refreshing}
          onRefresh={handleRefresh}
        />
      </View>
    </View>
  );
};

export default TrainerAddressScreen;
