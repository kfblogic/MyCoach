import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import {
  CheckBadgeIcon,
  ClockIcon,
  CalendarDaysIcon,
  XMarkIcon,
  CreditCardIcon,
} from "react-native-heroicons/solid";
import { type StatusGroup } from "@components/customer/history/historyTypes";

export type SessionItem = {
  id: string;
  booking: any;
  bookingId: string;
  coach_name: string;
  category_names: string[];
  date: string;
  times: string[];
  sessions: { date: string; time: string; status?: string }[];
  status_group: StatusGroup;
  status_raw: string;
  notes?: string | null;
  booking_status?: string | null;
};

type Props = {
  item: SessionItem;
  onPress: (item: SessionItem) => void;
};

const SessionCard: React.FC<Props> = ({ item, onPress }) => {
  const statusStyles = {
    pending_payment: {
      gradient: "from-[#151515] via-[#1F1A0A] to-[#0D0D0D]",
      iconColor: "#E7CA66",
      bgColor: "bg-[#E7CA66]/15",
      Icon: CreditCardIcon,
    },
    completed: {
      gradient: "from-[#1A1A1A] via-[#262626] to-[#0D0D0D]",
      iconColor: "#22c55e",
      bgColor: "bg-[#22c55e]/15",
      Icon: CheckBadgeIcon,
    },
    ongoing: {
      gradient: "from-[#1A1405] via-[#2A200C] to-[#0D0D0D]",
      iconColor: "#C79B44",
      bgColor: "bg-[#C79B44]/15",
      Icon: ClockIcon,
    },
    upcoming: {
      gradient: "from-[#1A1500] via-[#2D2405] to-[#0D0D0D]",
      iconColor: "#B8860B",
      bgColor: "bg-[#B8860B]/15",
      Icon: CalendarDaysIcon,
    },
    cancelled: {
      gradient: "from-[#2A0F0F] via-[#1B0A0A] to-[#0D0D0D]",
      iconColor: "#f87171",
      bgColor: "bg-[#f87171]/15",
      Icon: XMarkIcon,
    },
  } as const;

  const { gradient, iconColor, bgColor, Icon } = statusStyles[item.status_group];

  const timesLabel = item.times.length === 1 ? item.times[0] : item.times.join(", ");

  return (
    <TouchableOpacity
      onPress={() => onPress(item)}
      activeOpacity={0.9}
      className="mb-3 rounded-2xl overflow-hidden border border-[#E7CA66]/15"
    >
      <View className={`bg-gradient-to-r ${gradient} px-4 py-3 flex-row justify-between items-center`}>
        <View className="flex-1 pr-3">
          <Text className="text-[#E7CA66] font-semibold text-[15px]" numberOfLines={1}>
            {item.category_names?.length ? item.category_names.join(" • ") : "Personal Coaching"}
          </Text>
          <Text className="text-gray-300 text-[12px] mt-1" numberOfLines={1}>
            {item.coach_name}
          </Text>
          <Text className="text-gray-400 text-[12px] mt-[1px]">
            {item.date} • {timesLabel}
          </Text>

          {item.status_group === "pending_payment" && (
            <Text className="text-[#E7CA66] text-[11px] mt-1">Pembayaran pending • Tap untuk bayar ulang</Text>
          )}
        </View>

        <View className={`items-center justify-center w-[45px] h-[45px] rounded-2xl ${bgColor}`}>
          <Icon color={iconColor} size={22} />
        </View>
      </View>
    </TouchableOpacity>
  );
};

export default SessionCard;
