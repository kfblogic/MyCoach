// app/(auth)/login.tsx
import React, { useEffect, useMemo, useState } from "react";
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
  setBiometricProtectedTokenSilently,
  loadBiometricRefreshToken,
} from "@lib/auth/biometric";
import { keepOnlyActiveUserSlice } from "@lib/verify/verify-slice";
import * as WebBrowser from "expo-web-browser";

import { detectBiometricKind, kindToLabel } from "@lib/auth/biometric-kind";
import { ensureRoleRecord } from "@lib/profile";
import * as SecureStore from "expo-secure-store";
import Svg, { Path } from "react-native-svg";

/* ====== ICONS ====== */
const EyeIcon = ({ size = 22, color = "#F3E8C9" }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M1.5 12s3.5-6.5 10.5-6.5S22.5 12 22.5 12s-3.5 6.5-10.5 6.5S1.5 12 1.5 12z"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M12 15a3 3 0 100-6 3 3 0 000 6z"
      fill={color}
    />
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



export default function Login() {
  const h = useFadeSlide(0, 10, 380);
  const f1 = useFadeSlide(80, 16, 420);
  const f2 = useFadeSlide(140, 18, 420);
  const btn = useFadeSlide(200, 22, 420);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [showResend, setShowResend] = useState(false);

  // biometrik
  const [bioAvailable, setBioAvailable] = useState(false);
  const [bioReady, setBioReady] = useState(false); // true jika refresh_token sudah tersimpan

  const [bioKind, setBioKind] = useState<"face" | "fingerprint" | "iris" | "unknown">("unknown");
  const bioLabel = kindToLabel(bioKind);

  const emailRedirectTo = useMemo(() => {
    if (Platform.OS === "web") {
      return (typeof window !== "undefined" ? window.location.origin : "") + "/callback";
    }
    // Native (Android/iOS)
    return "my-coach://callback";
  }, []);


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
      if (error) {
        logErrorToServer({
          error: error,
          tag: "Login:handleResend"
        });
        return;
      };
      setErrorText("Link verifikasi telah dikirim ulang. Cek email kamu.");
      setShowResend(false);
    } catch (e: any) {
      setErrorText(e?.message ?? "Gagal mengirim ulang email verifikasi.");
    } finally {
      setLoading(false);
    }
  };

  function safeNavigate(path: string) {
    // Lepas loading dulu
    setLoading(false);
    // Yield microtask sebelum mengganti route
    Promise.resolve().then(() => router.replace(path));
  }

  async function routeByRole(
    userId: string,
    fallbackRole: "customer" | "trainer" = "customer"
  ): Promise<string> {
    function withTimeout<T>(p: PromiseLike<T>, ms = 6000): Promise<T> {
      return new Promise<T>((resolve, reject) => {
        const t = setTimeout(() => reject(new Error("Timeout role")), ms);
        Promise.resolve(p).then(
          (v) => {
            clearTimeout(t);
            resolve(v);
          },
          (e) => {
            clearTimeout(t);
            reject(e);
          }
        );
      });
    }

    let role: "customer" | "trainer" = fallbackRole;

    try {
      console.log("[routeByRole] before query");
      const profRes = await withTimeout(
        supabase
          .from("profiles")
          .select("role")
          .eq("id", userId)
          .maybeSingle()
          .then((res) => res)
      );

      if (profRes.error) {
        logErrorToServer({
          error: profRes.error,
          tag: "Login:routeByRole(profiles)",
        });
        throw profRes.error;
      }

      // 1) Kalau profiles sudah ada & role valid → pakai itu
      if (
        profRes.data &&
        (profRes.data.role === "trainer" || profRes.data.role === "customer")
      ) {
        role = profRes.data.role;
      } else {
        // 2) Tidak ada profile / tidak ada role → coba baca dari metadata user
        const ures = await supabase.auth.getUser();
        const metaRole = ures.data.user?.user_metadata?.role;

        if (metaRole === "trainer" || metaRole === "customer") {
          role = metaRole;
          const email = ures.data.user?.email ?? ures.data.user?.user_metadata?.email ?? null;
          const full_name =
            ures.data.user?.user_metadata?.full_name ??
            ures.data.user?.user_metadata?.name ??
            null;

          await supabase.from("profiles").upsert(
            {
              id: userId,
              role,
              email,
              full_name,
            },
            { onConflict: "id" }
          );
        } else {
          // 3) Tidak bisa infer role sama sekali → paksa ke pilih role
          return "/signup/role?from=login";
        }
      }
    } catch (e) {
      // Query error / timeout → fallback metadata user
      const ures = await supabase.auth.getUser();
      const metaRole = ures.data.user?.user_metadata?.role;

      if (metaRole === "trainer" || metaRole === "customer") {
        role = metaRole;
      } else {
        // tetap tidak ketemu role → paksa pilih role
        return "/signup/role?from=login";
      }
    }

    // Pastikan tabel role spesifik
    try {
      void ensureRoleRecord(userId, role);
    } catch (e) {
      console.log("[routeByRole] ensureRoleRecord err:", e);
    }

    return role === "trainer" ? "/trainer" : "/customer";
  }


  const handleLoginWithGoogle = async () => {
    setErrorText(null);
    setShowResend(false);

    try {
      setLoading(true);
      console.log(emailRedirectTo);

      // Mulai flow OAuth Google via Supabase
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: emailRedirectTo,
          skipBrowserRedirect: true, // penting di React Native / Expo
          queryParams: {
            // opsional, tapi umum dipakai utk dapat refresh_token yang stabil
            access_type: "offline",
            prompt: "consent",
          },
        },
      });

      if (error) {
        logErrorToServer({
          error,
          tag: "Login:handleLoginWithGoogle(signInWithOAuth)",
        });
        setErrorText("Gagal memulai login dengan Google. Coba lagi.");
        return;
      }

      if (!data?.url) {
        setErrorText("Tidak dapat membuka halaman login Google.");
        return;
      }

      // Buka browser / chrome tab ke URL OAuth Google
      await Linking.openURL(data.url);

      // Setelah user selesai login dan redirect ke my-coach://callback,
      // logic lanjutannya (exchange code & routeByRole) kamu taruh di screen /callback
      // misal di app/callback.tsx
    } catch (e: any) {
      logErrorToServer({
        error: e,
        tag: "Login:handleLoginWithGoogle(catch)",
      });
      setErrorText(e?.message ?? "Terjadi kesalahan saat login dengan Google.");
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

    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        const m = String(error.message || "").toLowerCase();

        // ---- klasifikasi pesan yang lebih akurat ----
        // beberapa variasi pesan dari GoTrue
        const notConfirmed =
          m.includes("email not confirmed") ||
          m.includes("confirm your email") ||
          m.includes("email needs to be confirmed") ||
          m.includes("email not verified");

        const invalidCreds =
          m.includes("invalid login credentials") ||
          m.includes("invalid email or password") ||
          m.includes("invalid credentials") ||
          m.includes("invalid password");

        if (notConfirmed) {
          setErrorText("Email belum terverifikasi.");
          setShowResend(true);
          return;
        }
        if (invalidCreds) {
          setErrorText("Salah email/password.");
          return;
        }

        logErrorToServer({
          error: error,
          tag: "Login:handleLogin"
        });
        return;
      }

      const user = data.user;
      if (!user) {
        throw new Error("User tidak ditemukan.")
      };
      if (!user.email_confirmed_at) {
        setErrorText("Email belum terverifikasi. Klik tombol di bawah untuk kirim ulang link.");
        setShowResend(true);
        return;
      }
      console.log("[handleLogin] signed in user:", user.id);

      await keepOnlyActiveUserSlice();

      const path = await routeByRole(user.id);
      safeNavigate(path);
      return;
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

  async function loadShadowRT(): Promise<string | null> {
    try {
      const raw = await SecureStore.getItemAsync("sb_rt_shadow_v1");
      if (!raw) return null;
      const obj = raw.trim().startsWith("{") ? JSON.parse(raw) : { rt: raw };
      return typeof obj.rt === "string" && obj.rt.length > 0 ? obj.rt : null;
    } catch { return null; }
  }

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
      let refreshToken = await loadBiometricRefreshToken(); // baca PROTECTED dulu
      if (!refreshToken) {
        setErrorText(`Tidak menemukan token ${bioLabel}. Aktifkan kembali di Settings.`);
        setBioReady(false);
        return;
      }

      let res = await supabase.auth.refreshSession({ refresh_token: refreshToken });
      if (res.error) {
        const msg = String(res.error.message || "").toLowerCase();
        // Jika PROTECTED gagal (basi), coba SHADOW
        if (msg.includes("invalid refresh token") || msg.includes("not found")) {
          const shadow = await loadShadowRT();
          if (shadow && shadow !== refreshToken) {
            res = await supabase.auth.refreshSession({ refresh_token: shadow });
            if (!res.error) {
              // sukses dengan SHADOW → sinkronkan keduanya agar fresh
              const newRt = res.data.session?.refresh_token;
              if (newRt) {
                await setBiometricRefreshTokenSilentlyIfEnabled(newRt);
                await setBiometricProtectedTokenSilently(newRt);
              }
            }
          }
        }
      }
      if (res.error) throw res.error;

      // lanjut verifikasi, routeByRole, safe navigate seperti sebelumnya…
      const ures = await supabase.auth.getUser();
      const user = ures.data.user;
      if (!user) throw new Error("Gagal mendapatkan user setelah refresh session.");
      if (!user.email_confirmed_at) {
        setErrorText("Email belum terverifikasi. Coba login biasa atau kirim ulang link verifikasi.");
        setShowResend(true);
        return;
      }

      await keepOnlyActiveUserSlice();

      const path = await routeByRole(user.id);
      setLoading(false);
      Promise.resolve().then(() => router.replace(path));
    } catch (e: any) {
      const msg = String(e?.message ?? "").toLowerCase();
      if (msg.includes("invalid refresh token") || msg.includes("not found")) {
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
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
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
                autoCapitalize="none"
                keyboardType="email-address"
                value={email}
                onChangeText={setEmail}
                returnKeyType="next"
              />
            </AnimatedContainer>

            {/* Password */}
            <AnimatedContainer style={f2}>
              <View className="relative w-[100%]">
                <TextInput
                  placeholder="Enter your password"
                  placeholderTextColor="#d3c49c"
                  secureTextEntry={!visible}
                  className="text-[#F3E8C9]"
                  style={{
                    backgroundColor: "#7A6430",
                    borderRadius: wp("3%"),
                    paddingHorizontal: wp("4%"),
                    paddingVertical: hp("1.8%"),
                    fontSize: RFValue(15),
                    marginBottom: hp("1%"),
                    width: "100%",
                  }}
                  value={password}
                  onChangeText={setPassword}
                  returnKeyType="go"
                  onSubmitEditing={handleLogin}
                />
                <TouchableOpacity
                  className="absolute right-4 top-5"
                  onPress={() => setVisible((prev) => !prev)}
                >
                  {visible ? <EyeIcon size={RFValue(20)} /> : <EyeOffIcon size={RFValue(20)} />}
                </TouchableOpacity>
              </View>

              <TouchableOpacity onPress={() => router.push("/forgotpassword")}>
                <Text
                  className="text-right text-[#C79B44]"
                  style={{ fontSize: RFValue(12), width: wp("85%") }}
                >
                  Forgot Password?
                </Text>
              </TouchableOpacity>

            </AnimatedContainer>

            {/* Button + Fingerprint icon */}
            <AnimatedContainer style={btn}>
              <View className="flex-row items-center justify-beetwen gap-6 " style={{ marginTop: hp("3%"), gap: wp("2%") }}>
                <TouchableOpacity activeOpacity={0.9} onPress={handleLogin} disabled={loading}>
                  <LinearGradient
                    colors={["#E7CA66", "#C79B44", "#B8860B"]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={{
                      alignItems: "center",
                      width: wp("65%"),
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
              {/* Divider OR */}
              <View
                style={{
                  marginTop: hp("3%"),
                  width: wp("85%"),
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

              {/* Google Login Button */}
              <View style={{ marginTop: hp("2%"), width: wp("85%"), alignSelf: "center" }}>
                <TouchableOpacity
                  activeOpacity={0.9}
                  onPress={handleLoginWithGoogle}
                  disabled={loading}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "center",
                    paddingVertical: hp("1.6%"),
                    borderRadius: wp("8%"),
                    borderWidth: 1,
                    borderColor: "#C79B44",
                    backgroundColor: "#1C1B1B",
                    opacity: loading ? 0.7 : 1,
                  }}
                >
                  {/* Bulat kecil sebagai icon placeholder Google (kalau mau nanti ganti logo asli) */}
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
                    <Text style={{ fontWeight: "bold", color: "#4285F4", fontSize: 14 }}>G</Text>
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
