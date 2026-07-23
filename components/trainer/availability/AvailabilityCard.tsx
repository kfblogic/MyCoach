import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { TrashIcon, PencilIcon } from "react-native-heroicons/solid";
import { widthPercentageToDP as wp } from "react-native-responsive-screen";
import { formatRupiah } from "@lib/formatRupiah";
import type { OpenWork } from "@lib/trainerAvailabilityUtils";
import { useTheme } from "@hooks/useTheme";

type Props = {
  item: OpenWork;
  onEdit: () => void;
  onDelete: () => void;
};

export default function AvailabilityCard(props: Props) {
  const { item, onEdit, onDelete } = props;
  const { theme, colors } = useTheme();
  const bodyClass = theme === "light" ? "text-gray-700" : "text-gray-300";

  return (
    <View
      className="border p-5 rounded-2xl mb-4 shadow-xl"
      style={{ backgroundColor: colors.surface, borderColor: colors.border, shadowColor: colors.shadow }}
    >
      <View className="flex-row justify-between items-start">
        <View className="flex-1">
          <Text className="text-[#E7CA66] font-bold text-lg">{item.categoryLabel}</Text>

          <Text className={`${bodyClass} mt-1 text-sm`}>
            Hari: {item.days?.length ? item.days.join(", ") : "-"}
          </Text>

          <Text className={`${bodyClass} text-sm mt-1`}>
            Jam: {item.start} - {item.end}
          </Text>

          <Text className={`${bodyClass} text-sm mt-1`}>
            Tipe Booking: {item.bookingTypes?.length ? item.bookingTypes.join(", ") : "-"}
          </Text>

          <Text className={`${bodyClass} text-sm mt-1`}>
            Durasi per Sesi: {item.durationMinutes} menit
          </Text>

          <Text className={`${bodyClass} text-sm mt-1`}>
            Paket Sesi:{" "}
            {item.sessionPackages?.length
              ? item.sessionPackages
                  .slice()
                  .sort((a, b) => a.sessions - b.sessions)
                  .map((p) => `${p.sessions} sesi (${formatRupiah(p.price)})`)
                  .join(" • ")
              : "-"}
          </Text>
        </View>

        <View className="flex-row gap-5">
          <TouchableOpacity onPress={onEdit} activeOpacity={0.9}>
            <PencilIcon color="#C79B44" size={wp(6)} />
          </TouchableOpacity>
          <TouchableOpacity onPress={onDelete} activeOpacity={0.9}>
            <TrashIcon color="#B8860B" size={wp(6)} />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}
