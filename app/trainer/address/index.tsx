// app/trainer/address/index.tsx
import React from "react";
import { useRouter } from "expo-router";
import GradientPage from "@ui/GradientPage";
import BackHeader from "@ui/BackHeader";
import AddressList from "@ui/ListAddress";
import { useTrainerLocations } from "@hooks/useTrainerLocations";

const TrainerAddressScreen = () => {
  const router = useRouter();
  const { addresses, loading, deleteAddress } = useTrainerLocations();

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
      <BackHeader title="Alamat Trainer" backTo="/trainer/profile" />
      <AddressList
        title="Address Trainer"
        role="trainer"
        loading={loading}
        initialAddresses={addresses}
        onAdd={handleAdd}
        onEdit={handleEdit}
        onDelete={handleDelete}
      />
    </GradientPage>
  );
};

export default TrainerAddressScreen;
