import React, { useState } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import TimeWheelPickerModal from "./TimeWheelPickerModal";
import { toHHMM } from "@lib/trainerAvailabilityUtils";
import { useTheme } from "@hooks/useTheme";

type Props = {
  startTime: Date;
  endTime: Date;
  onChangeStart: (d: Date) => void;
  onChangeEnd: (d: Date) => void;
  onOpenChange?: (open: boolean) => void;
};

export default function TimeRangePicker(props: Props) {
  const { startTime, endTime, onChangeStart, onChangeEnd, onOpenChange } = props;
  const { colors } = useTheme();

  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState<"start" | "end">("start");

  const openFor = (t: "start" | "end") => {
    setTarget(t);
    setOpen(true);
    onOpenChange?.(true);
  };

  const close = () => {
    setOpen(false);
    onOpenChange?.(false);
  };

  const initial = target === "start" ? startTime : endTime;
  const title = target === "start" ? "Pilih Jam Mulai" : "Pilih Jam Selesai";

  return (
    <View>
      <Text className="text-[#E7CA66] mt-6 mb-2 font-semibold text-lg">Rentang Waktu</Text>

      <View className="flex-row justify-between mt-2">
        <TouchableOpacity
          onPress={() => openFor("start")}
          className="flex-1 rounded-2xl py-4 mr-2 border items-center"
          style={{ backgroundColor: colors.input, borderColor: colors.border }}
          activeOpacity={0.9}
        >
          <Text className="text-[11px]" style={{ color: colors.subtext }}>Mulai</Text>
          <Text className="text-[#E7CA66] text-lg font-semibold">{toHHMM(startTime)}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => openFor("end")}
          className="flex-1 rounded-2xl py-4 ml-2 border items-center"
          style={{ backgroundColor: colors.input, borderColor: colors.border }}
          activeOpacity={0.9}
        >
          <Text className="text-[11px]" style={{ color: colors.subtext }}>Selesai</Text>
          <Text className="text-[#E7CA66] text-lg font-semibold">{toHHMM(endTime)}</Text>
        </TouchableOpacity>
      </View>

      <TimeWheelPickerModal
        visible={open}
        title={title}
        initialTime={initial}
        onCancel={close}
        onConfirm={(d) => {
          if (target === "start") onChangeStart(d);
          else onChangeEnd(d);
          close();
        }}
      />
    </View>
  );
}
