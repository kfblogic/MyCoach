import React from "react";
import { View, Text } from "react-native";

type PackageInfo = {
  id: string;
  session_count: number;
  service_category_id: string | null;
};

type Props = {
  sessionsCount: number;

  isPackagePay: boolean;
  isLoyaltyPay: boolean;

  packageInfo: PackageInfo | null;
  packageAvailable: number | null;
  serviceCategoryName?: string;

  subtotal: number;
  tax: number;
  serviceFeeApplied: number;
  total: number;
  taxPercent: number;

  pointsNeeded: number;
};

const BookingSummaryCard: React.FC<Props> = ({
  sessionsCount,
  isPackagePay,
  isLoyaltyPay,
  packageInfo,
  packageAvailable,
  serviceCategoryName,
  subtotal,
  tax,
  serviceFeeApplied,
  total,
  taxPercent,
  pointsNeeded,
}) => {
  return (
    <View className="bg-[#1B1B1B] rounded-2xl p-4 border border-[#2C2C2C] mb-6">
      <Text className="text-gray-300 text-sm mb-2">Sesi: {sessionsCount} kali</Text>

      {isPackagePay && packageInfo && (
        <View className="self-start mb-2 px-2 py-1 rounded-full bg-[#E7CA66]/15 border border-[#E7CA66]/40">
          <Text className="text-[#E7CA66] text-[10px] font-semibold">
            Sesi ini mengurangi paket {serviceCategoryName || "latihan"} · {sessionsCount} sesi
          </Text>
        </View>
      )}

      {isLoyaltyPay && pointsNeeded > 0 && (
        <View className="self-start mb-2 px-2 py-1 rounded-full bg-[#E7CA66]/15 border border-[#E7CA66]/40">
          <Text className="text-[#E7CA66] text-[10px] font-semibold">
            Dibayar penuh pakai poin {pointsNeeded.toLocaleString("id-ID")}
          </Text>
        </View>
      )}

      {isPackagePay ? (
        <>
          <Text className="text-gray-400 text-xs mb-1">
            Booking ini dibayar penuh menggunakan paket sesi yang sudah kamu beli.
          </Text>
          <Text className="text-gray-300 text-xs">
            {sessionsCount} sesi akan dipotong dari paket kategori {serviceCategoryName || "-"}.
          </Text>
          {typeof packageAvailable === "number" && sessionsCount > 0 && (
            <Text className="text-gray-400 text-[11px] mt-1">
              Perkiraan sisa paket setelah booking ini: {Math.max(packageAvailable - sessionsCount, 0)} sesi.
            </Text>
          )}
        </>
      ) : (
        <>
          <View className="flex-row justify-between mb-1">
            <Text className="text-gray-400">Subtotal</Text>
            <Text className="text-white">Rp {subtotal.toLocaleString("id-ID")}</Text>
          </View>

          <View className="flex-row justify-between mb-1">
            <Text className="text-gray-400">Tax ({taxPercent.toFixed(1)}%)</Text>
            <Text className="text-white">Rp {tax.toLocaleString("id-ID")}</Text>
          </View>

          <View className="flex-row justify-between mb-3">
            <Text className="text-gray-400">Service Fee</Text>
            <Text className="text-white">Rp {serviceFeeApplied.toLocaleString("id-ID")}</Text>
          </View>

          <View className="flex-row justify-between border-t border-[#2C2C2C] pt-3">
            <Text className="text-[#E7CA66] font-semibold text-base">
              Total {isLoyaltyPay ? "(dibayar dengan poin)" : ""}
            </Text>
            <Text className="text-[#E7CA66] font-semibold text-base">
              Rp {total.toLocaleString("id-ID")}
            </Text>
          </View>

          {isLoyaltyPay && pointsNeeded > 0 && (
            <Text className="text-gray-400 text-[11px] mt-1">
              Poin yang akan dipotong: {pointsNeeded.toLocaleString("id-ID")} poin.
            </Text>
          )}
        </>
      )}
    </View>
  );
};

export default BookingSummaryCard;
