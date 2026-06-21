import React from "react";
import { View, Text, TouchableOpacity, TextInput } from "react-native";
import { router } from "expo-router";
import { formatRupiah, formatRupiahInput, rupiahInputToNumber } from "@lib/formatRupiah";
import { useTheme } from "@hooks/useTheme";

export type SessionPackage = { sessions: number; price: number };

const PACKAGE_OPTIONS = [5, 10, 15, 20, 30] as const;

type Props = {
  selectedCategoryId: string | null;
  perSessionPrice: number | null;

  enabled: boolean;
  onToggleEnabled: () => void;

  selectedCounts: number[];
  onToggleCount: (sessions: number) => void;

  priceInputs: Record<number, string>;
  onChangePrice: (sessions: number, text: string) => void;

  disabled?: boolean;
};

export default function PackageSessionsSection(props: Props) {
  const {
    selectedCategoryId,
    perSessionPrice,
    enabled,
    onToggleEnabled,
    selectedCounts,
    onToggleCount,
    priceInputs,
    onChangePrice,
    disabled,
  } = props;
  const { theme, colors } = useTheme();
  const textClass = theme === "light" ? "text-[#0a0a0a]" : "text-white";

  const canEnable = !!selectedCategoryId && !disabled;

  return (
    <View>
      <Text className="text-[#E7CA66] mt-6 mb-2 font-semibold text-lg">Paket Sesi</Text>

      <TouchableOpacity
        onPress={onToggleEnabled}
        activeOpacity={0.9}
        className="px-4 py-3 rounded-xl flex-row justify-between items-center border"
        style={{ opacity: canEnable ? 1 : 0.45, backgroundColor: colors.input, borderColor: colors.border }}
      >
        <View style={{ flex: 1, paddingRight: 10 }}>
          <Text className={`${textClass} font-semibold`}>Aktifkan paket sesi</Text>
          <Text className="text-[11px] mt-0.5" style={{ color: colors.subtext }}>
            {selectedCategoryId ? "Tawarkan harga paket (5, 10, 15, 20, 30 sesi)" : "Pilih kategori dulu supaya bisa aktif."}
          </Text>
        </View>

        <View
          className={`w-[52px] h-[28px] rounded-full p-1 border ${
            enabled ? "bg-[#E7CA66] border-[#E7CA66]" : "bg-white/10 border-white/15"
          }`}
        >
          <View className={`w-[20px] h-[20px] rounded-full ${enabled ? "bg-black ml-auto" : "bg-white/60"}`} />
        </View>
      </TouchableOpacity>

      {enabled && (
        <View className="mt-3 rounded-2xl border p-4" style={{ backgroundColor: colors.input, borderColor: colors.border }}>
          <View className="flex-row items-start justify-between">
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text className="text-[#E7CA66] font-semibold">Harga per sesi (acuan)</Text>
              <Text className="text-[11px] mt-0.5 leading-4" style={{ color: colors.subtext }}>
                Maksimal harga paket = jumlah sesi × harga per sesi layanan kamu.
              </Text>
            </View>

            <View className="items-end">
              <Text className="text-[#E7CA66] font-bold text-[15px]">
                {perSessionPrice ? formatRupiah(perSessionPrice) : "-"}
              </Text>
              <TouchableOpacity
                onPress={() => router.push("/trainer/specializations")}
                className="mt-1 px-3 py-1.5 rounded-full border border-[#E7CA66]/30 bg-white/5"
                  activeOpacity={0.9}
                  style={{ backgroundColor: colors.surfaceMuted }}
              >
                <Text className="text-[#E7CA66] text-[10px] font-semibold">Atur di Category Trainer</Text>
              </TouchableOpacity>
            </View>
          </View>

          {!perSessionPrice ? (
            <View className="mt-3 p-3 rounded-xl border border-[#E7CA66]/25 bg-[#E7CA66]/10">
              <Text className="text-[#E7CA66] text-[11px] leading-4">
                Harga per sesi untuk kategori ini belum tersedia. Isi harga per sesi di{" "}
                <Text className="font-bold text-[#E7CA66]">Category Trainer</Text>.
              </Text>
            </View>
          ) : (
            <>
              <Text className="text-[#E7CA66] font-semibold mt-4 mb-2">Pilih Paket</Text>

              <View className="flex-row flex-wrap gap-2">
                {PACKAGE_OPTIONS.map((count) => {
                  const active = selectedCounts.includes(count);
                  return (
                    <TouchableOpacity
                      key={count}
                      onPress={() => onToggleCount(count)}
                      activeOpacity={0.9}
                      className="px-4 py-2 rounded-full border"
                      style={{
                        backgroundColor: active ? "#E7CA66" : colors.surfaceMuted,
                        borderColor: active ? "#E7CA66" : colors.border,
                      }}
                    >
                      <Text className={`font-bold ${active ? "text-black" : "text-[#E7CA66]"}`}>{count} sesi</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {selectedCounts.length > 0 && (
                <View className="mt-4">
                  <Text className="text-[11px] mb-2" style={{ color: colors.subtext }}>
                    Masukkan harga total per paket (boleh lebih murah, tidak boleh lebih mahal).
                  </Text>

                  <View className="gap-3">
                    {selectedCounts.map((sessions) => {
                      const max = sessions * (perSessionPrice || 0);
                      const v = priceInputs[sessions] || "";

                      return (
                        <View key={`pkg-${sessions}`} className="rounded-2xl border p-3" style={{ backgroundColor: colors.surfaceMuted, borderColor: colors.border }}>
                          <View className="flex-row justify-between items-center">
                            <View>
                              <Text className="text-[#E7CA66] font-bold">Paket {sessions} sesi</Text>
                              <Text className="text-[10px] mt-0.5" style={{ color: colors.subtext }}>Maks: {formatRupiah(max)}</Text>
                            </View>

                            <TouchableOpacity
                              onPress={() => onChangePrice(sessions, formatRupiahInput(String(max)))}
                              className="px-3 py-1.5 rounded-full border border-[#E7CA66]/25 bg-white/5"
                              activeOpacity={0.9}
                            >
                              <Text className="text-[#E7CA66] text-[10px] font-semibold">Set max</Text>
                            </TouchableOpacity>
                          </View>

                          <View className="mt-2 flex-row items-center">
                            <Text className="mr-2 text-[12px]" style={{ color: colors.subtext }}>Harga:</Text>
                            <TextInput
                              value={v}
                              onChangeText={(t) => onChangePrice(sessions, formatRupiahInput(t))}
                              placeholder="Rp 0"
                              placeholderTextColor={colors.placeholder}
                              keyboardType="numeric"
                              className="flex-1 px-3 py-2 rounded-xl border text-[#E7CA66] font-semibold"
                              style={{ backgroundColor: colors.input, borderColor: colors.border }}
                            />
                          </View>

                          {rupiahInputToNumber(v) > max && (
                            <Text className="text-red-300 text-[10px] mt-1">
                              Melebihi maksimal. Turunkan hingga ≤ {formatRupiah(max)}.
                            </Text>
                          )}
                        </View>
                      );
                    })}
                  </View>
                </View>
              )}
            </>
          )}
        </View>
      )}
    </View>
  );
}

export { formatRupiah, formatRupiahInput, rupiahInputToNumber };
