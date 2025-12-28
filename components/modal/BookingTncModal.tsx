import React, { useEffect, useRef, useState } from "react";
import { Modal, View, Text, TouchableOpacity, ScrollView } from "react-native";

type Props = {
  visible: boolean;
  onClose: () => void;

  // dipanggil kalau user Accept / Decline
  onAccept: () => void;
  onDecline: () => void;

  // optional: judul/subtitle bisa diubah dari parent
  title?: string;
  subtitle?: string;
};

export default function BookingTncModal({
  visible,
  onClose,
  onAccept,
  onDecline,
  title = "Terms & Conditions Booking Coach",
  subtitle = "Baca sampai bawah untuk mengaktifkan tombol Accept.",
}: Props) {
  const [atBottom, setAtBottom] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  const onScroll = (e: any) => {
    const { layoutMeasurement, contentOffset, contentSize } = e.nativeEvent;
    const paddingToBottom = 24;

    const reached =
      layoutMeasurement.height + contentOffset.y >=
      contentSize.height - paddingToBottom;

    if (reached) setAtBottom(true);
  };

  // reset state saat modal dibuka
  useEffect(() => {
    if (!visible) return;
    setAtBottom(false);
    requestAnimationFrame(() => {
      try {
        scrollRef.current?.scrollTo({ y: 0, animated: false });
      } catch {}
    });
  }, [visible]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View className="flex-1 bg-black/75 items-center justify-center px-5">
        <View
          style={{ width: "100%", maxWidth: 560, maxHeight: "85%" }}
          className="bg-[#0B0B0B] rounded-3xl border border-[#E7CA66]/20 overflow-hidden"
        >
          {/* Header */}
          <View className="px-5 pt-5 pb-3 flex-row items-center justify-between border-b border-[#E7CA66]/10">
            <View>
              <Text className="text-[#E7CA66] text-base font-bold">{title}</Text>
              <Text className="text-gray-400 text-[11px] mt-0.5">{subtitle}</Text>
            </View>

            <TouchableOpacity
              onPress={onClose}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Text className="text-gray-400 text-xl">✕</Text>
            </TouchableOpacity>
          </View>

          {/* Content */}
          <ScrollView
            ref={scrollRef}
            onScroll={onScroll}
            scrollEventThrottle={16}
            showsVerticalScrollIndicator={false}
            className="px-5 py-4"
          >
            <Text className="text-white/90 text-[12px] leading-5">
              Dengan melanjutkan booking jasa coach, kamu menyetujui ketentuan berikut:
            </Text>

            <Text className="text-[#E7CA66] font-bold text-[12px] mt-4">
              1) Keamanan & Perlindungan Customer
            </Text>
            <Text className="text-white/80 text-[12px] leading-5 mt-2">
              • Jangan pernah membagikan OTP, password, atau kode verifikasi kepada siapa pun (termasuk coach).{"\n"}
              • Pastikan lokasi latihan aman. Jika latihan dilakukan di rumah, disarankan ada keluarga/teman yang mengetahui.{"\n"}
              • Simpan barang berharga dengan aman.{"\n"}
              • Jika kamu merasa tidak nyaman, hentikan sesi dan hubungi support/platform.
            </Text>

            <Text className="text-[#E7CA66] font-bold text-[12px] mt-4">
              2) Jadwal, Kedatangan, dan Komunikasi
            </Text>
            <Text className="text-white/80 text-[12px] leading-5 mt-2">
              • Pastikan alamat & nomor telepon benar agar coach dapat menghubungi.{"\n"}
              • Perubahan jadwal mengikuti kebijakan yang berlaku di platform (tergantung status booking & waktu mulai sesi).{"\n"}
              • Keterlambatan dapat mempengaruhi durasi sesi sesuai kebijakan operasional.
            </Text>

            <Text className="text-[#E7CA66] font-bold text-[12px] mt-4">
              3) Pengembalian Dana (Refund)
            </Text>
            <Text className="text-white/80 text-[12px] leading-5 mt-2">
              • Jika booking dibatalkan dan memenuhi syarat refund sesuai kebijakan platform, proses pengembalian dana
              akan diproses maksimal{" "}
              <Text className="text-[#E7CA66] font-bold">3 hari kerja</Text>.{"\n"}
              • Dana akan dikembalikan ke metode pembayaran asal (atau sesuai ketentuan payment gateway).{"\n"}
              • Pajak/biaya layanan tertentu dapat bersifat non-refundable sesuai kebijakan penyedia pembayaran.
            </Text>

            <Text className="text-[#E7CA66] font-bold text-[12px] mt-4">
              4) Persetujuan
            </Text>
            <Text className="text-white/80 text-[12px] leading-5 mt-2">
              Dengan menekan <Text className="text-[#E7CA66] font-bold">Accept</Text>, kamu menyatakan telah membaca,
              memahami, dan menyetujui semua ketentuan di atas.
            </Text>

            <View className="h-10" />
          </ScrollView>

          {/* Footer Actions */}
          <View className="px-5 pb-5 pt-3 border-t border-[#E7CA66]/10">
            {!atBottom && (
              <Text className="text-gray-400 text-[10px] mb-3">
                Scroll sampai bawah untuk mengaktifkan tombol Accept.
              </Text>
            )}

            <View className="flex-row">
              <TouchableOpacity
                onPress={onDecline}
                className="flex-1 py-3 rounded-xl border border-[#E7CA66]/30 bg-[#111] mr-2"
                activeOpacity={0.9}
              >
                <Text className="text-center text-white/80 font-semibold">
                  Decline
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={onAccept}
                disabled={!atBottom}
                className={`flex-1 py-3 rounded-xl bg-[#E7CA66] ml-2 ${
                  !atBottom ? "opacity-50" : ""
                }`}
                activeOpacity={0.9}
              >
                <Text className="text-center text-black font-bold">Accept</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}
