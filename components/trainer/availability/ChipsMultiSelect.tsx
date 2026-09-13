import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { C } from "@components/auth/AuthTokens";

type Props = {
  title: string;
  items: string[];
  value: string[];
  onChange: (next: string[]) => void;
};

export default function ChipsMultiSelect(props: Props) {
  const { title, items, value, onChange } = props;

  const toggle = (item: string) => {
    onChange(value.includes(item) ? value.filter((x) => x !== item) : [...value, item]);
  };

  return (
    <View>
      <Text style={{ color: C.primary, marginTop: 24, marginBottom: 8, fontWeight: "600", fontSize: 18 }}>{title}</Text>
      <View className="flex-row flex-wrap gap-2">
        {items.map((item) => {
          const active = value.includes(item);
          return (
            <TouchableOpacity
              key={item}
              onPress={() => toggle(item)}
              className="px-4 py-2 rounded-full border"
              style={{
                backgroundColor: active ? C.primary : C.surfaceAlt,
                borderColor: active ? C.primary : C.border,
              }}
              activeOpacity={0.9}
            >
              <Text style={{ fontWeight: "600", color: active ? C.bg : C.primary }}>{item}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}
