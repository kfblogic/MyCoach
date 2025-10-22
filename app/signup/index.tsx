import React from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  useWindowDimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { LogoMarkSmall } from "../../components/LogoMarkSmall";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import { RFValue } from "react-native-responsive-fontsize";

export default function SignUpCustomer() {
  const { width } = useWindowDimensions();
  const isTablet = width >= 768;

  return (
    <LinearGradient
      colors={["#000000", "#1C1B1B", "#0D0D0D"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
      className="flex-1"
    >
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "center",
          paddingVertical: hp("5%"),
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Progress Bar */}
        <View className="flex-row items-center justify-center mb-[6%] mt-[1%]">
          <View
            style={{
              width: wp("35%"),
              height: 3,
              backgroundColor: "#4C4C4C",
              borderRadius: 5,
            }}
          />
          <View
            style={{
              width: wp("35%"),
              height: 3,
              backgroundColor: "#ffffff",
              borderRadius: 5,
            }}
          />
        </View>

        {/* Title */}
        <Text
          style={{ fontSize: RFValue(20) }}
          className="text-center text-[#C79B44] font-bold mb-[3%] mt-[10%]"
        >
          Sign Up Customer
        </Text>

        {/* Form */}
        <View style={{ paddingHorizontal: wp("10%") }}>
          <TextInput
            placeholder="Enter your full name"
            placeholderTextColor="#d3c49c"
            style={{
              fontSize: RFValue(14),
              paddingVertical: hp("2%"),
              paddingHorizontal: wp("4%"),
            }}
            className="bg-[#1C1B1B] border border-[#C79B44] rounded-xl text-[#F3E8C9] mb-[2%]"
          />
          <TextInput
            placeholder="Email"
            placeholderTextColor="#d3c49c"
            style={{
              fontSize: RFValue(14),
              paddingVertical: hp("2%"),
              paddingHorizontal: wp("4%"),
            }}
            className="bg-[#1C1B1B] border border-[#C79B44] rounded-xl text-[#F3E8C9] mb-[2%]"
          />
          <TextInput
            placeholder="Password"
            placeholderTextColor="#d3c49c"
            secureTextEntry
            style={{
              fontSize: RFValue(14),
              paddingVertical: hp("2%"),
              paddingHorizontal: wp("4%"),
            }}
            className="bg-[#1C1B1B] border border-[#C79B44] rounded-xl text-[#F3E8C9] mb-[2%]"
          />
          <TextInput
            placeholder="Nomor Telepon"
            placeholderTextColor="#d3c49c"
            keyboardType="phone-pad"
            style={{
              fontSize: RFValue(14),
              paddingVertical: hp("2%"),
              paddingHorizontal: wp("4%"),
            }}
            className="bg-[#1C1B1B] border border-[#C79B44] rounded-xl text-[#F3E8C9] mb-[2%]"
          />
        </View>

        {/* BUTTON */}
        <TouchableOpacity activeOpacity={0.9}>
          <LinearGradient
            colors={["#E7CA66", "#C79B44", "#B8860B"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              width: wp("80%"),
              alignSelf: "center",
              paddingVertical: hp("2%"),
              borderRadius: 30,
              marginTop: hp("5%"),
            }}
            className="items-center"
          >
            <Text
              style={{ fontSize: RFValue(14) }}
              className="text-white font-bold"
            >
              SIGN UP
            </Text>
          </LinearGradient>
        </TouchableOpacity>

        {/* FOOTER */}
        <View className="items-center mt-[3%]">
          <Text
            style={{ fontSize: RFValue(12) }}
            className="text-[#C79B44]"
          >
            Have an account?{" "}
            <Text className="text-[#E5C880] underline font-semibold">
              Log in
            </Text>
          </Text>
        </View>
      </ScrollView>

      {/* LOGO */}
      <View
        style={{ marginBottom: hp("-1%") }}
        className="items-center"
      >
        <LogoMarkSmall size={wp(isTablet ? "5%" : "10%")} />
      </View>
    </LinearGradient>
  );
}
