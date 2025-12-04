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
import { useLocalSearchParams, router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { keepOnlyActiveUserSlice } from "@lib/verify/verify-slice";
import { ensureRoleRecord } from "@lib/profile";
import { RFValue } from "react-native-responsive-fontsize";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import Svg, { Path } from "react-native-svg";
import { parseSupabaseAuthUrl } from "@lib/auth/parseSupabaseAuthUrl";
import { supabase } from "@lib/supabase";
import { logErrorToServer } from "@lib/errorLogger";
import * as AppleAuthentication from "expo-apple-authentication";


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

type AppRole = "customer" | "trainer";

export default function SignUpCustomer() {
  const { width } = useWindowDimensions();
  const isTablet = width >= 768;
  const { role: roleParam } = useLocalSearchParams<{ role?: string }>();
  const selectedRole: AppRole =
    roleParam === "trainer" ? "trainer" : "customer";
  const [loadingGoogle, setLoadingGoogle] = useState(false);

  const emailRedirectTo = useMemo(() => {
    if (Platform.OS === "web") {
      return (typeof window !== "undefined" ? window.location.origin : "") + "/callback";
    }
    return "my-coach://callback";
  }, []);

  const effectiveRole = useMemo<"customer" | "trainer">(
    () => (roleParam === "trainer" ? "trainer" : "customer"),
    [roleParam]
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
    try {
      setLoadingGoogle(true);

      const redirectTo = emailRedirectTo;

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          skipBrowserRedirect: Platform.OS !== "web",
          queryParams: {
            access_type: "offline",
            prompt: "consent",
          },
        },
      });

      if (error) {
        await logErrorToServer({
          error,
          tag: "Signup:handleGoogleSignUp(signInWithOAuth)",
        });
        setErrorText("Gagal memulai sign up dengan Google.");
        return;
      }

      // Web: biarkan browser redirect biasa
      if (Platform.OS === "web") {
        if (data?.url) {
          window.location.href = data.url;
        } else {
          setErrorText("Tidak dapat membuka halaman Google.");
        }
        return;
      }

      if (!data?.url) {
        setErrorText("Tidak dapat membuka halaman Google.");
        return;
      }

      const result = await WebBrowser.openAuthSessionAsync(
        data.url,
        redirectTo
      );

      if (result.type !== "success" || !result.url) {
        if (result.type === "dismiss") {
          setErrorText("Sign up dengan Google dibatalkan.");
        } else {
          setErrorText("Sign up dengan Google tidak selesai.");
        }
        return;
      }

      const parsed = parseSupabaseAuthUrl(result.url);
      if (parsed.error) {
        setErrorText(parsed.error_description || parsed.error);
        return;
      }

      let { access_token, refresh_token, code } = parsed;

      if (!access_token && !refresh_token && code) {
        const { data: exData, error: exErr } =
          await supabase.auth.exchangeCodeForSession(code);
        if (exErr) {
          await logErrorToServer({
            error: exErr,
            tag: "Signup:Google:exchangeCodeForSession",
          });
          setErrorText("Gagal menukarkan code sign up Google.");
          return;
        }
        access_token = exData.session?.access_token ?? undefined;
        refresh_token = exData.session?.refresh_token ?? undefined;
      }

      if (!access_token || !refresh_token) {
        setErrorText("Callback Google tidak mengandung token login.");
        return;
      }

      const { error: setErr } = await supabase.auth.setSession({
        access_token,
        refresh_token,
      });
      if (setErr) {
        await logErrorToServer({
          error: setErr,
          tag: "Signup:Google:setSession",
        });
        setErrorText("Gagal mengatur sesi Google.");
        return;
      }

      const { data: userData, error: userErr } = await supabase.auth.getUser();
      if (userErr || !userData.user) {
        await logErrorToServer({
          error: userErr ?? new Error("User kosong setelah Google setSession"),
          tag: "Signup:Google:getUser",
        });
        setErrorText("Gagal mendapatkan data user.");
        return;
      }

      const user = userData.user;
      const meta: any = user.user_metadata || {};

      const email =
        user.email ?? meta.email ?? meta.user_email ?? meta.mail ?? null;
      const full_name =
        meta.full_name ??
        meta.name ??
        meta.user_name ??
        meta.given_name ??
        null;
      const avatar_url =
        meta.avatar_url ??
        meta.picture ??
        null;

      // Buat / update profiles dengan role dari params
      const { error: upsertErr } = await supabase.from("profiles").upsert(
        {
          id: user.id,
          email,
          full_name,
          avatar_url,
          role: selectedRole,
        },
        { onConflict: "id" }
      );

      if (upsertErr) {
        await logErrorToServer({
          error: upsertErr,
          tag: "Signup:Google:profilesUpsert",
        });
      }

      await keepOnlyActiveUserSlice();
      try {
        void ensureRoleRecord(user.id, selectedRole);
      } catch (e) {
        console.log("[Signup:Google] ensureRoleRecord err:", e);
      }

      router.replace(selectedRole === "trainer" ? "/trainer" : "/customer");
    } catch (e: any) {
      await logErrorToServer({
        error: e,
        tag: "Signup:handleGoogleSignUp(catch)",
      });
      setErrorText(e?.message ?? "Terjadi kesalahan saat sign up dengan Google.");
    } finally {
      setLoadingGoogle(false);
    }
  };

  const handleAppleSignUp = async () => {
    setErrorText(null);
    setSuccessText(null);

    try {
      setLoadingGoogle(true); // pakai state yang sama saja untuk disabled

      // =======================
      // iOS → Native Apple Sign In
      // =======================
      if (Platform.OS === "ios") {
        try {
          const credential = await AppleAuthentication.signInAsync({
            requestedScopes: [
              AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
              AppleAuthentication.AppleAuthenticationScope.EMAIL,
            ],
          });

          if (!credential.identityToken) {
            throw new Error("Tidak ada identityToken dari Apple.");
          }

          // Login/signup ke Supabase pakai idToken Apple
          const { data: signData, error: signErr } =
            await supabase.auth.signInWithIdToken({
              provider: "apple",
              token: credential.identityToken,
            });

          if (signErr) {
            await logErrorToServer({
              error: signErr,
              tag: "Signup:Apple:signInWithIdToken",
            });
            setErrorText("Gagal sign up dengan Apple.");
            return;
          }

          // Optional: update nama user dari Apple (nama hanya dikirim sekali)
          if (credential.fullName) {
            const parts: string[] = [];
            if (credential.fullName.givenName)
              parts.push(credential.fullName.givenName);
            if (credential.fullName.middleName)
              parts.push(credential.fullName.middleName);
            if (credential.fullName.familyName)
              parts.push(credential.fullName.familyName);

            const fullNameFromApple = parts.join(" ");

            try {
              await supabase.auth.updateUser({
                data: {
                  full_name: fullNameFromApple || undefined,
                  given_name: credential.fullName.givenName ?? undefined,
                  family_name: credential.fullName.familyName ?? undefined,
                },
              });
            } catch (e) {
              console.log("[Signup:Apple] updateUser ignore error:", e);
            }
          }

          // Ambil user & buat profiles dengan role dari signup
          const { data: userData, error: userErr } =
            await supabase.auth.getUser();
          if (userErr || !userData.user) {
            await logErrorToServer({
              error:
                userErr ??
                new Error("User kosong setelah Apple signInWithIdToken (signup)"),
              tag: "Signup:Apple:getUser",
            });
            setErrorText("Gagal mendapatkan data user.");
            return;
          }

          const user = userData.user;
          const meta: any = user.user_metadata || {};

          const email =
            user.email ?? meta.email ?? meta.user_email ?? meta.mail ?? null;
          const full_name =
            meta.full_name ??
            meta.name ??
            meta.user_name ??
            meta.given_name ??
            null;
          const avatar_url =
            meta.avatar_url ??
            meta.picture ??
            null;

          // Buat / update profiles dengan role dari params (selectedRole)
          const { error: upsertErr } = await supabase.from("profiles").upsert(
            {
              id: user.id,
              email,
              full_name,
              avatar_url,
              role: selectedRole,
            },
            { onConflict: "id" }
          );

          if (upsertErr) {
            await logErrorToServer({
              error: upsertErr,
              tag: "Signup:Apple:profilesUpsert",
            });
          }

          await keepOnlyActiveUserSlice();
          try {
            void ensureRoleRecord(user.id, selectedRole);
          } catch (e) {
            console.log("[Signup:Apple] ensureRoleRecord err:", e);
          }

          router.replace(
            selectedRole === "trainer" ? "/trainer" : "/customer"
          );
          return;
        } catch (e: any) {
          if (e?.code === "ERR_REQUEST_CANCELED") {
            setErrorText("Sign up dengan Apple dibatalkan.");
            return;
          }
          await logErrorToServer({
            error: e,
            tag: "Signup:Apple:nativeSignIn(catch)",
          });
          setErrorText(
            e?.message ?? "Terjadi kesalahan saat sign up dengan Apple."
          );
          return;
        } finally {
          setLoadingGoogle(false);
        }
      }

      // =======================
      // Non-iOS → fallback OAuth (kalau mau)
      // =======================
      const redirectTo = emailRedirectTo;

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "apple",
        options: {
          redirectTo,
          skipBrowserRedirect: Platform.OS !== "web",
        },
      });

      if (error) {
        await logErrorToServer({
          error,
          tag: "Signup:Apple:signInWithOAuth",
        });
        setErrorText("Gagal memulai sign up dengan Apple.");
        return;
      }

      if (Platform.OS === "web") {
        if (data?.url) {
          window.location.href = data.url;
        } else {
          setErrorText("Tidak dapat membuka halaman Apple.");
        }
        return;
      }

      if (!data?.url) {
        setErrorText("Tidak dapat membuka halaman Apple.");
        return;
      }

      const result = await WebBrowser.openAuthSessionAsync(
        data.url,
        redirectTo
      );

      if (result.type !== "success" || !result.url) {
        if (result.type === "dismiss") {
          setErrorText("Sign up dengan Apple dibatalkan.");
        } else {
          setErrorText("Sign up dengan Apple tidak selesai.");
        }
        return;
      }

      const parsed = parseSupabaseAuthUrl(result.url);
      if (parsed.error) {
        setErrorText(parsed.error_description || parsed.error);
        return;
      }

      let { access_token, refresh_token, code } = parsed;

      if (!access_token && !refresh_token && code) {
        const { data: exData, error: exErr } =
          await supabase.auth.exchangeCodeForSession(code);
        if (exErr) {
          await logErrorToServer({
            error: exErr,
            tag: "Signup:Apple:exchangeCodeForSession",
          });
          setErrorText("Gagal menukarkan code sign up Apple.");
          return;
        }
        access_token = exData.session?.access_token ?? undefined;
        refresh_token = exData.session?.refresh_token ?? undefined;
      }

      if (!access_token || !refresh_token) {
        setErrorText("Callback Apple tidak mengandung token login.");
        return;
      }

      const { error: setErr } = await supabase.auth.setSession({
        access_token,
        refresh_token,
      });
      if (setErr) {
        await logErrorToServer({
          error: setErr,
          tag: "Signup:Apple:setSession",
        });
        setErrorText("Gagal mengatur sesi Apple.");
        return;
      }

      const { data: userData, error: userErr } = await supabase.auth.getUser();
      if (userErr || !userData.user) {
        await logErrorToServer({
          error: userErr ?? new Error("User kosong setelah Apple setSession"),
          tag: "Signup:Apple:getUser(afterOAuth)",
        });
        setErrorText("Gagal mendapatkan data user.");
        return;
      }

      const user = userData.user;
      const meta: any = user.user_metadata || {};

      const email =
        user.email ?? meta.email ?? meta.user_email ?? meta.mail ?? null;
      const full_name =
        meta.full_name ??
        meta.name ??
        meta.user_name ??
        meta.given_name ??
        null;
      const avatar_url =
        meta.avatar_url ??
        meta.picture ??
        null;

      const { error: upsertErr } = await supabase.from("profiles").upsert(
        {
          id: user.id,
          email,
          full_name,
          avatar_url,
          role: selectedRole,
        },
        { onConflict: "id" }
      );

      if (upsertErr) {
        await logErrorToServer({
          error: upsertErr,
          tag: "Signup:Apple:profilesUpsert(fallback)",
        });
      }

      await keepOnlyActiveUserSlice();
      try {
        void ensureRoleRecord(user.id, selectedRole);
      } catch (e) {
        console.log("[Signup:Apple] ensureRoleRecord err (fallback):", e);
      }

      router.replace(selectedRole === "trainer" ? "/trainer" : "/customer");
    } catch (e: any) {
      await logErrorToServer({
        error: e,
        tag: "Signup:handleAppleSignUp(outerCatch)",
      });
      setErrorText(
        e?.message ?? "Terjadi kesalahan saat sign up dengan Apple."
      );
    } finally {
      setLoadingGoogle(false);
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

          {Platform.OS === "android" && (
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
          )}

          {/* Apple Sign Up Button (khusus iOS) */}
          {Platform.OS === "ios" && (
            <View
              style={{
                marginTop: hp("1.5%"),
                width: wp("80%"),
                alignSelf: "center",
              }}
            >
              <TouchableOpacity
                activeOpacity={0.9}
                onPress={handleAppleSignUp}
                disabled={loading || loadingGoogle}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  paddingVertical: hp("1.6%"),
                  borderRadius: 30,
                  borderWidth: 1,
                  borderColor: "#C79B44",
                  backgroundColor: "#000",
                  opacity: loading || loadingGoogle ? 0.7 : 1,
                }}
              >
                <View
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 11,
                    backgroundColor: "#000",
                    alignItems: "center",
                    justifyContent: "center",
                    marginRight: 8,
                  }}
                >
                  <Text style={{ color: "#FFF", fontSize: 18 }}></Text>
                </View>

                <Text
                  style={{
                    color: "#F3E8C9",
                    fontSize: RFValue(14),
                    fontWeight: "600",
                  }}
                >
                  Continue with Apple
                </Text>
              </TouchableOpacity>
            </View>
          )}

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
