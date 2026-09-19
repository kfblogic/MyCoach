import React from "react";
import { Modal, View, Text, ScrollView, TouchableOpacity } from "react-native";
import { CrossIcon as XMarkIcon, VerifiedIcon as ShieldCheckIcon } from "@lib/icons";

interface Props {
  visible: boolean;
  onClose: () => void;
}

const TrainerAgreementModal: React.FC<Props> = ({ visible, onClose }) => {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View className="flex-1 bg-black/60 justify-center items-center px-5">
        <View className="bg-[#191919] w-full max-w-2xl rounded-2xl p-6 border border-[#E7CA66]/30">
          
          {/* Header */}
          <View className="flex-row justify-between items-center mb-4">
            <View className="flex-row items-center gap-2">
              <ShieldCheckIcon color="#E7CA66" size={22} />
              <Text className="text-[#E7CA66] font-semibold text-lg">
                Perjanjian & Ketentuan Trainer
              </Text>
            </View>
            <TouchableOpacity onPress={onClose}>
              <XMarkIcon size={26} color="#E7CA66" />
            </TouchableOpacity>
          </View>

          {/* Body */}
          <ScrollView className="max-h-[65vh] pr-1" showsVerticalScrollIndicator={false}>
            <Text className="text-gray-300 leading-relaxed text-[13px]">
              Sebagai Trainer yang membuka jasa coaching online melalui platform ini, Anda
              setuju untuk mematuhi ketentuan hukum dan kebijakan operasional berikut:
            </Text>

            {/* Hak Trainer */}
            <Text className="text-[#E7CA66] font-semibold text-base mt-4 mb-1">Hak Trainer</Text>
            <View className="space-y-1">
              <Text className="text-gray-300 text-[13px]">• Menerima pembayaran sesuai jumlah sesi yang telah diselesaikan.</Text>
              <Text className="text-gray-300 text-[13px]">• Memilih kategori pelatihan sesuai kompetensi.</Text>
              <Text className="text-gray-300 text-[13px]">• Menentukan jadwal open to work secara fleksibel.</Text>
              <Text className="text-gray-300 text-[13px]">• Mendapatkan dukungan platform selama aktivitas coaching.</Text>
            </View>

            {/* Kewajiban Trainer */}
            <Text className="text-[#E7CA66] font-semibold text-base mt-4 mb-1">Kewajiban Trainer</Text>
            <View className="space-y-1">
              <Text className="text-gray-300 text-[13px]">• Menyelesaikan pelatihan sesuai jadwal dan durasi sesi.</Text>
              <Text className="text-gray-300 text-[13px]">• Mengikuti standar etika dan profesionalisme dalam mengajar.</Text>
              <Text className="text-gray-300 text-[13px]">• Tidak membatalkan sesi sepihak tanpa alasan yang sah.</Text>
              <Text className="text-gray-300 text-[13px]">• Tidak mengalihkan sesi ke platform lain untuk transaksi pribadi.</Text>
            </View>

            {/* Sanksi Pelanggaran */}
            <Text className="text-[#E7CA66] font-semibold text-base mt-4 mb-1">Sanksi Pelanggaran</Text>
            <View className="space-y-1">
              <Text className="text-gray-300 text-[13px]">• Tidak hadir tanpa konfirmasi → pemotongan 20% dari pendapatan sesi.</Text>
              <Text className="text-gray-300 text-[13px]">• Pembatalan sepihak 2x → pembekuan akun sementara selama 7 hari.</Text>
              <Text className="text-gray-300 text-[13px]">• Menarik transaksi di luar platform → penalti Rp 500.000 & suspend permanen.</Text>
              <Text className="text-gray-300 text-[13px]">• Melanggar privasi / pelecehan verbal → banned tanpa toleransi.</Text>
            </View>

            {/* Legal */}
            <Text className="text-gray-400 text-[11px] mt-5 italic">
              Dengan melanjutkan aktivitas coaching di platform ini, Anda menyatakan telah membaca, memahami, dan menyetujui seluruh isi perjanjian ini tanpa paksaan pihak mana pun.
            </Text>
          </ScrollView>

          {/* Button Setuju */}
          <TouchableOpacity
            onPress={onClose}
            className="mt-5 py-3 rounded-xl bg-[#E7CA66] active:opacity-80"
          >
            <Text className="text-black font-bold text-center text-[14px]">Saya Mengerti & Setuju</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

export default TrainerAgreementModal;
