// app/customer/point/topup/result.tsx — Figma_Customer/Home/Top Up Succesful.png
import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { router, useLocalSearchParams } from "expo-router";

import { useTopupStatus } from "@hooks/customer/usePointTopup";
import { CategoryLoader } from "@ui/CategoryLoader";
import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import { heightPercentageToDP as hp } from "react-native-responsive-screen";
import { svgIcon } from "@lib/icons";
import WalletCheckSvg from "@icons/wallet-check.svg";

const WalletCheckIcon = svgIcon(WalletCheckSvg);
const H_PAD = cw(4.3);

export default function TopUpResult() {
  const { orderId } = useLocalSearchParams<{ orderId?: string }>();
  const { status, points, loading } = useTopupStatus(orderId);

  const paid = status === "paid";

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, alignItems: "center", justifyContent: "center", paddingHorizontal: H_PAD }}>
      {loading ? (
        <CategoryLoader size={160} label="Memeriksa pembayaran…" />
      ) : (
        <>
          <WalletCheckIcon size={cw(20)} color={C.primary} />

          <Text
            style={{
              fontFamily: F.heading,
              fontSize: cw(7),
              color: C.textPrimary,
              letterSpacing: 0.5,
              marginTop: hp("2.4%"),
              textAlign: "center",
            }}
          >
            {paid ? "YOUR TOP UP SUCCESFUL" : "TOP UP BELUM SELESAI"}
          </Text>

          <Text
            style={{
              fontFamily: F.body,
              fontSize: cw(3.6),
              color: C.textSecondary,
              textAlign: "center",
              lineHeight: cw(5.6),
              marginTop: hp("1.2%"),
            }}
          >
            {paid
              ? `${points} poin sudah masuk ke akunmu dan siap dipakai untuk pembayaran booking.`
              : "Pembayaran belum terkonfirmasi. Poin otomatis masuk begitu pembayaran diterima."}
          </Text>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => router.replace("/customer")}
            style={{
              alignSelf: "stretch",
              backgroundColor: C.primary,
              borderRadius: cw(3.2),
              paddingVertical: cw(4),
              alignItems: "center",
              marginTop: hp("3%"),
            }}
          >
            <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(4.2), color: C.bg }}>Back to Home</Text>
          </TouchableOpacity>
        </>
      )}
    </View>
  );
}
