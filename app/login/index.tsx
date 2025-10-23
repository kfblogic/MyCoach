import React from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { LogoMark } from "../../components/LogoMark";
import { AnimatedContainer, useFadeSlide } from "../../components/Ani";
import { FingerPrintIcon } from "react-native-heroicons/solid";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import { RFValue } from "react-native-responsive-fontsize";

export default function Login() {
  const { role } = useLocalSearchParams();
  const h = useFadeSlide(0, 10, 380);
  const f1 = useFadeSlide(80, 16, 420);
  const f2 = useFadeSlide(140, 18, 420);
  const btn = useFadeSlide(200, 22, 420);

  return (
    <LinearGradient
      colors={["#000000", "#1C1B1B", "#0D0D0D"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
      style={{flex: 1}}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{flex: 1}}
      >
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, justifyContent: "center" }}
          showsVerticalScrollIndicator={false}
        >
          <View
            className="justify-center items-center"
            style={{
              paddingHorizontal: wp("7%"),
              paddingVertical: hp("5%"),
            }}
          >
            {/* Logo */}
            <AnimatedContainer style={h}>
              <View
                className="items-center"
                style={{ marginBottom: hp("6%") }}
              >
                <LogoMark size={wp("25%")} />
              </View>
            </AnimatedContainer>

            {/* Email Input */}
            <AnimatedContainer style={f1}>
              <TextInput
                placeholder="Enter your email"
                placeholderTextColor="#d3c49c"
                className="w-full text-[#F3E8C9]"
                style={{
                  backgroundColor: "#7A6430",
                  borderRadius: wp("3%"),
                  paddingHorizontal: wp("4%"),
                  paddingVertical: hp("1.8%"),
                  fontSize: RFValue(15),
                  marginBottom: hp("2%"),
                  width: wp("85%"),
                }}
              />
            </AnimatedContainer>

            {/* Password Input */}
            <AnimatedContainer style={f2}>
              <TextInput
                placeholder="Enter your password"
                placeholderTextColor="#d3c49c"
                secureTextEntry
                className="text-[#F3E8C9]"
                style={{
                  backgroundColor: "#7A6430",
                  borderRadius: wp("3%"),
                  paddingHorizontal: wp("4%"),
                  paddingVertical: hp("1.8%"),
                  fontSize: RFValue(15),
                  marginBottom: hp("2%"),
                  width: wp("85%"),
                }}
              />
              <TouchableOpacity>
                <Text
                  className="text-right text-[#C79B44]"
                  style={{
                    fontSize: RFValue(12),
                    width: wp("85%"),
                  }}
                >
                  Forgot Password?
                </Text>
              </TouchableOpacity>
            </AnimatedContainer>

            {/* Button + Fingerprint */}
            <AnimatedContainer style={btn}>
              <View
                className="flex-row items-center justify-center"
                style={{
                  marginTop: hp("3%"),
                  gap: wp("2%"),
                }}
              >
                <TouchableOpacity activeOpacity={0.9}  onPress={() => router.push("/customer/HomeScreen")}>
                  <LinearGradient
                    colors={["#E7CA66", "#C79B44", "#B8860B"]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={{
                      alignItems: "center",
                      width: wp("55%"),
                      paddingVertical: hp("1.8%"),
                      borderRadius: wp("8%"),
                      // efek bayangan (biar tetap punya depth di iOS/Android)
                      shadowColor: "#000",
                      shadowOffset: { width: 0, height: 2 },
                      shadowOpacity: 0.25,
                      shadowRadius: 3.5,
                      elevation: 5,
                    }}
                  >
                    <Text
                      className="text-white font-semibold"
                      style={{ fontSize: RFValue(15) }}
                    >
                      LOGIN
                    </Text>
                  </LinearGradient>
                </TouchableOpacity>

                <FingerPrintIcon
                  color="#C79B44"
                  size={RFValue(36)}
                  style={{ marginTop: hp("0.5%") }}
                />
              </View>
            </AnimatedContainer>

            {/* Footer */}
            <View
              className="items-center"
              style={{ marginTop: hp("5%") }}
            >
              <Text
                className="text-[#C79B44] text-center"
                style={{ fontSize: RFValue(12) }}
              >
                Don’t have an account?{" "}
                <Text className="text-[#E5C880] font-semibold">
                  Register here
                </Text>
              </Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}
