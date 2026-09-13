import React, { useState } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import TimeWheelPickerModal from "./TimeWheelPickerModal";
import { toHHMM } from "@lib/trainerAvailabilityUtils";
import { C } from "@components/auth/AuthTokens";

type Props = {
  startTime: Date;
  endTime: Date;
  onChangeStart: (d: Date) => void;
  onChangeEnd: (d: Date) => void;
  onOpenChange?: (open: boolean) => void;
};

export default function TimeRangePicker(props: Props) {
  const { startTime, endTime, onChangeStart, onChangeEnd, onOpenChange } = props;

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
      <Text style={{ color: C.primary, marginTop: 24, marginBottom: 8, fontWeight: "600", fontSize: 18 }}>Rentang Waktu</Text>

      <View className="flex-row justify-between mt-2">
        <TouchableOpacity
          onPress={() => openFor("start")}
          className="flex-1 rounded-2xl py-4 mr-2 border items-center"
          style={{ backgroundColor: C.surfaceAlt, borderColor: C.border }}
          activeOpacity={0.9}
        >
          <Text style={{ fontSize: 11, color: C.textSecondary }}>Mulai</Text>
          <Text style={{ color: C.primary, fontSize: 18, fontWeight: "600" }}>{toHHMM(startTime)}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => openFor("end")}
          className="flex-1 rounded-2xl py-4 ml-2 border items-center"
          style={{ backgroundColor: C.surfaceAlt, borderColor: C.border }}
          activeOpacity={0.9}
        >
          <Text style={{ fontSize: 11, color: C.textSecondary }}>Selesai</Text>
          <Text style={{ color: C.primary, fontSize: 18, fontWeight: "600" }}>{toHHMM(endTime)}</Text>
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
