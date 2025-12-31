import React from "react";
import { View, Text, TouchableOpacity } from "react-native";

export type PayMode = "online" | "package" | "loyalty";

type Props = {
  payMode: PayMode;
  onChange: (mode: PayMode) => void;

  canUsePackage: boolean;
  canUseLoyalty: boolean;

  packageAvailable: number | null;
  sessionsCount: number;

  loyaltyPoints: number | null;
  pointsNeeded: number;
};

const PaymentMethodSelector: React.FC<Props> = ({
  payMode,
  onChange,
  canUsePackage,
  canUseLoyalty,
  packageAvailable,
  sessionsCount,
  loyaltyPoints,
  pointsNeeded,
}) => {
  return (
    <View className="bg-[#1B1B1B] rounded-2xl p-4 border border-[#2C2C2C] mb-6">
      <Text className="text-[#E7CA66] font-semibold mb-2">Metode Pembayaran</Text>

      <TouchableOpacity
        onPress={() => onChange("online")}
        className={`flex-row items-center justify-between mb-3 p-3 rounded-xl border ${
          payMode === "online" ? "border-[#E7CA66] bg-[#E7CA66]/10" : "border-[#2C2C2C]"
        }`}
      >
        <View>
          <Text className="text-white font-semibold text-sm">Bayar Online</Text>
          <Text className="text-gray-400 text-xs mt-1">QRIS / metode online. Ada pajak & service fee.</Text>
        </View>
        <View
          className={`w-5 h-5 rounded-full border items-center justify-center ${
            payMode === "online" ? "border-[#E7CA66]" : "border-gray-500"
          }`}
        >
          {payMode === "online" && <View className="w-3 h-3 rounded-full bg-[#E7CA66]" />}
        </View>
      </TouchableOpacity>

      <TouchableOpacity
        disabled={!canUsePackage}
        onPress={() => onChange("package")}
        className={`flex-row items-center justify-between mb-3 p-3 rounded-xl border ${
          payMode === "package" ? "border-[#E7CA66] bg-[#E7CA66]/10" : "border-[#2C2C2C]"
        } ${!canUsePackage ? "opacity-40" : ""}`}
      >
        <View>
          <Text className="text-white font-semibold text-sm">Bayar dengan Paket Sesi</Text>
          <Text className="text-gray-400 text-xs mt-1">Sisa paket kategori ini: {packageAvailable ?? 0} sesi.</Text>

          {typeof packageAvailable === "number" && sessionsCount > 0 && (
            <Text className="text-gray-500 text-[11px] mt-1">Booking ini butuh {sessionsCount} sesi.</Text>
          )}

          {sessionsCount === 0 && (
            <Text className="text-gray-500 text-[11px] mt-1">
              ⚠️ Silakan pilih jadwal dulu sebelum konfirmasi pembayaran.
            </Text>
          )}
        </View>

        <View
          className={`w-5 h-5 rounded-full border items-center justify-center ${
            payMode === "package" ? "border-[#E7CA66]" : "border-gray-500"
          }`}
        >
          {payMode === "package" && <View className="w-3 h-3 rounded-full bg-[#E7CA66]" />}
        </View>
      </TouchableOpacity>

      <TouchableOpacity
        disabled={!canUseLoyalty}
        onPress={() => {}}
        className={`flex-row items-center justify-between p-3 rounded-xl border ${
          payMode === "loyalty" ? "border-[#E7CA66] bg-[#E7CA66]/10" : "border-[#2C2C2C]"
        } ${!canUseLoyalty ? "opacity-40" : ""}`}
      >
        <View>
          <Text className="text-white font-semibold text-sm">Bayar pakai Poin</Text>
          <Text className="text-gray-400 text-xs mt-1">(Akan hadir segera — untuk sekarang belum bisa dipakai)</Text>
          <Text className="text-gray-500 text-[11px] mt-1">
            Poin kamu: {loyaltyPoints ?? 0} · Butuh: {pointsNeeded ?? 0} poin.
          </Text>
        </View>

        <View
          className={`w-5 h-5 rounded-full border items-center justify-center ${
            payMode === "loyalty" ? "border-[#E7CA66]" : "border-gray-500"
          }`}
        >
          {payMode === "loyalty" && <View className="w-3 h-3 rounded-full bg-[#E7CA66]" />}
        </View>
      </TouchableOpacity>
    </View>
  );
};

export default PaymentMethodSelector;
