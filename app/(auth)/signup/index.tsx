//app(auth)/signup/index.tsx
import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  useWindowDimensions,
  Platform,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Linking from "expo-linking";
import { useLocalSearchParams, router } from "expo-router";
import { RFValue } from "react-native-responsive-fontsize";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import Svg, { Path } from "react-native-svg";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { LogoMarkSmall } from "@ui/LogoMarkSmall";
import { supabase } from "@lib/supabase";
import { logErrorToServer } from "@lib/errorLogger";

// Eye Icons
const EyeIcon = ({ size = 22, color = "#E5C880" }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M1.5 12s3.5-6.5 10.5-6.5S22.5 12 22.5 12s-3.5 6.5-10.5 6.5S1.5 12 1.5 12z"
      stroke={color}
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path d="M12 15a3 3 0 100-6 3 3 0 000 6z" fill={color} />
  </Svg>
);

const EyeOffIcon = ({ size = 22, color = "#E5C880" }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M3 3l18 18"
      stroke={color}
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M10.5 10.5A3 3 0 0113.5 13.5M9.3 5.6A10.45 10.45 0 0112 5.5C19 5.5 22.5 12 22.5 12a11.17 11.17 0 01-4.67 4.67M5.63 5.63A10.86 10.86 0 001.5 12s3.5 6.5 10.5 6.5a10.9 10.9 0 004.37-.87"
      stroke={color}
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export default function SignUpCustomer() {
  const { width } = useWindowDimensions();
  const isTablet = width >= 768;
  const { role } = useLocalSearchParams<{ role?: string }>();

  const effectiveRole = useMemo<"customer" | "trainer">(
    () => (role === "trainer" ? "trainer" : "customer"),
    [role]
  );

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [errorText, setErrorText] = useState<string | null>(null);
  const [successText, setSuccessText] = useState<string | null>(null);

  const emailRedirectTo = useMemo(() => {
    if (Platform.OS === "web") {
      return (typeof window !== "undefined" ? window.location.origin : "") + "/callback";
    }
    // Native (Android/iOS)
    return "my-coach://callback";
  }, []);

  const validate = () => {
    if (!fullName.trim() || !email.trim() || !password || !confirmPassword) {
      return "Semua field wajib diisi.";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return "Format email tidak valid.";
    }
    if (password.length < 6) {
      return "Password minimal 6 karakter.";
    }
    if (password !== confirmPassword) {
      return "Konfirmasi password tidak cocok.";
    }
    return null;
  };

  const handleSignUp = async () => {
    setErrorText(null);
    setSuccessText(null);
    const v = validate();
    if (v) return setErrorText(v);

    try {
      setLoading(true);

      console.log(emailRedirectTo);

      const { error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo,
          data: {
            full_name: fullName.trim(),
            role: effectiveRole,
          },
        },
      });

      if (signUpError) {
        const msg = (signUpError.message || "").toLowerCase();

        if (
          signUpError.code === "user_already_exists" ||
          msg.includes("already registered") ||
          msg.includes("already exists")
        ) {
          setErrorText(
            "Email sudah terdaftar. Silakan login atau gunakan email lain."
          );
          return;
        }

        throw signUpError;
      }

      setSuccessText(
        "Registrasi berhasil. Silakan cek email dan klik link verifikasi untuk mengaktifkan akun."
      );

      setFullName("");
      setEmail("");
      setPassword("");
      setConfirmPassword("");

      setTimeout(() => router.replace("/login"), 1400);
    } catch (err: any) {
      await logErrorToServer({
        error: err,
        tag: "signup:handleSignUp",
      });

      setErrorText(err?.message ?? "Terjadi kesalahan saat registrasi.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignUp = async () => {
    setErrorText(null);
    setSuccessText(null);

    try {
      setLoading(true);

      // Simpan role yang dipilih user (customer/trainer) untuk dibaca di /callback
      await AsyncStorage.setItem("pending_oauth_role", effectiveRole);

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: emailRedirectTo,
          skipBrowserRedirect: true, // penting di React Native
          queryParams: {
            access_type: "offline",
            prompt: "consent",
          },
        },
      });

      if (error) {
        await logErrorToServer({
          error,
          tag: "signup:handleGoogleSignUp(signInWithOAuth)",
        });
        setErrorText("Gagal memulai sign up dengan Google. Coba lagi.");
        return;
      }

      if (!data?.url) {
        setErrorText("Tidak dapat membuka halaman Google.");
        return;
      }

      // Buka browser/Chrome Custom Tab ke URL OAuth
      await Linking.openURL(data.url);
      // Setelah user selesai login, Google → Supabase → my-coach://callback#...
      // Di /callback, kita akan baca pending_oauth_role + raw_user_meta_data
    } catch (err: any) {
      await logErrorToServer({
        error: err,
        tag: "signup:handleGoogleSignUp(catch)",
      });
      setErrorText(
        err?.message ?? "Terjadi kesalahan saat sign up dengan Google."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <LinearGradient
      colors={["#000000", "#1C1B1B", "#0D0D0D"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
      style={{ flex: 1 }}
    >
      <SafeAreaView className="flex-1">
        <ScrollView
          contentContainerStyle={{ paddingVertical: hp("3%") }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Progress Bar */}
          <View className="flex-row items-center justify-center mb-6 mt-8">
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
                marginLeft: 8,
              }}
            />
          </View>

          {/* Title */}
          <View className="items-center mb-6">
            <Text
              className="text-center text-[#C79B44] font-bold"
              style={{ fontSize: RFValue(20) }}
            >
              Sign Up {effectiveRole === "trainer" ? "Trainer" : "Customer"}
            </Text>
          </View>

          {/* Error / Success */}
          {errorText && (
            <View className="px-6 mb-3">
              <Text className="text-red-400">{errorText}</Text>
            </View>
          )}
          {successText && (
            <View className="px-6 mb-3">
              <Text className="text-emerald-400">{successText}</Text>
            </View>
          )}

          {/* Form */}
          <View style={{ paddingHorizontal: wp("10%"), gap: hp("1.2%") }}>
            <TextInput
              placeholder="Full Name"
              placeholderTextColor="#d3c49c"
              value={fullName}
              onChangeText={setFullName}
              className="bg-[#1C1B1B] border border-[#C79B44] rounded-xl text-[#F3E8C9]"
              style={{
                fontSize: RFValue(14),
                paddingVertical: hp("1.8%"),
                paddingHorizontal: wp("4%"),
              }}
              returnKeyType="next"
            />
            <TextInput
              placeholder="Email"
              placeholderTextColor="#d3c49c"
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={setEmail}
              className="bg-[#1C1B1B] border border-[#C79B44] rounded-xl text-[#F3E8C9]"
              style={{
                fontSize: RFValue(14),
                paddingVertical: hp("1.8%"),
                paddingHorizontal: wp("4%"),
              }}
              returnKeyType="next"
            />

            {/* Password */}
            <View className="relative">
              <TextInput
                placeholder="Password"
                placeholderTextColor="#d3c49c"
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={setPassword}
                className="bg-[#1C1B1B] border border-[#C79B44] rounded-xl text-[#F3E8C9]"
                style={{
                  fontSize: RFValue(14),
                  paddingVertical: hp("1.8%"),
                  paddingHorizontal: wp("4%"),
                }}
                returnKeyType="next"
              />
              <TouchableOpacity
                onPress={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-[30%]"
              >
                {showPassword ? <EyeIcon /> : <EyeOffIcon />}
              </TouchableOpacity>
            </View>

            {/* Confirm Password */}
            <View className="relative">
              <TextInput
                placeholder="Confirm Password"
                placeholderTextColor="#d3c49c"
                secureTextEntry={!showConfirm}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                className="bg-[#1C1B1B] border border-[#C79B44] rounded-xl text-[#F3E8C9]"
                style={{
                  fontSize: RFValue(14),
                  paddingVertical: hp("1.8%"),
                  paddingHorizontal: wp("4%"),
                }}
                returnKeyType="done"
              />
              <TouchableOpacity
                onPress={() => setShowConfirm(!showConfirm)}
                className="absolute right-4 top-[30%]"
              >
                {showConfirm ? <EyeIcon /> : <EyeOffIcon />}
              </TouchableOpacity>
            </View>
          </View>

          {/* Button normal sign up */}
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={handleSignUp}
            disabled={loading}
          >
            <LinearGradient
              colors={["#E7CA66", "#C79B44", "#B8860B"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                width: wp("80%"),
                alignSelf: "center",
                paddingVertical: hp("2%"),
                borderRadius: 30,
                marginTop: hp("4%"),
                alignItems: "center",
                justifyContent: "center",
                shadowColor: "#000",
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.25,
                shadowRadius: 3.5,
                elevation: 5,
                opacity: loading ? 0.7 : 1,
              }}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text
                  className="text-white font-bold"
                  style={{ fontSize: RFValue(14), letterSpacing: 1 }}
                >
                  SIGN UP
                </Text>
              )}
            </LinearGradient>
          </TouchableOpacity>

          {/* Divider OR */}
          <View
            style={{
              marginTop: hp("3%"),
              width: wp("80%"),
              flexDirection: "row",
              alignItems: "center",
              alignSelf: "center",
            }}
          >
            <View style={{ flex: 1, height: 1, backgroundColor: "#3F3F3F" }} />
            <Text
              style={{
                marginHorizontal: 10,
                color: "#C79B44",
                fontSize: RFValue(12),
                letterSpacing: 1,
              }}
            >
              OR
            </Text>
            <View style={{ flex: 1, height: 1, backgroundColor: "#3F3F3F" }} />
          </View>

          {/* Google Sign Up Button */}
          <View
            style={{
              marginTop: hp("2%"),
              width: wp("80%"),
              alignSelf: "center",
            }}
          >
            <TouchableOpacity
              activeOpacity={0.9}
              onPress={handleGoogleSignUp}
              disabled={loading}
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                paddingVertical: hp("1.6%"),
                borderRadius: 30,
                borderWidth: 1,
                borderColor: "#C79B44",
                backgroundColor: "#1C1B1B",
                opacity: loading ? 0.7 : 1,
              }}
            >
              <View
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 11,
                  backgroundColor: "#FFF",
                  alignItems: "center",
                  justifyContent: "center",
                  marginRight: 8,
                }}
              >
                <Text
                  style={{
                    fontWeight: "bold",
                    color: "#4285F4",
                    fontSize: 14,
                  }}
                >
                  G
                </Text>
              </View>

              <Text
                style={{
                  color: "#F3E8C9",
                  fontSize: RFValue(14),
                  fontWeight: "600",
                }}
              >
                Continue with Google
              </Text>
            </TouchableOpacity>
          </View>

          {/* Footer */}
          <View className="items-center mt-4 mb-3">
            <Text className="text-[#C79B44]" style={{ fontSize: RFValue(12) }}>
              Have an account?{" "}
              <Text
                onPress={() => router.replace("/login")}
                className="text-[#E5C880] underline font-semibold"
              >
                Log in
              </Text>
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}
