// app/customer/address/updateAddress.tsx — form yang sama dengan Add Address,
// mode edit (Figma_Customer/Profile/Saved Address-1.png).
import React, { useMemo } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import CustomerAddressForm from "@components/customer/CustomerAddressForm";
import { CategoryLoader } from "@ui/CategoryLoader";
import { useCustomerLocations } from "@hooks/customer/useCustomerLocations";
import { C } from "@components/auth/AuthTokens";

export default function CustomerUpdateAddressScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { addresses, loading } = useCustomerLocations();

  const initial = useMemo(
    () => addresses.find((a) => String(a.id) === String(id))?.raw,
    [addresses, id]
  );

  if (loading && !initial) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, alignItems: "center", justifyContent: "center" }}>
        <CategoryLoader size={150} label="Memuat alamat…" />
      </View>
    );
  }

  return <CustomerAddressForm mode="edit" initial={initial ?? {}} onDone={() => router.back()} />;
}
