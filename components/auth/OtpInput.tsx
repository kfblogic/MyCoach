import React, { useRef } from "react";
import { View, Text, TextInput, TouchableWithoutFeedback } from "react-native";
import { widthPercentageToDP as wp } from "react-native-responsive-screen";
import { RFValue } from "react-native-responsive-fontsize";
import { C, F } from "./AuthTokens";

const LENGTH = 6;

type Props = {
  value: string;
  onChange: (next: string) => void;
  onComplete?: (code: string) => void;
  autoFocus?: boolean;
};

/**
 * 6-box OTP input bound to a hidden native TextInput — relies on the
 * device's own numeric keyboard, no custom on-screen keypad.
 */
export default function OtpInput({ value, onChange, onComplete, autoFocus = true }: Props) {
  const inputRef = useRef<TextInput>(null);
  const digits = value.padEnd(LENGTH, " ").split("").slice(0, LENGTH);

  const handleChange = (text: string) => {
    const next = text.replace(/[^0-9]/g, "").slice(0, LENGTH);
    onChange(next);
    if (next.length === LENGTH) onComplete?.(next);
  };

  return (
    <TouchableWithoutFeedback onPress={() => inputRef.current?.focus()}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 8, position: "relative" }}>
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
        <TextInput
          ref={inputRef}
          value={value}
          onChangeText={handleChange}
          keyboardType="number-pad"
          maxLength={LENGTH}
          autoFocus={autoFocus}
          style={{ position: "absolute", opacity: 0, width: "100%", height: "100%" }}
        />
      </View>
    </TouchableWithoutFeedback>
  );
}
