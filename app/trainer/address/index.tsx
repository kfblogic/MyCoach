// app/trainer/address/index.tsx
import React, { useCallback } from "react";
import { useFocusEffect, useRouter } from "expo-router";
import GradientPage from "@ui/GradientPage";
import BackHeader from "@ui/BackHeader";
import AddressList from "@ui/ListAddress";
import { useTrainerLocations } from "@hooks/trainer/useTrainerLocations";

const TrainerAddressScreen = () => {
  const router = useRouter();
  const { addresses, loading, setDefaultAddress, deleteAddress, reload } = useTrainerLocations();

  useFocusEffect(
    useCallback(() => {
      reload?.();
    }, [reload])
  );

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
    <GradientPage>
      <BackHeader title="Alamat Saya" backTo="/trainer/profile" />
      <AddressList
        title="Address Trainer"
        role="trainer"
        loading={loading}
        initialAddresses={addresses}
        onAdd={handleAdd}
        onEdit={handleEdit}
        onDelete={handleDelete}
        onSelect={handleSelectAddress}
      />
    </GradientPage>
  );
};

export default TrainerAddressScreen;
