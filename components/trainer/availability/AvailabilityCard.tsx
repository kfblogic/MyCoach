import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { TrashIconFigma as TrashIcon, EditIcon as PencilIcon } from "@lib/icons";
import { widthPercentageToDP as wp } from "react-native-responsive-screen";
import { formatRupiah } from "@lib/formatRupiah";
import type { OpenWork } from "@lib/trainerAvailabilityUtils";
import { C } from "@components/auth/AuthTokens";

type Props = {
  item: OpenWork;
  onEdit: () => void;
  onDelete: () => void;
};

export default function AvailabilityCard(props: Props) {
  const { item, onEdit, onDelete } = props;

  return (
    <View
      className="border p-5 rounded-2xl mb-4"
      style={{ backgroundColor: C.surface, borderColor: C.border }}
    >
      <View className="flex-row justify-between items-start">
        <View className="flex-1">
          <Text style={{ color: C.primary, fontWeight: "700", fontSize: 18 }}>{item.categoryLabel}</Text>

          <Text style={{ color: C.textSecondary, marginTop: 4, fontSize: 13 }}>
            Hari: {item.days?.length ? item.days.join(", ") : "-"}
          </Text>

          <Text style={{ color: C.textSecondary, fontSize: 13, marginTop: 4 }}>
            Jam: {item.start} - {item.end}
          </Text>

          <Text style={{ color: C.textSecondary, fontSize: 13, marginTop: 4 }}>
            Tipe Booking: {item.bookingTypes?.length ? item.bookingTypes.join(", ") : "-"}
          </Text>

          <Text style={{ color: C.textSecondary, fontSize: 13, marginTop: 4 }}>
            Durasi per Sesi: {item.durationMinutes} menit
          </Text>

          <Text style={{ color: C.textSecondary, fontSize: 13, marginTop: 4 }}>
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
            <PencilIcon color={C.primary} size={wp(6)} />
          </TouchableOpacity>
          <TouchableOpacity onPress={onDelete} activeOpacity={0.9}>
            <TrashIcon color={C.error} size={wp(6)} />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}
