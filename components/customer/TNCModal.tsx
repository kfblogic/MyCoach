import React, { useMemo } from "react";
import {
  Modal,
  ScrollView,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  heightPercentageToDP as hp,
  widthPercentageToDP as wp,
} from "react-native-responsive-screen";

import { useTheme } from "@hooks/useTheme";

type TncType = "training" | "payment";

type TNCModalProps = {
  visible: boolean;
  type: TncType;
  onClose: () => void;
};

type TncSection = {
  title: string;
  body: string;
};

const FONT = {
  regular: "AktRegular",
  medium: "AktMedium",
  semiBold: "AktSemiBold",
  bold: "AktBold",
} as const;

const TRAINING_SECTIONS: TncSection[] = [
  {
    title: "Booking dan kehadiran",
    body: "Pastikan jadwal, lokasi, dan jenis latihan sudah sesuai sebelum melakukan booking. Datang tepat waktu agar sesi dapat digunakan secara maksimal.",
  },
  {
    title: "Perubahan jadwal",
    body: "Perubahan atau pembatalan jadwal mengikuti batas waktu yang berlaku pada paket dan kebijakan trainer. Perubahan yang terlambat dapat mengurangi jumlah sesi.",
  },
  {
    title: "Kondisi kesehatan",
    body: "Sampaikan kondisi kesehatan, cedera, atau batasan gerak kepada trainer sebelum sesi dimulai. Hentikan latihan apabila muncul rasa tidak nyaman yang tidak biasa.",
  },
  {
    title: "Penggunaan sesi",
    body: "Sesi hanya dapat digunakan oleh pemilik akun atau sesuai ketentuan paket. Masa aktif dan sisa sesi dapat dilihat pada halaman utama aplikasi.",
  },
];

const PAYMENT_SECTIONS: TncSection[] = [
  {
    title: "Konfirmasi pembayaran",
    body: "Pembayaran dianggap berhasil setelah status transaksi terkonfirmasi di aplikasi. Simpan bukti pembayaran hingga paket atau booking sudah aktif.",
  },
  {
    title: "Harga dan biaya",
    body: "Harga yang ditampilkan mengikuti paket, trainer, lokasi, dan jenis layanan yang dipilih. Biaya tambahan, apabila ada, akan ditampilkan sebelum pembayaran dilakukan.",
  },
  {
    title: "Pembatalan dan pengembalian dana",
    body: "Permintaan pembatalan atau pengembalian dana akan ditinjau berdasarkan status transaksi, penggunaan paket, dan kebijakan layanan yang berlaku.",
  },
  {
    title: "Keamanan transaksi",
    body: "Jangan membagikan kode verifikasi, kata sandi, atau informasi pembayaran kepada pihak lain. Hubungi customer support apabila menemukan transaksi yang tidak dikenali.",
  },
];

export default function TNCModal({
  visible,
  type,
  onClose,
}: TNCModalProps): React.ReactNode {
  const { width } = useWindowDimensions();
  const { theme } = useTheme();
  const isLight = theme === "light";

  const content = useMemo(() => {
    if (type === "payment") {
      return {
        eyebrow: "PAYMENT",
        title: "Ketentuan Pembayaran",
        subtitle: "Informasi penting sebelum menyelesaikan transaksi.",
        sections: PAYMENT_SECTIONS,
      };
    }

    return {
      eyebrow: "TRAINING",
      title: "Ketentuan Latihan",
      subtitle: "Panduan agar sesi latihan berjalan aman dan nyaman.",
      sections: TRAINING_SECTIONS,
    };
  }, [type]);

  const compact = width < 390;
  const textColor = isLight ? "#17140B" : "#F8F7F2";
  const subtextColor = isLight ? "#686252" : "#AAA69A";
  const dividerColor = isLight ? "rgba(23,20,11,0.08)" : "rgba(255,255,255,0.08)";
  const gold = "#E8C75A";

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View
        style={{
          flex: 1,
          justifyContent: "flex-end",
          backgroundColor: "rgba(0,0,0,0.58)",
        }}
      >
        <TouchableOpacity
          activeOpacity={1}
          onPress={onClose}
          style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }}
        />

        <SafeAreaView edges={["bottom"]} style={{ maxHeight: "88%" }}>
          <View
            style={{
              marginHorizontal: wp(compact ? "3.2%" : "4.2%"),
              marginBottom: hp("1.2%"),
              borderRadius: wp("7%"),
              overflow: "hidden",
              backgroundColor: isLight
                ? "rgba(247,244,236,0.92)"
                : "rgba(18,17,14,0.92)",
              borderWidth: 1,
              borderColor: isLight
                ? "rgba(255,255,255,0.72)"
                : "rgba(255,255,255,0.10)",
              shadowColor: "#000000",
              shadowOpacity: 0.28,
              shadowRadius: 28,
              shadowOffset: { width: 0, height: 16 },
              elevation: 12,
            }}
          >
            <BlurView
              intensity={isLight ? 48 : 68}
              tint={isLight ? "light" : "dark"}
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                top: 0,
                bottom: 0,
              }}
            />

            <LinearGradient
              pointerEvents="none"
              colors={
                isLight
                  ? [
                      "rgba(255,255,255,0.52)",
                      "rgba(248,241,212,0.16)",
                      "rgba(255,255,255,0.08)",
                    ]
                  : [
                      "rgba(255,255,255,0.12)",
                      "rgba(232,199,90,0.025)",
                      "rgba(0,0,0,0.14)",
                    ]
              }
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                top: 0,
                bottom: 0,
              }}
            />

            <View
              style={{
                alignSelf: "center",
                width: wp("11%"),
                height: 4,
                borderRadius: 99,
                marginTop: hp("1.2%"),
                backgroundColor: isLight
                  ? "rgba(23,20,11,0.14)"
                  : "rgba(255,255,255,0.16)",
              }}
            />

            <View
              style={{
                paddingHorizontal: wp("5%"),
                paddingTop: hp("2%"),
                paddingBottom: hp("1.55%"),
              }}
            >
              <View
                style={{
                  alignSelf: "flex-start",
                  borderRadius: 999,
                  paddingHorizontal: wp("2.8%"),
                  paddingVertical: hp("0.45%"),
                  backgroundColor: isLight
                    ? "rgba(232,199,90,0.18)"
                    : "rgba(232,199,90,0.12)",
                }}
              >
                <Text
                  style={{
                    color: gold,
                    fontSize: wp("2.55%"),
                    fontFamily: FONT.bold,
                    letterSpacing: 0.75,
                  }}
                >
                  {content.eyebrow}
                </Text>
              </View>

              <Text
                style={{
                  color: textColor,
                  fontSize: wp(compact ? "6.1%" : "6.5%"),
                  lineHeight: wp(compact ? "7.2%" : "7.6%"),
                  fontFamily: FONT.bold,
                  letterSpacing: -0.65,
                  marginTop: hp("1.2%"),
                }}
              >
                {content.title}
              </Text>

              <Text
                style={{
                  color: subtextColor,
                  fontSize: wp("3.45%"),
                  lineHeight: wp("5.15%"),
                  fontFamily: FONT.regular,
                  marginTop: hp("0.55%"),
                }}
              >
                {content.subtitle}
              </Text>
            </View>

            <View style={{ height: 1, backgroundColor: dividerColor }} />

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{
                paddingHorizontal: wp("5%"),
                paddingTop: hp("0.6%"),
                paddingBottom: hp("1.2%"),
              }}
            >
              {content.sections.map((section, index) => (
                <View
                  key={section.title}
                  style={{
                    paddingVertical: hp("1.55%"),
                    borderBottomWidth: index === content.sections.length - 1 ? 0 : 1,
                    borderBottomColor: dividerColor,
                  }}
                >
                  <Text
                    style={{
                      color: textColor,
                      fontSize: wp("3.75%"),
                      fontFamily: FONT.semiBold,
                      letterSpacing: -0.15,
                    }}
                  >
                    {section.title}
                  </Text>

                  <Text
                    style={{
                      color: subtextColor,
                      fontSize: wp("3.3%"),
                      lineHeight: wp("5.05%"),
                      fontFamily: FONT.regular,
                      marginTop: hp("0.55%"),
                    }}
                  >
                    {section.body}
                  </Text>
                </View>
              ))}
            </ScrollView>

            <View
              style={{
                paddingHorizontal: wp("5%"),
                paddingTop: hp("1.1%"),
                paddingBottom: hp("1.5%"),
                borderTopWidth: 1,
                borderTopColor: dividerColor,
              }}
            >
              <TouchableOpacity
                onPress={onClose}
                activeOpacity={0.82}
                style={{
                  minHeight: hp("5.8%"),
                  borderRadius: wp("4.2%"),
                  alignItems: "center",
                  justifyContent: "center",
                  overflow: "hidden",
                  backgroundColor: isLight
                    ? "rgba(23,20,11,0.92)"
                    : "rgba(232,199,90,0.14)",
                  borderWidth: 1,
                  borderColor: isLight
                    ? "rgba(23,20,11,0.12)"
                    : "rgba(232,199,90,0.20)",
                }}
              >
                <LinearGradient
                  pointerEvents="none"
                  colors={
                    isLight
                      ? ["rgba(255,255,255,0.08)", "rgba(255,255,255,0)"]
                      : ["rgba(232,199,90,0.08)", "rgba(255,255,255,0.015)"]
                  }
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={{
                    position: "absolute",
                    left: 0,
                    right: 0,
                    top: 0,
                    bottom: 0,
                  }}
                />

                <Text
                  style={{
                    color: isLight ? "#FFFFFF" : gold,
                    fontSize: wp("3.75%"),
                    fontFamily: FONT.semiBold,
                    letterSpacing: -0.1,
                  }}
                >
                  Tutup
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}
