import React from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  useWindowDimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { LogoMark } from "../../components/LogoMark";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import { RFValue } from "react-native-responsive-fontsize";
import { LogoMarkSmall } from "../../components/LogoMarkSmall";

export default function SignUpCustomer() {
  const { width } = useWindowDimensions();
  const isTablet = width >= 768;

  return (
    <LinearGradient
      colors={["#000000", "#1C1B1B", "#0D0D0D"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
      style={styles.container}
    >
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "center",
          paddingVertical: hp("5%"),
        }}
        showsVerticalScrollIndicator={false}
      >


   
        <View style={styles.progressBar}>
          <View style={styles.progressActive} />
          <View style={styles.progressInactive} />
        </View>

  
        <Text style={styles.title}>Sign Up Customer</Text>

  
        <View style={styles.formContainer}>
          <TextInput
            placeholder="Enter your full name"
            placeholderTextColor="#d3c49c"
            style={styles.input}
          />
          <TextInput
            placeholder="Email"
            placeholderTextColor="#d3c49c"
            style={styles.input}
          />
          <TextInput
            placeholder="Password"
            placeholderTextColor="#d3c49c"
            secureTextEntry
            style={styles.input}
          />
          <TextInput
            placeholder="Nomor Telepon"
            placeholderTextColor="#d3c49c"
            keyboardType="phone-pad"
            style={styles.input}
          />
        </View>

        {/* BUTTON */}
        <TouchableOpacity activeOpacity={0.9}>
          <LinearGradient
            colors={["#E7CA66", "#C79B44", "#B8860B"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.button}
          >
            <Text style={styles.buttonText}>SIGN UP</Text>
          </LinearGradient>
        </TouchableOpacity>

        {/* FOOTER */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>
            Have an account? <Text style={styles.loginLink}>Log in</Text>
          </Text>
        </View>
      </ScrollView>
      <View style={styles.logoContainer}>
          <LogoMarkSmall size={wp(isTablet ? "5%" : "10%")} />
        </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  logoContainer: {
    alignItems: "center",
    marginBottom: hp("-1%"),
  },
  progressBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: hp("4%"),
    marginTop: hp("1%"),
  },
  progressActive: {
    width: wp("35%"),
    height: 3,
    backgroundColor: "#4C4C4C",
    borderRadius: 5,
  },
  progressInactive: {
    width: wp("35%"),
    height: 3,
    backgroundColor: "#ffffff",
    opacity: 0.6,
    borderRadius: 5,
  },
  title: {
    textAlign: "center",
    color: "#C79B44",
    fontSize: RFValue(20),
    fontWeight: "700",
    marginBottom: hp("3%"),
  },
  formContainer: {
    paddingHorizontal: wp("10%"),
  },
  input: {
    backgroundColor: "#1C1B1B",
    borderWidth: 1,
    borderColor: "#C79B44",
    borderRadius: 12,
    paddingVertical: hp("2%"),
    paddingHorizontal: wp("4%"),
    color: "#F3E8C9",
    fontSize: RFValue(14),
    marginBottom: hp("2%"),
  },
  button: {
    width: wp("80%"),
    alignSelf: "center",
    paddingVertical: hp("2%"),
    borderRadius: 30,
    alignItems: "center",
    marginTop: hp("5%"),
  },
  buttonText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: RFValue(14),
  },
  footer: {
    alignItems: "center",
    marginTop: hp("3%"),
  },
  footerText: {
    color: "#C79B44",
    fontSize: RFValue(12),
  },
  loginLink: {
    color: "#E5C880",
    textDecorationLine: "underline",
    fontWeight: "600",
  },
});
