// app/customer/address/updateAddress.tsx
// Route ini juga sebelumnya dirujuk tapi tidak ada (link mati dari ListAddress).
import React, { useMemo } from "react";
import { ActivityIndicator } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import GradientPage from "@ui/GradientPage";
import BackHeader from "@ui/BackHeader";
import AddressForm from "@forms/AddressForm";
import { useCustomerLocations } from "@hooks/customer/useCustomerLocations";

export default function CustomerUpdateAddressScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { addresses, loading } = useCustomerLocations();

  const initial = useMemo(
    () => addresses.find((a) => String(a.id) === String(id))?.raw,
    [addresses, id]
  );

  return (
    <GradientPage>
      <BackHeader title="Edit Alamat" backTo="back" />
      {loading && !initial ? (
        <ActivityIndicator color="#E7CA66" style={{ marginTop: 40 }} />
      ) : (
        <AddressForm
          role="customer"
          mode="edit"
          initial={initial ?? {}}
          onSubmit={() => router.replace("/customer/address")}
          onCancel={() => router.back()}
        />
      )}
    </GradientPage>
  );
}
