import React from "react";
import { Text, TouchableOpacity, ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

interface Props {
  title: string;
  onPress?: () => void;
  style?: ViewStyle;
}

export const GradientButton = ({ title, onPress, style }: Props) => {
  return (
    <TouchableOpacity activeOpacity={0.85} onPress={onPress} style={style}>
      <LinearGradient
        colors={["#E7CA66", "#C79B44", "#BA8D3A"]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={{ borderRadius: 999, paddingVertical: 14, alignItems: "center" }}
      >
        <Text style={{ color: "#000", fontSize: 16, fontWeight: "600" }}>{title}</Text>
      </LinearGradient>
    </TouchableOpacity>
  );
};
