import React from "react";
import { Text, TouchableOpacity, ViewStyle, Platform } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

interface Props {
  title: string;
  onPress?: () => void;
  style?: ViewStyle;
  disabled?: boolean;
}

export const GradientButton = ({ title, onPress, style, disabled }: Props) => {
  return (
    <TouchableOpacity
      activeOpacity={0.9}
      onPress={onPress}
      style={[{ width: "100%", alignSelf: "center" }, style]}
      disabled={disabled}
    >
      <LinearGradient
        colors={["#E7CA66", "#C79B44", "#B8860B"] as const}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          borderRadius: 9999,
          paddingVertical: 14,
          alignItems: "center",
          justifyContent: "center",
          shadowColor: "#000",
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.25,
          shadowRadius: 3.5,
          elevation: 5,
        }}
      >
        <Text
          className="text-white"
          style={{
            letterSpacing: 1,
            fontSize: 16,
            fontWeight: Platform.OS === "ios" ? "700" : "600",
          }}
        >
          {title}
        </Text>
      </LinearGradient>
    </TouchableOpacity>
  );
};
