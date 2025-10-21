import React, { ReactNode } from "react";
import { Text } from "react-native";
import MaskedView from "@react-native-masked-view/masked-view";
import { LinearGradient } from "expo-linear-gradient";

interface Props {
  children: ReactNode;
  style?: any;
}

export const GradientText = ({ children, style }: Props) => {
  return (
    <MaskedView maskElement={<Text style={[{ color: "#fff" }, style]}>{children}</Text>}>
      <LinearGradient
        colors={["#E7CA66", "#C79B44", "#BA8D3A"]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={{ paddingHorizontal: 4 }}
      >
        <Text style={[style, { opacity: 0 }]}>{children}</Text>
      </LinearGradient>
    </MaskedView>
  );
};
