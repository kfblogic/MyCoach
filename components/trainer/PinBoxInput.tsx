// components/trainer/PinBoxInput.tsx
import React, { useRef } from "react";
import { View, Text, TextInput, TouchableWithoutFeedback } from "react-native";

/**
 * Shared PIN box row (Figma_Trainer style): square boxes bound to a
 * hidden native TextInput — relies on the device's own numeric keyboard,
 * no custom on-screen keypad is rendered.
 */
export default function PinBoxInput({
  value,
  onChangeText,
  length = 6,
  autoFocus = true,
}: {
  value: string;
  onChangeText: (v: string) => void;
  length?: number;
  autoFocus?: boolean;
}) {
  const inputRef = useRef<TextInput>(null);

  return (
    <TouchableWithoutFeedback onPress={() => inputRef.current?.focus()}>
      <View className="flex-row justify-between items-center mx-auto w-full max-w-[340px]" style={{ position: "relative" }}>
        {[...Array(length)].map((_, index) => {
          const filled = value[index];
          const isActiveDigit = index === value.length - 1;
          return (
            <View
              key={index}
              className={`w-12 h-14 rounded-2xl items-center justify-center border ${
                filled ? "border-[#E7CA66] bg-[#1C1A14]" : "border-[#2A2A2A] bg-[#141414]"
              }`}
            >
              <Text className="text-white text-2xl font-bold">
                {filled ? (isActiveDigit ? filled : "•") : ""}
              </Text>
            </View>
          );
        })}
        <TextInput
          ref={inputRef}
          value={value}
          onChangeText={(t) => onChangeText(t.replace(/[^0-9]/g, "").slice(0, length))}
          keyboardType="number-pad"
          maxLength={length}
          autoFocus={autoFocus}
          style={{ position: "absolute", opacity: 0, width: "100%", height: "100%" }}
        />
      </View>
    </TouchableWithoutFeedback>
  );
}
