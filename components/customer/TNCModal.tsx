import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Modal,
  Platform,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { XMarkIcon, ShieldCheckIcon } from "react-native-heroicons/solid";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";

type TNCType = "training" | "payment";

interface Props {
  visible: boolean;
  type: TNCType;
  onClose: () => void;
}

const trainingTNC = [
  {
    title: "1. Pendaftaran & Booking",
    content:
      "Customer wajib melakukan booking melalui aplikasi MyCoach. Booking dianggap sah setelah pembayaran dikonfirmasi. Coach berhak menolak booking jika jadwal tidak tersedia.",
  },
  {
    title: "2. Pelaksanaan Pelatihan",
    content:
      "Customer wajib hadir tepat waktu sesuai jadwal yang telah disepakati. Keterlambatan lebih dari 15 menit dianggap hadir dan sesi tetap berjalan sesuai durasi awal. Coach akan memulai sesi dan menandai selesai melalui aplikasi.",
  },
  {
    title: "3. Konfirmasi Penyelesaian",
    content:
      "Setelah coach menandai sesi selesai, customer wajib mengkonfirmasi penyelesaian melalui aplikasi dalam waktu 24 jam. Jika tidak dikonfirmasi dalam waktu tersebut, sesi dianggap selesai secara otomatis.",
  },
  {
    title: "4. Pembatalan Sesi",
    content:
      "Pembatalan minimal 24 jam sebelum jadwal sesi. Pembatalan kurang dari 24 jam akan dikenakan biaya 50% dari harga sesi. Pembatalan pada hari-H atau no-show akan dikenakan biaya penuh.",
  },
  {
    title: "5. Reschedule",
    content:
      "Reschedule dapat dilakukan maksimal 2x per booking. Perubahan jadwal tergantung ketersediaan coach. Reschedule minimal 12 jam sebelum jadwal sesi.",
  },
  {
    title: "6. Tanggung Jawab & Keamanan",
    content:
      "Customer bertanggung jawab atas kondisi kesehatannya sendiri. Informasikan kondisi medis kepada coach sebelum sesi dimulai. MyCoach tidak bertanggung jawab atas cedera yang diakibatkan oleh kelalaian customer.",
  },
  {
    title: "7. Feedback & Rating",
    content:
      "Customer diperbolehkan memberikan rating dan ulasan setelah sesi selesai. Ulasan harus bersifat jujur dan tidak mengandung unsur SARA, fitnah, atau kata-kata tidak pantas.",
  },
];

const paymentTNC = [
  {
    title: "1. Metode Pembayaran",
    content:
      "MyCoach menerima pembayaran melalui transfer bank, e-wallet, dan kartu kredit/debit. Pembayaran harus diselesaikan sebelum sesi dimulai. Bukti pembayaran harus diunggah melalui aplikasi.",
  },
  {
    title: "2. Harga & Biaya",
    content:
      "Harga yang tertera sudah termasuk biaya layanan platform. Biaya tambahan seperti sewa tempat (jika ada) akan diinformasikan sebelum booking. MyCoach berhak mengubah harga dengan pemberitahuan minimal 7 hari sebelumnya.",
  },
  {
    title: "3. Pengembalian Dana (Refund)",
    content:
      "Refund penuh: Pembatalan lebih dari 48 jam sebelum sesi. Refund 50%: Pembatalan 24-48 jam sebelum sesi. Tanpa refund: Pembatalan kurang dari 24 jam atau no-show. Proses refund membutuhkan waktu 3-7 hari kerja.",
  },
  {
    title: "4. Paket Sesi",
    content:
      "Pembelian paket sesi bersifat non-refundable setelah sesi pertama digunakan. Paket memiliki masa berlaku sesuai yang tertera pada deskripsi paket. Paket yang expired tidak dapat diperpanjang atau di-refund.",
  },
  {
    title: "5. Promo & Diskon",
    content:
      "Kode promo hanya berlaku satu kali per akun kecuali dinyatakan lain. Promo tidak dapat digabung dengan penawaran lainnya. MyCoach berhak membatalkan promo sewaktu-waktu tanpa pemberitahuan.",
  },
  {
    title: "6. Dispute & Komplain",
    content:
      "Komplain terkait pembayaran harus diajukan dalam waktu 7 hari setelah transaksi. Ajukan komplain melalui fitur Customer Support di aplikasi atau email support@mycoachid.com. Keputusan tim MyCoach bersifat final.",
  },
  {
    title: "7. Keamanan Transaksi",
    content:
      "Data pembayaran dienkripsi dan dilindungi. MyCoach tidak menyimpan data kartu kredit/debit secara langsung. Semua transaksi diproses melalui payment gateway yang tersertifikasi PCI-DSS.",
  },
];

export default function TNCModal({ visible, type, onClose }: Props) {
  const data = type === "training" ? trainingTNC : paymentTNC;
  const title =
    type === "training"
      ? "Syarat & Ketentuan Pelatihan"
      : "Syarat & Ketentuan Pembayaran";
  const subtitle =
    type === "training"
      ? "Ketentuan yang berlaku untuk sesi pelatihan di MyCoach"
      : "Ketentuan pembayaran, refund, dan transaksi di MyCoach";

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View
        style={{
          flex: 1,
          backgroundColor: "rgba(0,0,0,0.8)",
          justifyContent: "center",
          alignItems: "center",
          paddingHorizontal: 16,
        }}
      >
        <Animated.View
          entering={FadeInDown.duration(400)}
          style={{
            width: "100%",
            maxHeight: "88%",
            backgroundColor: "#0D0D0D",
            borderRadius: 24,
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.08)",
            overflow: "hidden",
          }}
        >
          {/* Header */}
          <LinearGradient
            colors={
              type === "training"
                ? ["rgba(231,202,102,0.1)", "rgba(0,0,0,0)"]
                : ["rgba(96,165,250,0.1)", "rgba(0,0,0,0)"]
            }
            style={{
              padding: 20,
              flexDirection: "row",
              alignItems: "flex-start",
              justifyContent: "space-between",
            }}
          >
            <View style={{ flex: 1, paddingRight: 16 }}>
              <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 8 }}>
                <View
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 10,
                    backgroundColor:
                      type === "training"
                        ? "rgba(231,202,102,0.15)"
                        : "rgba(96,165,250,0.15)",
                    alignItems: "center",
                    justifyContent: "center",
                    marginRight: 10,
                  }}
                >
                  <ShieldCheckIcon
                    size={18}
                    color={type === "training" ? "#E7CA66" : "#60A5FA"}
                  />
                </View>
                <Text
                  style={{
                    color: "#fff",
                    fontSize: 18,
                    fontWeight: "800",
                    flex: 1,
                  }}
                >
                  {title}
                </Text>
              </View>
              <Text
                style={{
                  color: "rgba(255,255,255,0.45)",
                  fontSize: 12,
                  lineHeight: 18,
                }}
              >
                {subtitle}
              </Text>
            </View>

            <TouchableOpacity
              onPress={onClose}
              style={{
                width: 36,
                height: 36,
                borderRadius: 12,
                backgroundColor: "rgba(255,255,255,0.06)",
                alignItems: "center",
                justifyContent: "center",
                borderWidth: 1,
                borderColor: "rgba(255,255,255,0.08)",
              }}
            >
              <XMarkIcon size={18} color="rgba(255,255,255,0.5)" />
            </TouchableOpacity>
          </LinearGradient>

          {/* Content */}
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 }}
          >
            {data.map((item, idx) => (
              <View
                key={idx}
                style={{
                  marginBottom: 16,
                  backgroundColor: "rgba(255,255,255,0.03)",
                  borderRadius: 16,
                  padding: 16,
                  borderWidth: 1,
                  borderColor: "rgba(255,255,255,0.05)",
                }}
              >
                <Text
                  style={{
                    color: type === "training" ? "#E7CA66" : "#60A5FA",
                    fontSize: 14,
                    fontWeight: "700",
                    marginBottom: 8,
                  }}
                >
                  {item.title}
                </Text>
                <Text
                  style={{
                    color: "rgba(255,255,255,0.6)",
                    fontSize: 13,
                    lineHeight: 21,
                  }}
                >
                  {item.content}
                </Text>
              </View>
            ))}

            {/* Footer */}
            <View
              style={{
                marginTop: 8,
                padding: 16,
                backgroundColor: "rgba(255,255,255,0.03)",
                borderRadius: 14,
                borderWidth: 1,
                borderColor: "rgba(255,255,255,0.05)",
              }}
            >
              <Text
                style={{
                  color: "rgba(255,255,255,0.35)",
                  fontSize: 11,
                  lineHeight: 17,
                  textAlign: "center",
                }}
              >
                Dengan menggunakan layanan MyCoach, Anda dianggap telah membaca,
                memahami, dan menyetujui seluruh syarat & ketentuan yang berlaku.
              </Text>
              <Text
                style={{
                  color: "rgba(255,255,255,0.25)",
                  fontSize: 10,
                  textAlign: "center",
                  marginTop: 8,
                }}
              >
                Terakhir diperbarui: Mei 2025
              </Text>
            </View>
          </ScrollView>

          {/* Close button */}
          <View style={{ paddingHorizontal: 20, paddingBottom: 20 }}>
            <TouchableOpacity
              onPress={onClose}
              activeOpacity={0.9}
              style={{ borderRadius: 14, overflow: "hidden" }}
            >
              <LinearGradient
                colors={
                  type === "training"
                    ? ["#E7CA66", "#B8860B"]
                    : ["#60A5FA", "#3B82F6"]
                }
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={{
                  paddingVertical: 14,
                  borderRadius: 14,
                  alignItems: "center",
                }}
              >
                <Text style={{ color: type === "training" ? "#000" : "#fff", fontSize: 14, fontWeight: "800" }}>
                  Saya Mengerti
                </Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}
