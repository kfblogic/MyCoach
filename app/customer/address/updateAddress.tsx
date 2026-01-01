import React from "react";
import { ActivityIndicator, View, Text } from "react-native";
import GradientPage from "@ui/GradientPage";
import BackHeader from "@ui/BackHeader";
import AddressForm from "@forms/AddressForm";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCustomerLocations } from "@hooks/customer/useCustomerLocations";

const UpdateAddressScreen = () => {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { addresses, loading } = useCustomerLocations();

  const current = addresses.find((a) => String(a.id) === String(id));

  if (loading) {
    return (
      <GradientPage>
        <BackHeader title="Update Address" backTo="/customer/address" />
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color="#E7CA66" />
          <Text className="mt-2 text-xs text-neutral-400">
            Memuat alamat...
          </Text>
        </View>
      </GradientPage>
    );
  }

  if (!current) {
    return (
      <GradientPage>
        <BackHeader title="Update Address" backTo="/customer/address" />
        <View className="flex-1 items-center justify-center px-6">
          <Text className="text-sm text-neutral-300 text-center">
            Alamat tidak ditemukan atau sudah dihapus.
          </Text>
        </View>
      </GradientPage>
    );
  }

  return (
    <GradientPage>
      <BackHeader title="Update Address" backTo="/customer/address" />
      <AddressForm
        role="customer"
        mode="edit"
        initial={current.raw}
        onSubmit={() => router.back()}
        onCancel={() => router.back()}
      />
    </GradientPage>
  );
};

export default UpdateAddressScreen;
