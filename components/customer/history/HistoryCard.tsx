import React from "react";
import { View, Text, TouchableOpacity, Pressable } from "react-native";
// Ikon paket Figma; nama lama dipertahankan sebagai alias agar JSX tak berubah.
import {
  VerifiedIcon as CheckBadgeIcon,
  ClockIcon,
  CalendarIcon as CalendarDaysIcon,
  CrossIcon as XMarkIcon,
  BankIcon as CreditCardIcon,
  WarningIcon as ExclamationCircleIcon,
} from "@lib/icons";
import { StatusGroup } from "@components/customer/history/historyTypes";

type Props = {
  title: string;
  subtitle: string;
  dateLabel: string;
  statusGroup: StatusGroup;
  onPress: () => void;
  onPayAgain?: () => void;
};

export const HistoryCard: React.FC<Props> = ({
  title,
  subtitle,
  dateLabel,
  statusGroup,
  onPress,
  onPayAgain,
}) => {
  const statusStyles = {
    pending_payment: {
      gradient: "from-[#1A1405] via-[#2A200C] to-[#0D0D0D]",
      iconColor: "#FBBF24",
      bgColor: "bg-[#FBBF24]/15",
      Icon: CreditCardIcon,
      badge: "Menunggu pembayaran",
    },
    pending_confirmation: {
      gradient: "from-[#1A1200] via-[#2A1E00] to-[#0D0D0D]",
      iconColor: "#F59E0B",
      bgColor: "bg-[#F59E0B]/15",
      Icon: ExclamationCircleIcon,
      badge: "Menunggu konfirmasi trainer",
    },
    completed: {
      gradient: "from-[#1A1A1A] via-[#262626] to-[#0D0D0D]",
      iconColor: "#22c55e",
      bgColor: "bg-[#22c55e]/15",
      Icon: CheckBadgeIcon,
      badge: "Selesai",
    },
    ongoing: {
      gradient: "from-[#1A1405] via-[#2A200C] to-[#0D0D0D]",
      iconColor: "#C79B44",
      bgColor: "bg-[#C79B44]/15",
      Icon: ClockIcon,
      badge: "Berlangsung",
    },
    upcoming: {
      gradient: "from-[#1A1500] via-[#2D2405] to-[#0D0D0D]",
      iconColor: "#B8860B",
      bgColor: "bg-[#B8860B]/15",
      Icon: CalendarDaysIcon,
      badge: "Akan datang",
    },
    cancelled: {
      gradient: "from-[#2A0F0F] via-[#1B0A0A] to-[#0D0D0D]",
      iconColor: "#f87171",
      bgColor: "bg-[#f87171]/15",
      Icon: XMarkIcon,
      badge: "Dibatalkan",
    },
  } as const;

  const { gradient, iconColor, bgColor, Icon, badge } = statusStyles[statusGroup];

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.9}
      className="mb-3 rounded-2xl overflow-hidden border border-[#E7CA66]/15"
    >
      <View className={`bg-gradient-to-r ${gradient} px-4 py-3`}>
        <View className="flex-row justify-between items-start">
          <View className="flex-1 pr-3">
            <Text className="text-[#E7CA66] font-semibold text-[15px]" numberOfLines={1}>
              {title}
            </Text>
            <Text className="text-gray-300 text-[12px] mt-1" numberOfLines={1}>
              {subtitle}
            </Text>
            <Text className="text-gray-400 text-[12px] mt-[1px]">{dateLabel}</Text>

            <View className="flex-row items-center mt-2">
              <View className="px-2 py-1 rounded-full bg-[#000000]/25 border border-[#E7CA66]/20">
                <Text className="text-[#E7CA66] text-[10px] font-semibold">{badge}</Text>
              </View>

              {statusGroup === "pending_payment" && onPayAgain ? (
                <Pressable
                  onPress={(e: any) => {
                    e?.stopPropagation?.();
                    onPayAgain();
                  }}
                  className="ml-2 px-3 py-1 rounded-full bg-[#E7CA66] border border-[#E7CA66]"
                >
                  <Text className="text-black text-[10px] font-extrabold">Bayar Ulang</Text>
                </Pressable>
              ) : null}
            </View>
          </View>

          <View className={`items-center justify-center w-[45px] h-[45px] rounded-2xl ${bgColor}`}>
            <Icon color={iconColor} size={22} />
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
};
