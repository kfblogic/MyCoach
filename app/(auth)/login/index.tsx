import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { LogoMark } from "../../../components/LogoMark";
import { AnimatedContainer, useFadeSlide } from "../../../components/Ani";
import { FingerPrintIcon } from "react-native-heroicons/solid";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import { RFValue } from "react-native-responsive-fontsize";
import { supabase } from "../../../lib/supabase";
import * as Linking from "expo-linking";
import * as LocalAuthentication from "expo-local-authentication";

export default function Login() {
  const h = useFadeSlide(0, 10, 380);
  const f1 = useFadeSlide(80, 16, 420);
  const f2 = useFadeSlide(140, 18, 420);
  const btn = useFadeSlide(200, 22, 420);

  const [email, setEmail]       = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading]   = useState(false);
  const [errorText, setErrorText]   = useState<string | null>(null);
  const [showResend, setShowResend] = useState(false);

  // biometrik
  const [bioAvailable, setBioAvailable] = useState(false);

  // deep link / web callback untuk email verifikasi
  const emailRedirectTo =
    Platform.select({
      ios: Linking.createURL("/callback"),
      android: Linking.createURL("/callback"),
      web: window.location.origin + "/callback",
    })!;

  // === AUTO-LOGIN jika sudah ada session valid ===
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const user = session?.user;
        if (!mounted || !user) return;

        // hanya auto-route kalau email sudah terverifikasi
        if (user.email_confirmed_at) {
          let role: "customer" | "trainer" = "customer";
          const { data: prof } = await supabase
            .from("profiles")
            .select("role")
            .eq("id", user.id)
            .maybeSingle();

          if (prof?.role === "trainer") role = "trainer";
          if (prof?.role === "customer") role = "customer";
          if (!prof) {
            const metaRole = user.user_metadata?.role;
            if (metaRole === "trainer" || metaRole === "customer") role = metaRole;
          }

          // arahkan ke folder (biar _layout yang handle index)
          router.replace(role === "trainer" ? "/trainer" : "/customer");
        }
      } catch {
        // diamkan saja (user belum login)
      }
    })();
    return () => { mounted = false; };
  }, []);

  // Cek ketersediaan FaceID/Fingerprint
  useEffect(() => {
    (async () => {
      const hasHw = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      setBioAvailable(hasHw && enrolled);
    })();
  }, []);

  const handleResend = async () => {
    setLoading(true);
    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: email.trim(),
        options: { emailRedirectTo },
      });
      if (error) throw error;
      setErrorText("Link verifikasi telah dikirim ulang. Cek email kamu.");
      setShowResend(false);
    } catch (e: any) {
      setErrorText(e?.message ?? "Gagal mengirim ulang email verifikasi.");
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async () => {
    setErrorText(null);
    setShowResend(false);

    if (!email.trim() || !password) {
      setErrorText("Email & password wajib diisi.");
      return;
    }
    try {
      setLoading(true);

      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) throw error;

      const user = data.user;
      if (!user?.email_confirmed_at) {
        setErrorText("Email belum terverifikasi. Klik tombol di bawah untuk kirim ulang link.");
        setShowResend(true);
        return;
      }

      // Pastikan profile ada + tentukan role
      let role: "customer" | "trainer" = "customer";
      const { data: prof, error: profErr } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();

      if (profErr) throw profErr;

      if (!prof) {
        const metaRole = user.user_metadata?.role;
        role = metaRole === "trainer" ? "trainer" : "customer";
        const { error: upsertErr } = await supabase
          .from("profiles")
          .upsert(
            {
              id: user.id,
              role,
              full_name: user.user_metadata?.full_name ?? null,
              phone: user.user_metadata?.phone ?? null,
            },
            { onConflict: "id" }
          );
        if (upsertErr) throw upsertErr;
      } else {
        if (prof.role === "trainer") role = "trainer";
        if (prof.role === "customer") role = "customer";
      }

      router.replace(role === "trainer" ? "/trainer" : "/customer");
    } catch (e: any) {
      console.error("Login error:", e);
      const msg = String(e?.message ?? "").toLowerCase();
      const likelyUnverified =
        e?.status === 400 ||
        msg.includes("invalid login credentials") ||
        msg.includes("email not confirmed");

      if (likelyUnverified) {
        setErrorText(
          "Email belum terverifikasi atau password salah. Jika belum verifikasi, kirim ulang link di bawah."
        );
        setShowResend(true);
      } else {
        setErrorText(e?.message ?? "Gagal login. Coba lagi.");
      }
    } finally {
      setLoading(false);
    }
  };

  // Login via FaceID/Fingerprint — hanya bekerja kalau SUDAH ada session tersimpan
  const handleBiometric = async () => {
    try {
      setErrorText(null);
      const hasHw = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      if (!hasHw || !enrolled) {
        setErrorText("Biometrik tidak tersedia/ belum diaktifkan di perangkat ini.");
        return;
      }

      const ok = await LocalAuthentication.authenticateAsync({
        promptMessage: "Login dengan biometrik",
        cancelLabel: "Batal",
        disableDeviceFallback: false,
      });
      if (!ok.success) return;

      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      if (!user) {
        setErrorText("Tidak ada sesi aktif. Login email/password dulu sekali.");
        return;
      }
      if (!user.email_confirmed_at) {
        setErrorText("Email kamu belum terverifikasi.");
        return;
      }

      let role: "customer" | "trainer" = "customer";
      const { data: prof } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();
      if (prof?.role === "trainer") role = "trainer";
      if (prof?.role === "customer") role = "customer";
      if (!prof) {
        const r = user.user_metadata?.role;
        if (r === "trainer" || r === "customer") role = r;
      }
      router.replace(role === "trainer" ? "/trainer" : "/customer");
    } catch (e: any) {
      setErrorText(e?.message ?? "Gagal autentikasi biometrik.");
    }
  };

  return (
    <LinearGradient colors={["#000000", "#1C1B1B", "#0D0D0D"]} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={{flex: 1}}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{flex: 1}}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "center" }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <View className="justify-center items-center" style={{ paddingHorizontal: wp("7%"), paddingVertical: hp("5%") }}>
            {/* Logo */}
            <AnimatedContainer style={h}>
              <View className="items-center" style={{ marginBottom: hp("4%") }}>
                <LogoMark size={wp("25%")} />
              </View>
            </AnimatedContainer>

            {/* Error inline */}
            {errorText && (
              <Text className="text-red-400 mb-2" style={{ width: wp("85%") }}>
                {errorText}
              </Text>
            )}

            {showResend && (
            <TouchableOpacity
              onPress={handleResend}
              disabled={loading || !email.trim()}
              style={{ width: wp("85%"), alignSelf: "center", marginBottom: 8 }}
              activeOpacity={0.8}
            >
              <View
                style={{
                  paddingVertical: 10,
                  borderRadius: 9999,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: "#C79B44",
                  opacity: loading ? 0.7 : 1,
                }}
              >
                <Text className="text-white font-semibold">Kirim Ulang Email Verifikasi</Text>
              </View>
            </TouchableOpacity>
          )}

            {/* Tombol Biometrik (opsional) */}
            {/* {bioAvailable && (
              <TouchableOpacity
                onPress={handleBiometric}
                activeOpacity={0.9}
                style={{ width: wp("85%"), alignSelf: "center", marginBottom: 10 }}
              >
                <View
                  style={{
                    backgroundColor: "#2B2518",
                    borderColor: "#C79B44",
                    borderWidth: 1,
                    paddingVertical: 12,
                    borderRadius: 9999,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Text className="text-[#C79B44] font-semibold">Login dengan Face ID / Fingerprint</Text>
                </View>
              </TouchableOpacity>
            )} */}

            {/* Email */}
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
                autoCapitalize="none"
                keyboardType="email-address"
                value={email}
                onChangeText={setEmail}
                returnKeyType="next"
              />
            </AnimatedContainer>

            {/* Password */}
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
                value={password}
                onChangeText={setPassword}
                returnKeyType="go"
                onSubmitEditing={handleLogin}
              />
              <TouchableOpacity>
                <Text className="text-right text-[#C79B44]" style={{ fontSize: RFValue(12), width: wp("85%") }}>
                  Forgot Password?
                </Text>
              </TouchableOpacity>
            </AnimatedContainer>

            {/* Button + Fingerprint icon */}
            <AnimatedContainer style={btn}>
              <View className="flex-row items-center justify-beetwen gap-20 " style={{ marginTop: hp("3%"), gap: wp("2%") }}>
                <TouchableOpacity activeOpacity={0.9} onPress={handleLogin} disabled={loading}>
                  <LinearGradient
                    colors={["#E7CA66", "#C79B44", "#B8860B"]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={{
                      alignItems: "center",
                      width: wp("55%"),
                      paddingVertical: hp("1.8%"),
                      borderRadius: wp("8%"),
                      shadowColor: "#000",
                      shadowOffset: { width: 0, height: 2 },
                      shadowOpacity: 0.25,
                      shadowRadius: 3.5,
                      elevation: 5,
                      opacity: loading ? 0.7 : 1,
                    }}
                  >
                    <Text className="text-white font-semibold" style={{ fontSize: RFValue(15) }}>
                      {loading ? "LOADING..." : "LOGIN"}
                    </Text>
                  </LinearGradient>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={handleBiometric}
                  disabled={!bioAvailable}
                  style={{ opacity: bioAvailable ? 1 : 0.45 }}
                >
                  <FingerPrintIcon color="#C79B44" size={RFValue(36)} style={{ marginTop: hp("0.5%") }} />
                </TouchableOpacity>
              </View>
            </AnimatedContainer>

            {/* Footer */}
            <View className="items-center" style={{ marginTop: hp("5%") }}>
              <Text className="text-[#C79B44] text-center" style={{ fontSize: RFValue(12) }}>
                Don’t have an account?{" "}
                <Text className="text-[#E5C880] font-semibold">Register here</Text>
              </Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}
