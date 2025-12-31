import React from "react";
import { View, Text } from "react-native";
import { CheckCircleIcon, ClockIcon } from "react-native-heroicons/solid";
import type { ServiceStatus } from "@hooks/useSpecializationsRealtime";

const norm = (s: any) => String(s ?? "").toLowerCase();

export default function ServiceStatusBadge({ status }: { status: ServiceStatus }) {
  const s = norm(status);

  if (s === "verified") {
    return (
      <View className="flex-row items-center px-2 py-1 rounded-full bg-emerald-900/40">
        <CheckCircleIcon size={14} color="#4ade80" />
        <Text className="ml-1 text-[10px] text-emerald-300 font-medium">Verified</Text>
      </View>
    );
  }

  if (s.includes("pending_delete") || s.includes("pending delete")) {
    return (
      <View className="flex-row items-center px-2 py-1 rounded-full bg-yellow-900/30">
        <ClockIcon size={14} color="#facc15" />
        <Text className="ml-1 text-[10px] text-yellow-300 font-medium">Pending Delete</Text>
      </View>
    );
  }

  return (
    <View className="flex-row items-center px-2 py-1 rounded-full bg-zinc-900 border border-[#E7CA66]/40">
      <ClockIcon size={14} color="#E7CA66" />
      <Text className="ml-1 text-[10px] text-[#E7CA66] font-medium">Pending Verify</Text>
    </View>
  );
}
