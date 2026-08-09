// components/ui/PinBoxInput.tsx
import React, { useEffect, useRef } from "react";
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
  /**
   * Jeda sebelum minta fokus. Default 120ms cukup untuk layar biasa; di dalam
   * <Modal> Android fokus yang diminta terlalu cepat diabaikan sistem sehingga
   * keyboard tidak muncul sama sekali — pemanggil di modal menaikkan nilainya.
   */
  focusDelayMs = 120,
}: {
  value: string;
  onChangeText: (v: string) => void;
  length?: number;
  autoFocus?: boolean;
  focusDelayMs?: number;
}) {
  const inputRef = useRef<TextInput>(null);

  // Callers remount this via `key={step}` to clear the field between steps
  // (enter PIN -> confirm PIN). The `autoFocus` prop alone does not reliably
  // bring the keyboard back on that remount, so focus explicitly once mounted.
  useEffect(() => {
    if (!autoFocus) return;
    const id = setTimeout(() => inputRef.current?.focus(), focusDelayMs);
    return () => clearTimeout(id);
  }, [autoFocus, focusDelayMs]);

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
