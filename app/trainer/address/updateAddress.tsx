import React from "react";
import { ActivityIndicator, View, Text } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import HeaderActions, { useHeaderContentTop } from "@ui/BackChatHeader";
import AddressForm from "@forms/AddressForm";
import { useTrainerLocations } from "@hooks/trainer/useTrainerLocations";
import { C } from "@components/auth/AuthTokens";

const UpdateAddressScreen: React.FC = () => {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const headerTop = useHeaderContentTop();
  const { addresses, loading } = useTrainerLocations(); // addresses = locations dari Supabase

  const current = addresses.find(
    (loc: { id: any; }) => String(loc.id) === String(id)
  );

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <HeaderActions backTo="back" title="Edit Alamat" hideChat forceDark />
        <View style={{ flex: 1, paddingTop: headerTop, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator color={C.primary} />
          <Text style={{ marginTop: 8, fontSize: 12, color: C.textSecondary }}>
            Memuat alamat...
          </Text>
        </View>
      </View>
    );
  }

  if (!current) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <HeaderActions backTo="/trainer/address" title="Edit Alamat" hideChat forceDark />
        <View style={{ flex: 1, paddingTop: headerTop, alignItems: "center", justifyContent: "center", paddingHorizontal: 24 }}>
          <Text style={{ fontSize: 13, textAlign: "center", color: C.textSecondary }}>
            Alamat tidak ditemukan atau sudah dihapus.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <HeaderActions backTo="/trainer/address" title="Edit Alamat" hideChat forceDark />
      <View style={{ flex: 1, paddingTop: headerTop }}>
        <AddressForm
          mode="edit"
          role="trainer"
          initial={current.raw}
          onSubmit={() => {
            router.back();
          }}
          onCancel={() => router.back()}
        />
      </View>
    </View>
  );
};

export default UpdateAddressScreen;
