import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  useWindowDimensions,
  Platform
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

import { LogoMarkSmall } from "@ui/LogoMarkSmall";
import { supabase } from "@lib/supabase";


export default function SignUpCustomer() {
  const { width } = useWindowDimensions();
  const isTablet = width >= 768;

  const { role } = useLocalSearchParams<{ role?: string }>();
  const effectiveRole = useMemo<"customer" | "trainer">(
    () => (role === "trainer" ? "trainer" : "customer"),
    [role]
  );

  const [fullName, setFullName]   = useState("");
  const [email, setEmail]         = useState("");
  const [password, setPassword]   = useState("");
  const [phone, setPhone]         = useState("");
  const [loading, setLoading]     = useState(false);

  const [errorText, setErrorText]     = useState<string | null>(null);
  const [successText, setSuccessText] = useState<string | null>(null);

  const validate = () => {
    if (!fullName.trim() || !email.trim() || !password || !phone.trim()) {
      return "Semua field wajib diisi.";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return "Format email tidak valid.";
    }
    if (password.length < 6) {
      return "Password minimal 6 karakter.";
    }
    if (!/^[0-9+\-\s()]{6,}$/.test(phone.trim())) {
      return "Nomor telepon tidak valid.";
    }
    return null;
  };

  const handleSignUp = async () => {
    setErrorText(null);
    setSuccessText(null);

    const v = validate();
    if (v) {
      setErrorText(v);
      return;
    }

    try {
      setLoading(true);

      // penting: arahkan link verifikasi ke deep link app
      const emailRedirectTo =
        Platform.select({
          // Saat native (iOS/Android) → gunakan deep link
          ios: Linking.createURL("/callback"),
          android: Linking.createURL("/callback"),
          // Saat web dev → arahkan ke origin saat ini
          web: window.location.origin + "/callback",
        })!;

      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo,
          data: {
            full_name: fullName.trim(),
            phone: phone.trim(),
            role: effectiveRole,
          },
        },
      });

      if (signUpError) {
        const msg = String(signUpError.message || "").toLowerCase();
        // frasa umum dari GoTrue/Supabase
        if (
          msg.includes("user already registered") ||
          msg.includes("already registered") ||
          msg.includes("already exists") ||
          msg.includes("user_already_exists")
        ) {
          setErrorText("Email sudah terdaftar. Silakan login atau gunakan email lain.");
          return;
        }
        throw signUpError;
      }

      const identities = (data?.user as any)?.identities ?? [];
      if (Array.isArray(identities) && identities.length === 0) {
        // Artinya akun dengan email ini sudah pernah dibuat.
        // Biasanya Supabase juga mengirim email verifikasi lagi kalau sebelumnya belum confirm.
        setErrorText("Email sudah terdaftar. Silakan login atau cek inbox untuk verifikasi.");
        return;
      }


      setSuccessText(
        "Registrasi berhasil. Silakan cek email dan klik link verifikasi untuk mengaktifkan akun."
      );

      // reset form
      setFullName("");
      setEmail("");
      setPassword("");
      setPhone("");

      // arahkan ke login setelah beberapa detik
      setTimeout(() => router.replace("/login"), 1400);
    } catch (err: any) {
      console.error("SignUp Error:", err);
      // tampilkan pesan error inline
      setErrorText(err?.message ?? "Terjadi kesalahan saat registrasi.");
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
            <View style={{ width: wp("35%"), height: 3, backgroundColor: "#4C4C4C", borderRadius: 5 }} />
            <View style={{ width: wp("35%"), height: 3, backgroundColor: "#ffffff", borderRadius: 5, marginLeft: 8 }} />
          </View>

          {/* Title + role chip */}
          <View className="items-center mb-6">
            <Text className="text-center text-[#C79B44] font-bold" style={{ fontSize: RFValue(20) }}>
              Sign Up {effectiveRole === "trainer" ? "Trainer" : "Customer"}
            </Text>
            <View className="mt-2 px-3 py-1 rounded-full bg-[#2A2A2A]">
              <Text className="text-[#E5C880] text-xs tracking-widest">
                ROLE: {effectiveRole.toUpperCase()}
              </Text>
            </View>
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
              placeholder="Enter your full name"
              placeholderTextColor="#d3c49c"
              value={fullName}
              onChangeText={setFullName}
              className="bg-[#1C1B1B] border border-[#C79B44] rounded-xl text-[#F3E8C9]"
              style={{ fontSize: RFValue(14), paddingVertical: hp("1.8%"), paddingHorizontal: wp("4%") }}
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
              style={{ fontSize: RFValue(14), paddingVertical: hp("1.8%"), paddingHorizontal: wp("4%") }}
              returnKeyType="next"
            />
            <TextInput
              placeholder="Password"
              placeholderTextColor="#d3c49c"
              secureTextEntry
              value={password}
              onChangeText={setPassword}
              className="bg-[#1C1B1B] border border-[#C79B44] rounded-xl text-[#F3E8C9]"
              style={{ fontSize: RFValue(14), paddingVertical: hp("1.8%"), paddingHorizontal: wp("4%") }}
              returnKeyType="done"
            />
            <TextInput
              placeholder="Nomor Telepon"
              placeholderTextColor="#d3c49c"
              keyboardType="phone-pad"
              value={phone}
              onChangeText={setPhone}
              className="bg-[#1C1B1B] border border-[#C79B44] rounded-xl text-[#F3E8C9]"
              style={{ fontSize: RFValue(14), paddingVertical: hp("1.8%"), paddingHorizontal: wp("4%") }}
            />
          </View>

          {/* BUTTON */}
          <TouchableOpacity activeOpacity={0.9} onPress={handleSignUp} disabled={loading}>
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
                <Text className="text-white font-bold" style={{ fontSize: RFValue(14), letterSpacing: 1 }}>
                  SIGN UP
                </Text>
              )}
            </LinearGradient>
          </TouchableOpacity>

          {/* FOOTER */}
          <View className="items-center mt-4 mb-3">
            <Text className="text-[#C79B44]" style={{ fontSize: RFValue(12) }}>
              Have an account?{" "}
              <Text onPress={() => router.replace("/login")} className="text-[#E5C880] underline font-semibold">
                Log in
              </Text>
            </Text>
          </View>

          {/* LOGO */}
          <View className="items-center mb-1 mt-40">
            <LogoMarkSmall size={wp(isTablet ? "5%" : "10%")} />
          </View>
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}
