import React from "react";
import { Modal, View, Text, TouchableOpacity } from "react-native";

type Props = {
  visible: boolean;
  onClose: () => void;
};

const DistanceNoticeModal: React.FC<Props> = ({ visible, onClose }) => {
  return (
    <Modal visible={visible} transparent animationType="fade">
      <View className="flex-1 items-center justify-center bg-black/70 px-5">
        <View className="bg-[#1C1C1C] rounded-2xl p-6 border border-[#E7CA66]/30 w-full">
          <Text className="text-[#E7CA66] text-lg font-semibold text-center mb-3">Remote Location</Text>
          <Text className="text-gray-300 text-center mb-5">
            Lokasi yang kamu pilih cukup jauh, mungkin ada biaya tambahan.
          </Text>
          <TouchableOpacity onPress={onClose} className="bg-[#E7CA66] rounded-full py-2">
            <Text className="text-black font-semibold text-center">Mengerti</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

export default DistanceNoticeModal;
