import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { useTheme } from "@hooks/useTheme";

type Props = {
  title: string;
  items: string[];
  value: string[];
  onChange: (next: string[]) => void;
};

export default function ChipsMultiSelect(props: Props) {
  const { title, items, value, onChange } = props;
  const { colors } = useTheme();

  const toggle = (item: string) => {
    onChange(value.includes(item) ? value.filter((x) => x !== item) : [...value, item]);
  };

  return (
    <View>
      <Text className="text-[#E7CA66] mt-6 mb-2 font-semibold text-lg">{title}</Text>
      <View className="flex-row flex-wrap gap-2">
        {items.map((item) => {
          const active = value.includes(item);
          return (
            <TouchableOpacity
              key={item}
              onPress={() => toggle(item)}
              className="px-4 py-2 rounded-full border"
              style={{
                backgroundColor: active ? "#E7CA66" : colors.input,
                borderColor: active ? "#E7CA66" : colors.border,
              }}
              activeOpacity={0.9}
            >
              <Text className={`font-semibold ${active ? "text-black" : "text-[#E7CA66]"}`}>{item}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}
