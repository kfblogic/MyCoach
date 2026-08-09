// components/customer/booking/PaymentMethodSelector.tsx
// Figma_Customer/Home/Choose Payment Method.png
import React, { useEffect } from "react";
import { View, Text, TouchableOpacity } from "react-native";

import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import { svgIcon } from "@lib/icons";
import WalletSvg from "@icons/wallet.svg";
import CoinsSvg from "@icons/coins.svg";
import PackageSessionSvg from "@icons/package-session.svg";

const WalletIcon = svgIcon(WalletSvg);
const CoinsIcon = svgIcon(CoinsSvg);
const PackageSessionIcon = svgIcon(PackageSessionSvg);

export type PayMode = "online" | "package" | "loyalty";

type Props = {
  payMode: PayMode;
  onChange: (mode: PayMode) => void;

  canUsePackage: boolean;
  canUseLoyalty: boolean;

  packageAvailable: number | null;
  sessionsCount: number;

  loyaltyPoints: number | null;
  pointsNeeded: number;

  /** Masuk dari halaman package-session → paksa mode paket. */
  forcePackage?: boolean;
  /** Nonaktifkan opsi online (tetap tampil). */
  disableOnline?: boolean;
};

function MethodRow({
  Icon,
  title,
  lines,
  active,
  disabled,
  onPress,
}: {
  Icon: React.ComponentType<{ size?: number; color?: string }>;
  title: string;
  lines: string[];
  active: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      disabled={disabled}
      onPress={onPress}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: cw(3.4),
        backgroundColor: active ? C.surface : "transparent",
        borderRadius: cw(2.6),
        paddingVertical: cw(3.4),
        paddingHorizontal: cw(3.6),
        opacity: disabled ? 0.45 : 1,
      }}
    >
      <Icon size={cw(6.2)} color={disabled ? C.textMuted : C.primary} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: F.bodyMedium, fontSize: cw(4), color: disabled ? C.textMuted : C.textPrimary }}>
          {title}
        </Text>
        {lines.map((line) => (
          <Text key={line} style={{ fontFamily: F.body, fontSize: cw(3.1), color: C.textMuted, marginTop: cw(0.6) }}>
            {line}
          </Text>
        ))}
      </View>
    </TouchableOpacity>
  );
}

const PaymentMethodSelector: React.FC<Props> = ({
  payMode,
  onChange,
  canUsePackage,
  canUseLoyalty,
  packageAvailable,
  sessionsCount,
  loyaltyPoints,
  pointsNeeded,
  forcePackage = false,
  disableOnline = false,
}) => {
  useEffect(() => {
    if (forcePackage && payMode !== "package") onChange("package");
  }, [forcePackage, payMode, onChange]);

  return (
    <View style={{ gap: cw(1.6) }}>
      <MethodRow
        Icon={WalletIcon}
        title="Online Payment"
        lines={["QRIS / others payment method", "Tax & Service Fee Included"]}
        active={payMode === "online"}
        disabled={disableOnline}
        onPress={() => onChange("online")}
      />

      {canUsePackage ? (
        <MethodRow
          Icon={PackageSessionIcon}
          title="Package Sessions"
          lines={[
            `${packageAvailable ?? 0} session available`,
            sessionsCount > 0 ? `This booking uses ${sessionsCount} session` : "Choose a schedule first",
          ]}
          active={payMode === "package"}
          onPress={() => onChange("package")}
        />
      ) : null}

      <MethodRow
        Icon={CoinsIcon}
        title="Points"
        lines={[
          `${loyaltyPoints ?? 0} Available points`,
          pointsNeeded > 0 ? `Needs ${pointsNeeded.toLocaleString("id-ID")} points` : "",
        ].filter(Boolean)}
        active={payMode === "loyalty"}
        disabled={!canUseLoyalty}
        onPress={() => onChange("loyalty")}
      />
    </View>
  );
};

export default PaymentMethodSelector;
