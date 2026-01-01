import React from "react";
import { View, Text } from "react-native";

type Props = {
  sessionsCount: number;
  isPackagePay: boolean;
  isLoyaltyPay: boolean;
  serviceCategoryName?: string;
  packageAvailable: number | null;

  subtotal: number;
  taxRate: number;
  tax: number;
  serviceFeeApplied: number;
  total: number;

  pointsNeeded: number;
};

export const PaymentSummaryCard: React.FC<Props> = ({
  sessionsCount,
  isPackagePay,
  isLoyaltyPay,
  serviceCategoryName,
  packageAvailable,
  subtotal,
  taxRate,
  tax,
  serviceFeeApplied,
  total,
  pointsNeeded,
}) => {
  return (
    <View className="bg-[#1B1B1B] rounded-2xl p-4 border border-[#2C2C2C] mb-6">
      <Text className="text-gray-300 text-sm mb-2">Sesi: {sessionsCount} kali</Text>

      {isPackagePay ? (
        <>
          <View className="self-start mb-2 px-2 py-1 rounded-full bg-[#E7CA66]/15 border border-[#E7CA66]/40">
            <Text className="text-[#E7CA66] text-[10px] font-semibold">
              Menggunakan paket {serviceCategoryName || "latihan"} · {sessionsCount} sesi
            </Text>
          </View>

          <Text className="text-gray-400 text-xs mb-1">
            Booking ini dibayar penuh menggunakan paket sesi.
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
          {isLoyaltyPay && pointsNeeded > 0 && (
            <View className="self-start mb-2 px-2 py-1 rounded-full bg-[#E7CA66]/15 border border-[#E7CA66]/40">
              <Text className="text-[#E7CA66] text-[10px] font-semibold">
                Dibayar dengan poin loyalty ({pointsNeeded.toLocaleString("id-ID")} poin)
              </Text>
            </View>
          )}

          <View className="flex-row justify-between mb-1">
            <Text className="text-gray-400">Subtotal</Text>
            <Text className="text-white">Rp {subtotal.toLocaleString("id-ID")}</Text>
          </View>

          <View className="flex-row justify-between mb-1">
            <Text className="text-gray-400">Tax ({taxRate.toFixed(1)}%)</Text>
            <Text className="text-white">Rp {tax.toLocaleString("id-ID")}</Text>
          </View>

          <View className="flex-row justify-between mb-3">
            <Text className="text-gray-400">Service Fee</Text>
            <Text className="text-white">Rp {serviceFeeApplied.toLocaleString("id-ID")}</Text>
          </View>

          <View className="flex-row justify-between border-t border-[#2C2C2C] pt-3">
            <Text className="text-[#E7CA66] font-semibold text-base">
              Total {isLoyaltyPay ? "(poin)" : ""}
            </Text>
            <Text className="text-[#E7CA66] font-semibold text-base">
              Rp {total.toLocaleString("id-ID")}
            </Text>
          </View>
        </>
      )}
    </View>
  );
};

export default PaymentSummaryCard;