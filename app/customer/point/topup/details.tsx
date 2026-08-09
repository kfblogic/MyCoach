// app/customer/point/topup/details.tsx — Figma_Customer/Home/Top Up Details.png
import React, { useMemo, useState } from "react";
import { View, Text, TouchableOpacity, ScrollView } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import HeaderActions, { useHeaderContentTop } from "@ui/BackChatHeader";
import { PaymentWebviewModal } from "@components/modal/PaymentWebviewModal";
import { showAppAlert } from "@components/ui/AppAlert";
import { useProfile } from "@hooks/useProfile";
import { usePaymentSettings } from "@hooks/customer/usePaymentSettings";
import { useCreatePointTopup } from "@hooks/customer/usePointTopup";
import { CUSTOMER_POINT_IDR } from "@lib/customer/points";
import { requireCustomerPin } from "@lib/customer/pinGate";
import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import { heightPercentageToDP as hp } from "react-native-responsive-screen";
import { svgIcon } from "@lib/icons";
import WalletSvg from "@icons/wallet.svg";

const WalletIcon = svgIcon(WalletSvg);
const H_PAD = cw(4.3);

function rupiah(v: number): string {
  return `Rp ${Math.round(v).toLocaleString("id-ID")}`;
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: cw(2.2) }}>
      <Text style={{ fontFamily: F.body, fontSize: cw(3.7), color: strong ? C.textPrimary : C.textSecondary }}>
        {label}
      </Text>
      <Text
        style={{
          fontFamily: strong ? F.bodySemiBold : F.body,
          fontSize: cw(3.9),
          color: C.textPrimary,
        }}
      >
        {value}
      </Text>
    </View>
  );
}

export default function TopUpDetails() {
  const { points: pointsParam } = useLocalSearchParams<{ points?: string }>();
  const { user } = useProfile();
  const headerTop = useHeaderContentTop();
  const insets = useSafeAreaInsets();
  const { topupServiceFee } = usePaymentSettings();
  const { createTopup, creating } = useCreatePointTopup();

  const [redirectUrl, setRedirectUrl] = useState<string | null>(null);
  const [orderId, setOrderId] = useState<string | null>(null);

  const points = Math.max(0, Number(pointsParam ?? 0));
  const subtotal = useMemo(() => points * CUSTOMER_POINT_IDR, [points]);
  const total = subtotal + topupServiceFee;

  const startPayment = async () => {
    if (!user?.id || points < 1) return;
    // Top up memakai uang asli — otorisasi dengan PIN dulu.
    if (!(await requireCustomerPin())) return;
    const created = await createTopup(user.id, points);
    if (!created) {
      showAppAlert({ type: "error", title: "Gagal", message: "Tidak bisa membuat transaksi top up." });
      return;
    }
    setOrderId(created.order_id);
    setRedirectUrl(created.redirect_url);
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <HeaderActions backTo="back" title="Top Up Details" forceDark hideChat />

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: H_PAD, paddingTop: headerTop, paddingBottom: hp("14%") }}
        showsVerticalScrollIndicator={false}
      >
        <Row label="Total Top Up" value={rupiah(subtotal)} />
        <Row label="Service Fee" value={rupiah(topupServiceFee)} />
        <View style={{ height: 1, backgroundColor: C.divider, marginVertical: cw(1.6) }} />
        <Row label="Total" value={rupiah(total)} strong />

        <Text style={{ fontFamily: F.body, fontSize: cw(3.5), color: C.textSecondary, marginTop: hp("2%") }}>
          Payment Method
        </Text>

        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: cw(3.4),
            backgroundColor: C.surface,
            borderRadius: cw(2.6),
            paddingVertical: cw(3.6),
            paddingHorizontal: cw(3.6),
            marginTop: cw(2.4),
          }}
        >
          <WalletIcon size={cw(6.4)} color={C.primary} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: F.bodyMedium, fontSize: cw(4), color: C.textPrimary }}>Online Payment</Text>
            <Text style={{ fontFamily: F.body, fontSize: cw(3.1), color: C.textSecondary, marginTop: cw(0.6) }}>
              QRIS / others payment method
            </Text>
            <Text style={{ fontFamily: F.body, fontSize: cw(3.1), color: C.textMuted }}>
              Tax & Service Fee Included
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* CTA sticky — paddingBottom wajib menambah inset supaya tidak tertimpa navbar Android */}
      <View
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          paddingHorizontal: H_PAD,
          paddingTop: cw(3),
          paddingBottom: insets.bottom + cw(3),
          backgroundColor: C.bg,
          borderTopWidth: 1,
          borderTopColor: C.divider,
        }}
      >
        <TouchableOpacity
          activeOpacity={0.85}
          disabled={creating || points < 1}
          onPress={startPayment}
          style={{
            backgroundColor: creating ? C.primaryHover : C.primary,
            borderRadius: cw(3.2),
            paddingVertical: cw(4),
            alignItems: "center",
          }}
        >
          <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(4.2), color: C.bg }}>
            {creating ? "Memproses…" : "Top Up"}
          </Text>
        </TouchableOpacity>
      </View>

      <PaymentWebviewModal
        visible={!!redirectUrl}
        redirectUrl={redirectUrl}
        bookingId={orderId ?? ""}
        title="Top Up Poin"
        onClose={() => setRedirectUrl(null)}
        onFinish={() => {
          setRedirectUrl(null);
          router.replace({ pathname: "/customer/point/topup/result", params: { orderId: orderId ?? "" } });
        }}
      />
    </View>
  );
}
