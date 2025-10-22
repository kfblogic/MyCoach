import React, { ReactNode } from "react";
import { Platform, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import MaskedView from "@react-native-masked-view/masked-view";

interface Props {
  children: ReactNode;
  style?: any;
}

export const GradientText = ({ children, style }: Props) => {
  const gradientColors = ["#E7CA66", "#C79B44", "#BA8D3A"];

  if (Platform.OS === "web") {
    return (
      <Text
        style={[
          style,
          {
            backgroundImage: `linear-gradient(90deg, ${gradientColors.join(", ")})`,
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
          },
        ]}
        className=""
      >
        {children}
      </Text>
    );
  }

  return (
    <View className="">
      <MaskedView
        maskElement={
          <Text
            style={[
              style,
              {
                backgroundColor: "transparent",
                color: "black",
              },
            ]}
            className="bg-transparent text-black"
          >
            {children}
          </Text>
        }
      >
        <LinearGradient
          colors={["#E7CA66", "#C79B44", "#BA8D3A"]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          className=""
        >
          <Text
            style={[
              style,
              {
                opacity: 0,
              },
            ]}
            className="opacity-0"
          >
            {children}
          </Text>
        </LinearGradient>
      </MaskedView>
    </View>
  );
};
