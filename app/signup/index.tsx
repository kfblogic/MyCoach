import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  useWindowDimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { LogoMarkSmall } from "../../components/LogoMarkSmall";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import { RFValue } from "react-native-responsive-fontsize";
import { SafeAreaView } from "react-native-safe-area-context";
import { supabase } from "../../lib/supabase";

export default function SignUpCustomer() {
  const { width } = useWindowDimensions();
  const isTablet = width >= 768;

  const [fullName, setFullName] = useState("");
  const [email, setEmail]     = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone]     = useState("");
  const [loading, setLoading] = useState(false);

  const handleSignUp = async () => {
    if (!fullName || !email || !password || !phone) {
      Alert.alert("Error", "Semua field wajib diisi!");
      return;
    }
    try {
      setLoading(true);
      const { data, error: signUpError } = await supabase.auth.signUp({ email, password });
      if (signUpError) throw signUpError;
      if (!data.user) throw new Error("Gagal membuat akun pengguna.");

      const { error: profileError } = await supabase.from("profiles").insert({
        id: data.user.id,
        full_name: fullName,
        phone: phone,
      });
      if (profileError) throw profileError;

      Alert.alert("Registrasi Berhasil!", "Silakan verifikasi email sebelum login.");
      setFullName(""); setEmail(""); setPassword(""); setPhone("");
    } catch (err: any) {
      Alert.alert("Error", err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <LinearGradient
      colors={["#000000", "#1C1B1B", "#0D0D0D"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
      // ⬇️ gunakan style, jangan className (LinearGradient bukan host)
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

          {/* Title */}
          <Text className="text-center text-[#C79B44] font-bold mb-8 mt-20" style={{ fontSize: RFValue(20) }}>
            Sign Up Customer
          </Text>

          {/* Form */}
          <View style={{ paddingHorizontal: wp("10%"), gap: hp("1.2%") }}>
            <TextInput
              placeholder="Enter your full name"
              placeholderTextColor="#d3c49c"
              value={fullName}
              onChangeText={setFullName}
              className="bg-[#1C1B1B] border border-[#C79B44] rounded-xl text-[#F3E8C9]"
              style={{ fontSize: RFValue(14), paddingVertical: hp("1.8%"), paddingHorizontal: wp("4%") }}
            />
            <TextInput
              placeholder="Email"
              placeholderTextColor="#d3c49c"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
              className="bg-[#1C1B1B] border border-[#C79B44] rounded-xl text-[#F3E8C9]"
              style={{ fontSize: RFValue(14), paddingVertical: hp("1.8%"), paddingHorizontal: wp("4%") }}
            />
            <TextInput
              placeholder="Password"
              placeholderTextColor="#d3c49c"
              secureTextEntry
              value={password}
              onChangeText={setPassword}
              className="bg-[#1C1B1B] border border-[#C79B44] rounded-xl text-[#F3E8C9]"
              style={{ fontSize: RFValue(14), paddingVertical: hp("1.8%"), paddingHorizontal: wp("4%") }}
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
              <Text className="text-[#E5C880] underline font-semibold">Log in</Text>
            </Text>
          </View>

          {/* LOGO */}
          <View className="items-center mb-1 mt-24">
            <LogoMarkSmall size={wp(isTablet ? "5%" : "10%")} />
          </View>
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}
