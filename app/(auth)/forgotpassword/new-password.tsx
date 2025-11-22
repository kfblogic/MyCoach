import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { RFValue } from "react-native-responsive-fontsize";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import Svg, { Path } from "react-native-svg";
import { router, useLocalSearchParams } from "expo-router";
import { supabase } from "@lib/supabase"; // ⬅️ TAMBAH

/* ------------------------ ICONS ------------------------ */
const EyeIcon = ({
  size = 22,
  color = "#F3E8C9",
}: {
  size?: number;
  color?: string;
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M1.5 12s3.5-6.5 10.5-6.5S22.5 12 22.5 12s-3.5 6.5-10.5 6.5S1.5 12 1.5 12z"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path d="M12 15a3 3 0 100-6 3 3 0 000 6z" fill={color} />
  </Svg>
);

const EyeOffIcon = ({
  size = 22,
  color = "#E5C880",
}: {
  size?: number;
  color?: string;
}) => (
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

/* ------------------------ PAGE ------------------------ */

export default function NewPassword() {
  const { email } = useLocalSearchParams<{ email?: string }>();

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [successText, setSuccessText] = useState<string | null>(null);
  const [canChange, setCanChange] = useState(false);

  // cek apakah session recovery dari link email masih valid
  useEffect(() => {
    (async () => {
      const { data, error } = await supabase.auth.getUser();
      if (error || !data.user) {
        setErrorText(
          "Link reset password tidak valid atau sudah kadaluarsa. Silakan minta link baru."
        );
        setCanChange(false);
        return;
      }
      setCanChange(true);
    })();
  }, []);

  const submitNewPassword = async () => {
    setErrorText(null);
    setSuccessText(null);

    if (!canChange) {
      return setErrorText(
        "Sesi reset password tidak ditemukan. Buka halaman ini dari link email yang terbaru."
      );
    }

    if (password.length < 6)
      return setErrorText("Password minimal 6 karakter.");

    if (password !== confirm)
      return setErrorText("Konfirmasi password tidak cocok.");

    try {
      setLoading(true);

      const { error } = await supabase.auth.updateUser({
        password,
      });

      if (error) {
        console.log("updateUser error", error);
        setErrorText(
          "Gagal mengubah password. Link mungkin sudah kadaluarsa, coba minta link baru."
        );
        return;
      }

      setSuccessText("Password berhasil diubah. Mengalihkan ke halaman login...");
      // opsional: sign out terlebih dahulu
      setTimeout(async () => {
        await supabase.auth.signOut();
        router.replace("/login");
      }, 1200);
    } catch (err) {
      console.log("updateUser exception", err);
      setErrorText("Terjadi kesalahan. Coba lagi.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <LinearGradient
      colors={["#000000", "#1A1818", "#0C0C0C"]}
      style={{ flex: 1 }}
    >
      <SafeAreaView className="flex-1">
        <ScrollView
          contentContainerStyle={{ paddingVertical: hp("6%") }}
          keyboardShouldPersistTaps="handled"
        >
          {/* Title */}
          <View className="items-center mb-8 px-6">
            <Text
              className="text-[#C79B44] font-bold"
              style={{ fontSize: RFValue(20) }}
            >
              Create New Password
            </Text>

            <Text className="text-gray-400 mt-1 text-center">
              {email || "Your account"}
            </Text>
          </View>

          {/* Notifications */}
          {errorText && (
            <View className="px-6 py-2 mb-3 bg-red-900/20 rounded-lg border border-red-700/40">
              <Text className="text-red-300">{errorText}</Text>
            </View>
          )}

          {successText && (
            <View className="px-6 py-2 mb-3 bg-emerald-900/20 rounded-lg border border-emerald-700/40">
              <Text className="text-emerald-300">{successText}</Text>
            </View>
          )}

          {/* Inputs */}
          <View style={{ paddingHorizontal: wp("10%"), gap: hp("1.6%") }}>
            {/* New Password */}
            <View className="relative">
              <TextInput
                placeholder="New Password"
                placeholderTextColor="#d3c49c"
                secureTextEntry={!showPass}
                value={password}
                onChangeText={setPassword}
                editable={canChange && !loading}
                className="bg-[#1C1B1B] border border-[#C79B44]/80 rounded-xl text-[#F3E8C9]"
                style={{
                  fontSize: RFValue(14),
                  paddingVertical: hp("1.9%"),
                  paddingHorizontal: wp("4%"),
                  opacity: canChange ? 1 : 0.5,
                }}
              />
              <TouchableOpacity
                className="absolute right-4 top-[28%]"
                onPress={() => setShowPass(!showPass)}
                disabled={!canChange}
              >
                {showPass ? <EyeIcon /> : <EyeOffIcon />}
              </TouchableOpacity>
            </View>

            {/* Confirm Password */}
            <View className="relative">
              <TextInput
                placeholder="Confirm Password"
                placeholderTextColor="#d3c49c"
                secureTextEntry={!showConfirm}
                value={confirm}
                onChangeText={setConfirm}
                editable={canChange && !loading}
                className="bg-[#1C1B1B] border border-[#C79B44]/80 rounded-xl text-[#F3E8C9]"
                style={{
                  fontSize: RFValue(14),
                  paddingVertical: hp("1.9%"),
                  paddingHorizontal: wp("4%"),
                  opacity: canChange ? 1 : 0.5,
                }}
              />
              <TouchableOpacity
                className="absolute right-4 top-[28%]"
                onPress={() => setShowConfirm(!showConfirm)}
                disabled={!canChange}
              >
                {showConfirm ? <EyeIcon /> : <EyeOffIcon />}
              </TouchableOpacity>
            </View>
          </View>

          {/* Save Button */}
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={submitNewPassword}
            disabled={loading || !canChange}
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
                marginTop: hp("5%"),
                alignItems: "center",
                shadowColor: "#C79B44",
                shadowOpacity: 0.45,
                opacity: loading || !canChange ? 0.7 : 1,
              }}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text
                  className="text-white font-bold"
                  style={{ fontSize: RFValue(14), letterSpacing: 1 }}
                >
                  SAVE NEW PASSWORD
                </Text>
              )}
            </LinearGradient>
          </TouchableOpacity>

          {/* Back */}
          <View className="items-center mt-4">
            <Text
              onPress={() => router.back()}
              className="text-[#E5C880] underline"
              style={{ fontSize: RFValue(12) }}
            >
              Back
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}
