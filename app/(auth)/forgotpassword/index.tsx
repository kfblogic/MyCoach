import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Animated,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { RFValue } from "react-native-responsive-fontsize";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import { router, useLocalSearchParams } from "expo-router";
import { supabase } from "@lib/supabase";

/* ---------------------- Alert Message Component ---------------------- */
const AlertMessage = ({
  type,
  message,
}: {
  type: "success" | "error";
  message: string;
}) => {
  const fadeAnim = new Animated.Value(0);
  const translate = new Animated.Value(-10);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 250,
        useNativeDriver: true,
      }),
      Animated.timing(translate, {
        toValue: 0,
        duration: 250,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  return (
    <Animated.View
      style={{
        opacity: fadeAnim,
        transform: [{ translateY: translate }],
        paddingVertical: hp("1.2%"),
        paddingHorizontal: wp("4%"),
        borderRadius: 10,
        marginBottom: hp("1.5%"),
        backgroundColor: type === "success" ? "#084c40" : "#5c1f1f",
        borderLeftWidth: 4,
        borderLeftColor: type === "success" ? "#2bd4a8" : "#ff6b6b",
      }}
    >
      <Text
        style={{
          color: "#fff",
          fontSize: RFValue(12.5),
        }}
      >
        {message}
      </Text>
    </Animated.View>
  );
};

/* ---------------------- Main Forgot Password Page ---------------------- */
export default function ForgotPassword() {
  const { role } = useLocalSearchParams<{ role?: string }>();
  const effectiveRole = role === "trainer" ? "trainer" : "customer";

  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [successText, setSuccessText] = useState<string | null>(null);

  const submitEmail = async () => {
    setErrorText(null);
    setSuccessText(null);

    const trimmed = email.trim().toLowerCase();

    if (!trimmed) {
      return setErrorText("Email wajib diisi.");
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      return setErrorText("Format email tidak valid.");
    }

    try {
      setLoading(true);
      const redirectTo =
        "my-coach://forgotpassword/new-password";

      const { error } = await supabase.auth.resetPasswordForEmail(trimmed, {
        redirectTo,
      });

      if (error) {
        // Supabase sengaja kasih error generik, jangan bocorkan apakah email terdaftar
        logErrorToServer({
          error: error,
          tag: "ForgotPassword:submitEmail"
        })
        setErrorText(
          "Gagal mengirim tautan reset password. Coba beberapa saat lagi."
        );
        return;
      }

      // Pesan generik (baik email ada ataupun tidak)
      setSuccessText(
        "Jika email terdaftar, tautan reset password sudah dikirim. Silakan cek email kamu."
      );
    } catch (err) {
      logErrorToServer({
        error: err,
        tag: "ForgotPassword:submitEmail(catch)"
      })
      setErrorText("Terjadi kesalahan saat memproses. Coba lagi.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <LinearGradient
      colors={["#000000", "#0E0E0E", "#1A1A1A"]}
      style={{ flex: 1 }}
    >
      <SafeAreaView className="flex-1">
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            paddingHorizontal: wp("7%"),
            paddingTop: hp("7%"),
          }}
        >
          {/* Title */}
          <View className="items-center mb-6">
            <Text
              className="text-[#D6B24E] font-bold"
              style={{ fontSize: RFValue(22) }}
            >
              Forgot Password
            </Text>
            <Text
              className="text-gray-400 mt-1"
              style={{ fontSize: RFValue(12) }}
            >
              {effectiveRole === "trainer"
                ? "Trainer Account"
                : "Customer Account"}
            </Text>
          </View>

          {/* Alert Message */}
          {errorText && <AlertMessage type="error" message={errorText} />}
          {successText && (
            <AlertMessage type="success" message={successText} />
          )}

          {/* Card Container */}
          <View
            style={{
              backgroundColor: "#111111",
              borderRadius: 18,
              padding: wp("5%"),
              paddingVertical: hp("3%"),
              borderWidth: 1,
              borderColor: "#2A2A2A",
              shadowColor: "#C79B44",
              shadowOpacity: 0.15,
              shadowRadius: 8,
              elevation: 4,
            }}
          >
            {/* Email Input */}
            <Text
              style={{
                color: "#C79B44",
                marginBottom: hp("1%"),
                fontSize: RFValue(12),
              }}
            >
              Email Address
            </Text>

            <TextInput
              placeholder="Enter your email"
              placeholderTextColor="#bba774"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              style={{
                backgroundColor: "#1A1A1A",
                borderColor: "#C79B44",
                borderWidth: 1,
                borderRadius: 12,
                paddingVertical: hp("1.8%"),
                paddingHorizontal: wp("4%"),
                fontSize: RFValue(13),
                color: "#F4E9C9",
              }}
            />

            {/* Button */}
            <TouchableOpacity
              activeOpacity={0.9}
              onPress={submitEmail}
              disabled={loading}
            >
              <LinearGradient
                colors={["#E7C978", "#C79B44", "#A87B28"]}
                style={{
                  marginTop: hp("3%"),
                  paddingVertical: hp("1.7%"),
                  borderRadius: 30,
                  justifyContent: "center",
                  alignItems: "center",
                  shadowColor: "#C79B44",
                  shadowOpacity: 0.45,
                  shadowRadius: 8,
                  opacity: loading ? 0.8 : 1,
                }}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text
                    style={{
                      color: "white",
                      fontSize: RFValue(13),
                      fontWeight: "700",
                      letterSpacing: 0.5,
                    }}
                  >
                    SEND RESET LINK
                  </Text>
                )}
              </LinearGradient>
            </TouchableOpacity>
          </View>

          {/* Back */}
          <View className="items-center mt-6">
            <Text
              onPress={() => router.back()}
              className="text-[#E5C880] underline"
              style={{ fontSize: RFValue(12) }}
            >
              Back to Login
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}
