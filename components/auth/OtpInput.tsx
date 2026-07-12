import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { RFValue } from "react-native-responsive-fontsize";
import { C, F } from "./AuthTokens";
import { BackspaceIcon } from "react-native-heroicons/outline";

const LENGTH = 6;
const KEYS = [
  ["1", "2", "3"],
  ["4", "5", "6"],
  ["7", "8", "9"],
  ["", "0", "DEL"],
];

type Props = {
  value: string;
  onChange: (next: string) => void;
  onComplete?: (code: string) => void;
};

export default function OtpInput({ value, onChange, onComplete }: Props) {
  const digits = value.padEnd(LENGTH, " ").split("").slice(0, LENGTH);

  const pressKey = (key: string) => {
    if (key === "") return;
    if (key === "DEL") {
      onChange(value.slice(0, -1));
      return;
    }
    if (value.length >= LENGTH) return;
    const next = value + key;
    onChange(next);
    if (next.length === LENGTH) onComplete?.(next);
  };

  return (
    <View>
      <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: hp("3%") }}>
        {digits.map((d, i) => {
          const filled = d.trim().length > 0;
          const active = i === value.length;
          return (
            <View
              key={i}
              style={{
                width: wp("12%"),
                height: wp("12%"),
                borderRadius: 12,
                backgroundColor: C.surface,
                borderWidth: 1,
                borderColor: active ? C.borderFocus : C.border,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(20), color: C.textPrimary }}>
                {filled ? d : ""}
              </Text>
            </View>
          );
        })}
      </View>

      <View style={{ gap: 10 }}>
        {KEYS.map((row, ri) => (
          <View key={ri} style={{ flexDirection: "row", gap: 10 }}>
            {row.map((key, ci) => {
              if (key === "") return <View key={ci} style={{ flex: 1 }} />;
              const isDel = key === "DEL";
              return (
                <TouchableOpacity
                  key={ci}
                  activeOpacity={0.75}
                  onPress={() => pressKey(key)}
                  style={{
                    flex: 1,
                    height: hp("6.5%"),
                    borderRadius: 12,
                    backgroundColor: isDel ? "transparent" : C.textPrimary,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {isDel ? (
                    <BackspaceIcon size={22} color={C.textSecondary} />
                  ) : (
                    <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(18), color: C.bg }}>{key}</Text>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}
