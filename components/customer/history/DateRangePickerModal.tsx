import React from "react";
import { Modal, View, Text, TouchableOpacity } from "react-native";
// Ikon paket Figma; nama lama dipertahankan sebagai alias agar JSX tak berubah.
import { CrossIcon as XMarkIcon } from "@lib/icons";
import { Calendar } from "react-native-calendars";
import { buildRangeMarks } from "@components/customer/history/historyTypes";

type Props = {
  visible: boolean;
  rangeStart: string;
  rangeEnd: string;
  onClose: () => void;
  onReset: () => void;
  onApply: () => void;
  onPickDay: (day: { dateString: string }) => void;
};

const DateRangePickerModal: React.FC<Props> = ({
  visible,
  rangeStart,
  rangeEnd,
  onClose,
  onReset,
  onApply,
  onPickDay,
}) => {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 bg-black/70 justify-center items-center px-4">
        <View className="bg-[#111111] rounded-2xl w-full max-w-md p-4 border border-[#E7CA66]/30">
          <View className="flex-row justify-between items-center mb-3">
            <Text className="text-[#E7CA66] font-semibold">Pilih Rentang Tanggal</Text>
            <TouchableOpacity onPress={onClose}>
              <XMarkIcon color="#E7CA66" size={22} />
            </TouchableOpacity>
          </View>

          <Calendar
            markingType="period"
            markedDates={buildRangeMarks(rangeStart, rangeEnd)}
            onDayPress={onPickDay}
            theme={{
              backgroundColor: "#111111",
              calendarBackground: "#111111",
              dayTextColor: "#E7CA66",
              monthTextColor: "#E7CA66",
              arrowColor: "#E7CA66",
              textDisabledColor: "#555555",
              todayTextColor: "#facc15",
            }}
          />

          <View className="flex-row mt-3 space-x-2">
            <TouchableOpacity onPress={onReset} className="flex-1 py-2 rounded-xl bg-[#181818] border border-[#E7CA66]/30">
              <Text className="text-center text-[#E7CA66] text-sm">Reset</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={onApply} className="flex-1 py-2 rounded-xl bg-[#E7CA66]">
              <Text className="text-center text-black text-sm font-semibold">Terapkan</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

export default DateRangePickerModal;
