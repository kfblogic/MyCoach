// components/customer/booking/PaymentSummaryCard.tsx — Figma_Customer/Home/Payment Details.png
import React from "react";
import { View, Text } from "react-native";

import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";

type Props = {
  sessionsCount: number;
  isPackagePay: boolean;
  isLoyaltyPay: boolean;
  serviceCategoryName?: string;
  packageAvailable: number | null;

  subtotal: number;
  taxRate: number;
  tax: number;
  serviceFeeApplied: number;
  total: number;

  pointsNeeded: number;
};

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: cw(2) }}>
      <Text style={{ fontFamily: F.body, fontSize: cw(3.6), color: strong ? C.textPrimary : C.textSecondary }}>
        {label}
      </Text>
      <Text style={{ fontFamily: strong ? F.bodySemiBold : F.body, fontSize: cw(3.8), color: C.textPrimary }}>
        {value}
      </Text>
    </View>
  );
}

const rupiah = (v: number) => `Rp ${Math.round(v).toLocaleString("id-ID")}`;

export const PaymentSummaryCard: React.FC<Props> = ({
  sessionsCount,
  isPackagePay,
  isLoyaltyPay,
  serviceCategoryName,
  packageAvailable,
  subtotal,
  tax,
  serviceFeeApplied,
  total,
  pointsNeeded,
}) => {
  if (isPackagePay) {
    return (
      <View>
        <Row label="Package Sessions" value={`${sessionsCount} session`} />
        <Row label="Category" value={serviceCategoryName || "-"} />
        {typeof packageAvailable === "number" ? (
          <Row
            label="Remaining after booking"
            value={`${Math.max(packageAvailable - sessionsCount, 0)} session`}
          />
        ) : null}
        <View style={{ height: 1, backgroundColor: C.divider, marginVertical: cw(1.6) }} />
        <Row label="Total" value="Rp 0" strong />
      </View>
    );
  }

  return (
    <View>
      {isLoyaltyPay && pointsNeeded > 0 ? (
        <Row label="Points used" value={`${pointsNeeded.toLocaleString("id-ID")} Pts`} />
      ) : null}
      <Row label="Service" value={rupiah(subtotal)} />
      <Row label="Tax" value={rupiah(tax)} />
      <Row label="Service Fee" value={rupiah(serviceFeeApplied)} />
      <View style={{ height: 1, backgroundColor: C.divider, marginVertical: cw(1.6) }} />
      <Row label="Total" value={rupiah(total)} strong />
    </View>
  );
};

export default PaymentSummaryCard;
