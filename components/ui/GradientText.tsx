import React, { ReactNode } from "react";
import { Platform, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import MaskedView from "@react-native-masked-view/masked-view";

interface Props {
  children: ReactNode;
  style?: any;
}

export const GradientText = ({ children, style }: Props) => {
  const gradientColors = ["#FFD700", "#DAA520", "#B8860B"];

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
      >
        {children}
      </Text>
    );
  }

  return (
    <View>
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
          colors={["#FFD700", "#DAA520", "#B8860B"]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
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
