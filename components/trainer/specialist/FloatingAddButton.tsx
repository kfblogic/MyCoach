import React from "react";
import { TouchableOpacity, Text } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { PlusCircleIcon } from "react-native-heroicons/solid";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";

export default function FloatingAddButton({ onPress }: { onPress: () => void }) {
  return (
    <TouchableOpacity
      activeOpacity={0.9}
      onPress={onPress}
      style={{
        position: "absolute",
        bottom: hp(3.5),
        alignSelf: "center",
        borderRadius: 50,
        overflow: "hidden",
      }}
    >
      <LinearGradient
        colors={["#E7CA66", "#D4A846"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          paddingHorizontal: wp(6),
          paddingVertical: hp(1.8),
          borderRadius: 50,
        }}
      >
        <PlusCircleIcon size={wp(5.5)} color="#111" />
        <Text
          style={{
            marginLeft: wp(1.2),
            fontSize: wp(3.7),
            fontWeight: "700",
            color: "#111",
          }}
        >
          Tambah Jasa
        </Text>
      </LinearGradient>
    </TouchableOpacity>
  );
}
