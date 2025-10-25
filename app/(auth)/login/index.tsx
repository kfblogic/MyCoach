// app/(auth)/login.tsx
import React, {useEffect, useMemo, useState } from "react";
import { View, Text, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, ScrollView } from "react-native";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { LogoMark } from "@ui/LogoMark";
import { AnimatedContainer, useFadeSlide } from "@ui/Ani";
import { FingerPrintIcon } from "react-native-heroicons/solid";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { RFValue } from "react-native-responsive-fontsize";
import { supabase } from "@lib/supabase";
import * as Linking from "expo-linking";
import { useFocusEffect } from "expo-router";
import {
  isBiometricAvailable,
  isBiometricEnabledFlag,
  promptBiometricOnce,
  setBiometricRefreshTokenSilentlyIfEnabled,
  loadBiometricRefreshToken,
} from "@lib/auth/biometric";

import { detectBiometricKind, kindToLabel } from "@lib/auth/biometric-kind";

export default function Login() {
  const h = useFadeSlide(0, 10, 380);
  const f1 = useFadeSlide(80, 16, 420);
  const f2 = useFadeSlide(140, 18, 420);
  const btn = useFadeSlide(200, 22, 420);

  const [email, setEmail]         = useState("");
  const [password, setPassword]   = useState("");
  const [loading, setLoading]     = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [showResend, setShowResend] = useState(false);

  // biometrik
  const [bioAvailable, setBioAvailable] = useState(false);
  const [bioReady, setBioReady]         = useState(false); // true jika refresh_token sudah tersimpan

  const [bioKind, setBioKind] = useState<"face" | "fingerprint" | "iris" | "unknown">("unknown");
  const bioLabel = kindToLabel(bioKind);

  const emailRedirectTo = useMemo(() => (
    Platform.select({
      ios: Linking.createURL("/callback"),
      android: Linking.createURL("/callback"),
      web: (typeof window !== "undefined" ? window.location.origin : "") + "/callback",
    })!
  ), []);

  useEffect(() => {
    (async () => {
      const avail = await isBiometricAvailable();
      const enabled = await isBiometricEnabledFlag();
      const kind = await detectBiometricKind();
      setBioAvailable(avail);
      setBioReady(enabled);
      setBioKind(kind);
    })();
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      let cancelled = false;
      (async () => {
        const avail = await isBiometricAvailable();
        const enabled = await isBiometricEnabledFlag();
        const kind = await detectBiometricKind();
        if (!cancelled) {
          setBioAvailable(avail);
          setBioReady(enabled);
          setBioKind(kind);
        }
      })();
      return () => { cancelled = true; };
    }, [])
  );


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

  async function routeByRole(userId: string, fallbackRole: "customer" | "trainer" = "customer") {
    let role: "customer" | "trainer" = fallbackRole;
    const { data: prof, error: profErr } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", userId)
      .maybeSingle();
    if (profErr) throw profErr;

    if (!prof) {
      const { data: user } = await supabase.auth.getUser();
      const r = user.user?.user_metadata?.role;
      role = r === "trainer" ? "trainer" : "customer";
      await supabase.from("profiles").upsert(
        {
          id: userId,
          role,
          full_name: user.user?.user_metadata?.full_name ?? null,
          phone: user.user?.user_metadata?.phone ?? null,
        },
        { onConflict: "id" }
      );
    } else {
      role = prof.role === "trainer" ? "trainer" : "customer";
    }
    router.replace(role === "trainer" ? "/trainer" : "/customer");
  }

  const handleLogin = async () => {
    setErrorText(null);
    setShowResend(false);

    if (!email.trim() || !password) {
      setErrorText("Email & password wajib diisi.");
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) throw error;

      const user = data.user;
      if (!user) throw new Error("User tidak ditemukan.");
      if (!user.email_confirmed_at) {
        setErrorText("Email belum terverifikasi. Klik tombol di bawah untuk kirim ulang link.");
        setShowResend(true);
        return;
      }

      await routeByRole(user.id);
    } catch (e: any) {
      const msg = String(e?.message ?? "").toLowerCase();
      const likelyUnverified =
        e?.status === 400 ||
        msg.includes("invalid login credentials") ||
        msg.includes("email not confirmed");

      if (likelyUnverified) {
        setErrorText("Email belum terverifikasi atau password salah. Jika belum verifikasi, kirim ulang link di bawah.");
        setShowResend(true);
      } else {
        setErrorText(e?.message ?? "Gagal login. Coba lagi.");
      }
    } finally {
      setLoading(false);
    }
  };

  /** Login via biometrik menggunakan refresh_token tersimpan */
  /** Login via biometrik menggunakan refresh_token tersimpan */
  const handleBiometric = async () => {
    setErrorText(null);
    try {
      const available = await isBiometricAvailable();
      if (!available) {
        setErrorText("Biometrik tidak tersedia / belum diaktifkan di perangkat ini.");
        return;
      }

      const ok = await promptBiometricOnce(`Login dengan ${bioLabel}`);
      if (!ok.success) return;

      setLoading(true);

      const refreshToken = await loadBiometricRefreshToken();
      console.log("Loaded RT len:", refreshToken?.length, refreshToken);
      if (!refreshToken) {
        setErrorText(`Tidak menemukan token ${bioLabel}. Aktifkan kembali di Settings.`);
        setBioReady(false);
        return;
      }

      const { data, error } = await supabase.auth.refreshSession({ refresh_token: refreshToken });
      if (error) throw error;

      const user = data.user;
      if (!user) throw new Error("Gagal mendapatkan user setelah refresh session.");

      console.log("Refresh Token:", data);
      const newRt = data.session?.refresh_token;
      if (newRt) {
        await setBiometricRefreshTokenSilentlyIfEnabled(newRt); // perbarui agar tidak basi
      }

      if (!user.email_confirmed_at) {
        setErrorText("Email belum terverifikasi. Coba login biasa atau kirim ulang link verifikasi.");
        setShowResend(true);
        return;
      }

      await routeByRole(user.id);
    } catch (e: any) {
      // Tampilkan pesan yang ramah jika "not found"
      const msg = String(e?.message ?? "").toLowerCase();
      if (msg.includes("not found")) {
        setErrorText(`Token ${bioLabel} sudah tidak berlaku. Nonaktifkan lalu aktifkan ulang di Settings.`);
        setBioReady(false);
      } else {
        setErrorText(e?.message ?? "Gagal login via biometrik.");
      }
    } finally {
      setLoading(false);
    }
  };


  return (
    <LinearGradient colors={["#000000", "#1C1B1B", "#0D0D0D"]} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={{ flex: 1 }}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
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
                  disabled={!bioAvailable || !bioReady || loading}
                  style={{ opacity: bioAvailable && bioReady && !loading ? 1 : 0.45 }}
                >
                  <FingerPrintIcon color="#C79B44" size={RFValue(36)} style={{ marginTop: hp("0.5%") }} />
                </TouchableOpacity>
              </View>
            </AnimatedContainer>

            {/* Footer */}
            <View className="items-center" style={{ marginTop: hp("5%") }}>
              <Text className="text-[#C79B44] text-center" style={{ fontSize: RFValue(12) }}>
                Don’t have an account?{" "}
                <Text onPress={() => router.replace("/signup/role")} className="text-[#E5C880] font-semibold">Register here</Text>
              </Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}
