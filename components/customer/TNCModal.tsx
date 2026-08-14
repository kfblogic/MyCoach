import React from "react";
import { Modal, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { FadeInDown } from "react-native-reanimated";
// Ikon paket Figma; nama lama dipertahankan sebagai alias agar JSX tak berubah.
import {
  CheckIcon as CheckCircleIcon,
  CoinsIcon as CurrencyDollarIcon,
  VerifiedIcon as ShieldCheckIcon,
  CrossIcon as XMarkIcon,
} from "@lib/icons";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import { useTheme } from "@hooks/useTheme";

type TNCType = "training" | "payment";

interface Props {
  visible: boolean;
  type: TNCType;
  onClose: () => void;
}

type TncItem = {
  title: string;
  content: string;
};

const trainingTNC: TncItem[] = [
  {
    title: "Pendaftaran & Booking",
    content:
      "Customer wajib melakukan booking melalui aplikasi MyCoach. Booking dianggap sah setelah pembayaran dikonfirmasi. Coach berhak menolak booking jika jadwal tidak tersedia.",
  },
  {
    title: "Pelaksanaan Pelatihan",
    content:
      "Customer wajib hadir tepat waktu sesuai jadwal yang telah disepakati. Keterlambatan lebih dari 15 menit dianggap hadir dan sesi tetap berjalan sesuai durasi awal. Coach akan memulai sesi dan menandai selesai melalui aplikasi.",
  },
  {
    title: "Konfirmasi Penyelesaian",
    content:
      "Setelah coach menandai sesi selesai, customer wajib mengkonfirmasi penyelesaian melalui aplikasi dalam waktu 24 jam. Jika tidak dikonfirmasi dalam waktu tersebut, sesi dianggap selesai secara otomatis.",
  },
  {
    title: "Pembatalan Sesi",
    content:
      "Pembatalan minimal 24 jam sebelum jadwal sesi. Pembatalan kurang dari 24 jam akan dikenakan biaya 50% dari harga sesi. Pembatalan pada hari-H atau no-show akan dikenakan biaya penuh.",
  },
  {
    title: "Reschedule",
    content:
      "Reschedule dapat dilakukan maksimal 2x per booking. Perubahan jadwal tergantung ketersediaan coach. Reschedule minimal 12 jam sebelum jadwal sesi.",
  },
  {
    title: "Tanggung Jawab & Keamanan",
    content:
      "Customer bertanggung jawab atas kondisi kesehatannya sendiri. Informasikan kondisi medis kepada coach sebelum sesi dimulai. MyCoach tidak bertanggung jawab atas cedera yang diakibatkan oleh kelalaian customer.",
  },
  {
    title: "Feedback & Rating",
    content:
      "Customer diperbolehkan memberikan rating dan ulasan setelah sesi selesai. Ulasan harus bersifat jujur dan tidak mengandung unsur SARA, fitnah, atau kata-kata tidak pantas.",
  },
];

const paymentTNC: TncItem[] = [
  {
    title: "Metode Pembayaran",
    content:
      "MyCoach menerima pembayaran melalui transfer bank, e-wallet, dan kartu kredit/debit. Pembayaran harus diselesaikan sebelum sesi dimulai. Bukti pembayaran harus diunggah melalui aplikasi.",
  },
  {
    title: "Harga & Biaya",
    content:
      "Harga yang tertera sudah termasuk biaya layanan platform. Biaya tambahan seperti sewa tempat akan diinformasikan sebelum booking. MyCoach berhak mengubah harga dengan pemberitahuan minimal 7 hari sebelumnya.",
  },
  {
    title: "Pengembalian Dana",
    content:
      "Refund penuh berlaku untuk pembatalan lebih dari 48 jam sebelum sesi. Refund 50% berlaku untuk pembatalan 24-48 jam sebelum sesi. Tidak ada refund untuk pembatalan kurang dari 24 jam atau no-show.",
  },
  {
    title: "Paket Sesi",
    content:
      "Pembelian paket sesi bersifat non-refundable setelah sesi pertama digunakan. Paket memiliki masa berlaku sesuai deskripsi paket. Paket yang expired tidak dapat diperpanjang atau di-refund.",
  },
  {
    title: "Promo & Diskon",
    content:
      "Kode promo hanya berlaku satu kali per akun kecuali dinyatakan lain. Promo tidak dapat digabung dengan penawaran lainnya. MyCoach berhak membatalkan promo sewaktu-waktu.",
  },
  {
    title: "Dispute & Komplain",
    content:
      "Komplain terkait pembayaran harus diajukan dalam waktu 7 hari setelah transaksi melalui fitur Customer Support atau email support@mycoachid.com.",
  },
  {
    title: "Keamanan Transaksi",
    content:
      "Data pembayaran dienkripsi dan dilindungi. MyCoach tidak menyimpan data kartu kredit/debit secara langsung. Semua transaksi diproses melalui payment gateway tersertifikasi.",
  },
];

export default function TNCModal({ visible, type, onClose }: Props): React.ReactNode {
  const { theme, colors } = useTheme();
  const accent = type === "training" ? "#E7CA66" : "#C79B44";
  const data = type === "training" ? trainingTNC : paymentTNC;
  const Icon = type === "training" ? ShieldCheckIcon : CurrencyDollarIcon;
  const title =
    type === "training"
      ? "Syarat Pelatihan"
      : "Syarat Pembayaran";
  const subtitle =
    type === "training"
      ? "Aturan booking, pelaksanaan, konfirmasi, pembatalan, dan keamanan sesi."
      : "Aturan metode bayar, biaya, refund, paket sesi, promo, dan dispute.";

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View
        style={{
          flex: 1,
          backgroundColor: "rgba(0,0,0,0.72)",
          justifyContent: "flex-end",
        }}
      >
        <Animated.View
          entering={FadeInDown.duration(280)}
          style={{
            maxHeight: hp("89%"),
            borderTopLeftRadius: wp("7%"),
            borderTopRightRadius: wp("7%"),
            backgroundColor: colors.surface,
            borderTopWidth: 1,
            borderColor: colors.border,
            overflow: "hidden",
          }}
        >
          <LinearGradient
            colors={[
              theme === "light" ? `${accent}1F` : `${accent}18`,
              "transparent",
            ]}
            style={{
              paddingHorizontal: wp("5%"),
              paddingTop: hp("1.4%"),
              paddingBottom: hp("1.5%"),
            }}
          >
            <View
              style={{
                alignSelf: "center",
                width: wp("12%"),
                height: hp("0.45%"),
                borderRadius: hp("0.3%"),
                backgroundColor: colors.border,
                marginBottom: hp("1.5%"),
              }}
            />

            <View
              style={{
                flexDirection: "row",
                alignItems: "flex-start",
                justifyContent: "space-between",
                gap: wp("3%"),
              }}
            >
              <View
                style={{
                  width: wp("12%"),
                  height: wp("12%"),
                  maxWidth: 52,
                  maxHeight: 52,
                  borderRadius: wp("3.5%"),
                  backgroundColor: `${accent}16`,
                  borderWidth: 1,
                  borderColor: `${accent}35`,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Icon size={wp("5.6%")} color={accent} />
              </View>

              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    color: colors.text,
                    fontSize: wp("5.1%"),
                    fontWeight: "900",
                  }}
                >
                  {title}
                </Text>
                <Text
                  style={{
                    color: colors.subtext,
                    fontSize: wp("3%"),
                    lineHeight: hp("2.15%"),
                    marginTop: hp("0.45%"),
                  }}
                >
                  {subtitle}
                </Text>
              </View>

              <TouchableOpacity
                onPress={onClose}
                activeOpacity={0.85}
                style={{
                  width: wp("10%"),
                  height: wp("10%"),
                  maxWidth: 44,
                  maxHeight: 44,
                  borderRadius: wp("5%"),
                  backgroundColor: colors.iconSurface,
                  borderWidth: 1,
                  borderColor: colors.border,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <XMarkIcon size={wp("4.8%")} color={accent} />
              </TouchableOpacity>
            </View>
          </LinearGradient>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              paddingHorizontal: wp("5%"),
              paddingBottom: hp("2%"),
              gap: hp("1.1%"),
            }}
          >
            {data.map((item, index) => (
              <View
                key={item.title}
                style={{
                  borderRadius: wp("4%"),
                  borderWidth: 1,
                  borderColor: colors.border,
                  backgroundColor: colors.surfaceAlt,
                  padding: wp("4%"),
                }}
              >
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: wp("2.4%"),
                    marginBottom: hp("0.7%"),
                  }}
                >
                  <View
                    style={{
                      width: wp("7%"),
                      height: wp("7%"),
                      maxWidth: 32,
                      maxHeight: 32,
                      borderRadius: wp("3.5%"),
                      backgroundColor: `${accent}16`,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Text
                      style={{
                        color: accent,
                        fontSize: wp("2.8%"),
                        fontWeight: "900",
                      }}
                    >
                      {index + 1}
                    </Text>
                  </View>
                  <Text
                    style={{
                      color: colors.text,
                      fontSize: wp("3.5%"),
                      fontWeight: "900",
                      flex: 1,
                    }}
                  >
                    {item.title}
                  </Text>
                </View>
                <Text
                  style={{
                    color: colors.subtext,
                    fontSize: wp("3.1%"),
                    lineHeight: hp("2.35%"),
                  }}
                >
                  {item.content}
                </Text>
              </View>
            ))}

            <View
              style={{
                borderRadius: wp("4%"),
                borderWidth: 1,
                borderColor: `${accent}30`,
                backgroundColor: `${accent}10`,
                padding: wp("4%"),
                flexDirection: "row",
                gap: wp("2.5%"),
                alignItems: "flex-start",
              }}
            >
              <CheckCircleIcon size={wp("5%")} color={accent} />
              <Text
                style={{
                  color: colors.subtext,
                  fontSize: wp("2.9%"),
                  lineHeight: hp("2.2%"),
                  flex: 1,
                }}
              >
                Dengan menggunakan layanan MyCoach, Anda dianggap telah membaca,
                memahami, dan menyetujui seluruh ketentuan yang berlaku.
              </Text>
            </View>
          </ScrollView>

          <View style={{ paddingHorizontal: wp("5%"), paddingBottom: hp("2.2%") }}>
            <TouchableOpacity
              onPress={onClose}
              activeOpacity={0.9}
              style={{ borderRadius: wp("4%"), overflow: "hidden" }}
            >
              <LinearGradient
                colors={["#E7CA66", "#C79B44"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={{
                  paddingVertical: hp("1.45%"),
                  alignItems: "center",
                  borderRadius: wp("4%"),
                }}
              >
                <Text
                  style={{
                    color: "#000000",
                    fontSize: wp("3.5%"),
                    fontWeight: "900",
                  }}
                >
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
