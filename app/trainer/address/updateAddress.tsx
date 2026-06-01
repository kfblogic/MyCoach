import React from "react";
import { ActivityIndicator, View, Text } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import GradientPage from "@ui/GradientPage";
import BackHeader from "@ui/BackHeader";
import AddressForm from "@forms/AddressForm";
import { useTrainerLocations } from "@hooks/trainer/useTrainerLocations";
import { useTheme } from "@hooks/useTheme";

const UpdateAddressScreen: React.FC = () => {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const { addresses, loading } = useTrainerLocations(); // addresses = locations dari Supabase

  const current = addresses.find(
    (loc: { id: any; }) => String(loc.id) === String(id)
  );

  if (loading) {
    return (
      <GradientPage>
        <BackHeader title="Update Address" backTo="/trainer/address" />
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color="#E7CA66" />
          <Text className="mt-2 text-xs" style={{ color: colors.subtext }}>
            Memuat alamat...
          </Text>
        </View>
      </GradientPage>
    );
  }

  if (!current) {
    return (
      <GradientPage>
        <BackHeader title="Update Address" backTo="/trainer/address" />
        <View className="flex-1 items-center justify-center px-6">
          <Text className="text-sm text-center" style={{ color: colors.subtext }}>
            Alamat tidak ditemukan atau sudah dihapus.
          </Text>
        </View>
      </GradientPage>
    );
  }

  return (
    <GradientPage>
      <BackHeader title="Update Address" backTo="/trainer/address" />

      <AddressForm
        mode="edit"
        role="trainer"
        initial={current.raw}
        onSubmit={() => {
          router.back();
        }}
        onCancel={() => router.back()}
      />
    </GradientPage>
  );
};

export default UpdateAddressScreen;
