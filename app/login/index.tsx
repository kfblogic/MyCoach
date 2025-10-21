import React from "react";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { useLocalSearchParams } from "expo-router";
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
  const { role } = useLocalSearchParams<{ role?: string }>();
  const h = useFadeSlide(0, 10, 380);
  const f1 = useFadeSlide(80, 16, 420);
  const f2 = useFadeSlide(140, 18, 420);
  const btn = useFadeSlide(200, 22, 420);

  return (
    <LinearGradient
      colors={["#000000", "#1C1B1B", "#0D0D0D"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
      style={styles.container}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContainer}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.innerContainer}>

            <AnimatedContainer style={h}>
              <View style={styles.logoContainer}>
                <LogoMark size={wp("25%")} />
              </View>
            </AnimatedContainer>


            <AnimatedContainer style={f1}>
              <TextInput
                placeholder="Enter your email"
                placeholderTextColor="#d3c49c"
                style={styles.input}
              />
            </AnimatedContainer>

            <AnimatedContainer style={f2}>
              <TextInput
                placeholder="Enter your password"
                placeholderTextColor="#d3c49c"
                secureTextEntry
                style={styles.input}
              />
              <TouchableOpacity>
                <Text style={styles.forgotText}>Forgot Password?</Text>
              </TouchableOpacity>
            </AnimatedContainer>

            <AnimatedContainer style={btn}>
              <View style={styles.buttonRow}>
                <TouchableOpacity activeOpacity={0.9}>
                  <LinearGradient
                    colors={["#E7CA66", "#C79B44", "#B8860B"]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.loginButton}
                  >
                    <Text style={styles.loginText}>LOGIN</Text>
                  </LinearGradient>
                </TouchableOpacity>
                <FingerPrintIcon
                  color="#C79B44"
                  size={RFValue(36)}
                  style={styles.fingerLogo}
                />
              </View>
            </AnimatedContainer>

            <View style={styles.footer}>
              <Text style={styles.footerText}>
                Don’t have an account?{" "}
                <Text style={styles.registerText}>Register here</Text>
              </Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContainer: {
    flexGrow: 1,
    justifyContent: "center",
  },
  innerContainer: {
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: wp("7%"),
    paddingVertical: hp("5%"),
  },
  logoContainer: {
    alignItems: "center",
    marginBottom: hp("6%"),
  },
  input: {
    backgroundColor: "#7A6430",
    borderRadius: wp("3%"),
    paddingHorizontal: wp("4%"),
    paddingVertical: hp("1.8%"),
    color: "#F3E8C9",
    fontSize: RFValue(15),
    marginBottom: hp("2%"),
    width: wp("85%"),
  },
  forgotText: {
    color: "#C79B44",
    textAlign: "right",
    fontSize: RFValue(12),
    width: wp("85%"),
  },
  buttonRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: hp("3%"),
    gap: wp("2%"),
  },
  loginButton: {
    width: wp("55%"),
    paddingVertical: hp("1.8%"),
    borderRadius: wp("8%"),
    alignItems: "center",
  },
  fingerLogo: {
    marginTop: hp("0.5%"),
  },
  loginText: {
    color: "#fff",
    fontWeight: "600",
    fontSize: RFValue(15),
  },
  footer: {
    alignItems: "center",
    marginTop: hp("5%"),
  },
  footerText: {
    color: "#C79B44",
    fontSize: RFValue(12),
    textAlign: "center",
  },
  registerText: {
    color: "#E5C880",
    fontWeight: "600",
  },
});
