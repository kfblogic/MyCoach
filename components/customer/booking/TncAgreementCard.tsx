// components/customer/booking/TncAgreementCard.tsx — Figma_Customer/Home/Checkout*.png
import React from "react";
import { View, Text, TouchableOpacity } from "react-native";

import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import { heightPercentageToDP as hp } from "react-native-responsive-screen";
import { svgIcon } from "@lib/icons";
import CheckSvg from "@icons/check.svg";
import ChevronRightSvg from "@icons/chevron-right.svg";

const CheckIcon = svgIcon(CheckSvg);
const ChevronRightIcon = svgIcon(ChevronRightSvg);

type Props = {
  accepted: boolean;
  onPress: () => void;
};

const TncAgreementCard: React.FC<Props> = ({ accepted, onPress }) => {
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      style={{
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: C.surface,
        borderRadius: cw(3.2),
        paddingVertical: cw(3.4),
        paddingHorizontal: cw(3.6),
        marginBottom: hp("1.6%"),
      }}
    >
      <View
        style={{
          width: cw(4.6),
          height: cw(4.6),
          borderRadius: cw(1),
          borderWidth: 1,
          borderColor: accepted ? C.primary : C.textSecondary,
          backgroundColor: accepted ? C.primary : "transparent",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {accepted ? <CheckIcon size={cw(3.2)} color={C.bg} /> : null}
      </View>

      <Text
        style={{
          flex: 1,
          fontFamily: F.body,
          fontSize: cw(3.6),
          color: C.textPrimary,
          marginLeft: cw(3),
        }}
      >
        I agree to the booking terms and conditions
      </Text>

      <ChevronRightIcon size={cw(4)} color={C.textSecondary} />
    </TouchableOpacity>
  );
};

export default TncAgreementCard;
