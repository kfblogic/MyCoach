import React, { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Platform,
  StatusBar,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import * as AppleAuthentication from "expo-apple-authentication";
import * as Notifications from "expo-notifications";
import { RFValue } from "react-native-responsive-fontsize";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import Svg, { Path } from "react-native-svg";

import { supabase } from "@lib/supabase";
import { parseSupabaseAuthUrl } from "@lib/auth/parseSupabaseAuthUrl";
import { logErrorToServer } from "@lib/errorLogger";
import { keepOnlyActiveUserSlice } from "@lib/verify/verify-slice";
import { ensureRoleRecord } from "@lib/profile";
import AddressHierarchyPicker, { AddressParts } from "@components/address-hierarchy-picker";

// Figma Design Tokens
const C = {
  bg: "#0A0A0A",
  surface: "#1C1C1C",
  surfaceAlt: "#262626",
  border: "#404040",
  borderFocus: "#EFD36A",
  primary: "#EFD36A",
  primaryHover: "#C7B058",
  primarySurface: "#312E24",
  textPrimary: "#FFFFFF",
  textSecondary: "#9E9E9E",
  textMuted: "#757575",
  placeholder: "#757575",
  error: "#E56D61",
  errorSurface: "#302423",
  success: "#2AC659",
  successSurface: "#1D2D22",
  link: "#EFD36A",
  divider: "#262626",
  stepActive: "#EFD36A",
  stepInactive: "#404040",
};

const F = {
  heading: "Bebas Neue",
  body: "Open Sauce One",
};

type AppRole = "customer" | "trainer";
type SignupMode = "manual" | "google" | "apple";
type GenderValue = "male" | "female";

const EyeIcon = ({ size = 20, color = C.textMuted }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M1.5 12s3.5-6.5 10.5-6.5S22.5 12 22.5 12s-3.5 6.5-10.5 6.5S1.5 12 1.5 12z" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
    <Path d="M12 15a3 3 0 100-6 3 3 0 000 6z" fill={color} />
  </Svg>
);

const EyeOffIcon = ({ size = 20, color = C.textMuted }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M3 3l18 18" stroke={color} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
    <Path d="M10.5 10.5A3 3 0 0113.5 13.5M9.3 5.6A10.45 10.45 0 0112 5.5C19 5.5 22.5 12 22.5 12a11.17 11.17 0 01-4.67 4.67M5.63 5.63A10.86 10.86 0 001.5 12s3.5 6.5 10.5 6.5a10.9 10.9 0 004.37-.87" stroke={color} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

const GoogleIcon = ({ size = 18 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
    <Path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
    <Path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
    <Path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
  </Svg>
);

const BackIcon = ({ size = 18, color = C.primary }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M19 12H5M5 12l7 7M5 12l7-7" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export default function SignUp() {
  const { role: roleParam, from, provider } = useLocalSearchParams<{
    role?: string;
    from?: string;
    provider?: string;
  }>();

  const selectedRole: AppRole = roleParam === "trainer" ? "trainer" : "customer";
  const isOAuthProfileCompletionFlow = from === "oauth";

  const emailRedirectTo = useMemo(() => {
    if (Platform.OS === "web") {
      return (typeof window !== "undefined" ? window.location.origin : "") + "/callback";
    }
    return "my-coach://callback";
  }, []);

  const effectiveRole = useMemo<AppRole>(
    () => (roleParam === "trainer" ? "trainer" : "customer"),
    [roleParam]
  );

  const isIOS = Platform.OS === "ios";
  const isAndroid = Platform.OS === "android";

  const genderOptions: { label: string; value: GenderValue }[] = [
    { label: "Laki-laki", value: "male" },
    { label: "Perempuan", value: "female" },
  ];

  const [step, setStep] = useState<1 | 2>(1);
  const [signupMode, setSignupMode] = useState<SignupMode>("manual");

  const [loading, setLoading] = useState(false);
  const [loadingOAuth, setLoadingOAuth] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [successText, setSuccessText] = useState<string | null>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [gender, setGender] = useState<GenderValue | "">("");

  const [addressParts, setAddressParts] = useState<AddressParts>({
    country: "Indonesia",
    provinceId: "",
    provinceName: "",
    cityId: "",
    cityName: "",
    districtId: "",
    districtName: "",
    villageId: "",
    villageName: "",
    postalCode: "",
    addressDetail: "",
    formattedAddress: "",
  });

  const clearMessages = () => { setErrorText(null); setSuccessText(null); };

  const sendSuccessNotification = async (title: string, body: string) => {
    try {
      const { status } = await Notifications.getPermissionsAsync();
      if (status !== "granted") return;
      await Notifications.scheduleNotificationAsync({ content: { title, body }, trigger: null });
    } catch (e) { /* ignore */ }
  };

  const validateStep1 = () => {
    if (!email.trim() || !password || !confirmPassword) return "Email, password, dan konfirmasi password wajib diisi.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return "Format email tidak valid.";
    if (password.length < 6) return "Password minimal 6 karakter.";
    if (password !== confirmPassword) return "Konfirmasi password tidak cocok.";
    return null;
  };

  const validateStep2 = () => {
    const missing = [];
    if (!fullName.trim()) missing.push("Nama lengkap");
    if (!addressParts.provinceId || !addressParts.cityId || !addressParts.districtId) missing.push("Alamat bertingkat");
    if (!addressParts.addressDetail.trim()) missing.push("Alamat detail");
    if (!phone.trim()) missing.push("Nomor handphone");
    if (!gender) missing.push("Gender");
    if (missing.length === 0) return null;
    if (missing.length === 1) return `${missing[0]} wajib diisi.`;
    const last = missing.pop();
    return `${missing.join(", ")} dan ${last} wajib diisi.`;
  };

  const hydrateProfileFromUser = async (user: any) => {
    const meta: any = user?.user_metadata || {};
    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name, phone, gender, email, country, province, city, district, village, postal_code, address_detail")
      .eq("id", user.id)
      .maybeSingle();

    setEmail(user.email ?? meta.email ?? profile?.email ?? "");
    setFullName(profile?.full_name ?? meta.full_name ?? meta.name ?? "");
    setPhone(profile?.phone ?? meta.phone ?? "");
    setGender((profile?.gender ?? meta.gender ?? "") as GenderValue | "");
    setAddressParts({
      country: profile?.country ?? meta.country ?? "Indonesia",
      provinceId: "",
      provinceName: profile?.province ?? meta.province ?? "",
      cityId: "",
      cityName: profile?.city ?? meta.city ?? "",
      districtId: "",
      districtName: profile?.district ?? meta.district ?? "",
      villageId: "",
      villageName: profile?.village ?? meta.village ?? "",
      postalCode: profile?.postal_code ?? meta.postal_code ?? "",
      addressDetail: profile?.address_detail ?? meta.address_detail ?? "",
      formattedAddress: [
        profile?.address_detail ?? meta.address_detail,
        profile?.district ?? meta.district,
        profile?.city ?? meta.city,
        profile?.province ?? meta.province,
        profile?.country ?? meta.country ?? "Indonesia",
      ].filter(Boolean).join(", "),
    });
  };

  const inferOAuthProvider = (user: any): SignupMode => {
    if (provider === "apple" || provider === "google") return provider;
    const identities = Array.isArray(user?.identities) ? user.identities : [];
    const p = identities.map((i: any) => i?.provider).find((i: any) => i === "apple" || i === "google");
    if (p === "apple" || p === "google") return p;
    const appProvider = user?.app_metadata?.provider;
    if (appProvider === "apple" || appProvider === "google") return appProvider;
    return "google";
  };

  useEffect(() => {
    if (!isOAuthProfileCompletionFlow) return;
    let cancelled = false;
    (async () => {
      clearMessages();
      try {
        setLoadingOAuth(true);
        const { data: userData, error: userErr } = await supabase.auth.getUser();
        if (userErr || !userData.user) {
          if (!cancelled) setErrorText("Sesi login tidak ditemukan. Silakan login ulang.");
          return;
        }
        if (cancelled) return;
        await hydrateProfileFromUser(userData.user);
        if (!cancelled) { setSignupMode(inferOAuthProvider(userData.user)); setStep(2); }
      } catch (e: any) {
        if (!cancelled) setErrorText(e?.message ?? "Terjadi kesalahan saat memuat data OAuth.");
      } finally {
        if (!cancelled) setLoadingOAuth(false);
      }
    })();
    return () => { cancelled = true; };
  }, [isOAuthProfileCompletionFlow, provider]);

  const syncProfile = async (user: any) => {
    const meta: any = user?.user_metadata || {};
    const payload = {
      id: user.id,
      email: user.email ?? meta.email ?? (email.trim() || null),
      full_name: fullName.trim(),
      phone: phone.trim() || null,
      gender: gender || null,
      role: selectedRole,
      country: addressParts.country || "Indonesia",
      province: addressParts.provinceName || null,
      city: addressParts.cityName || null,
      district: addressParts.districtName || null,
      village: addressParts.villageName || null,
      postal_code: addressParts.postalCode || null,
      address_detail: addressParts.addressDetail.trim() || null,
      address: addressParts.formattedAddress || null,
      avatar_url: meta.avatar_url ?? meta.picture ?? null,
    };
    const { error: upsertErr } = await supabase.from("profiles").upsert(payload, { onConflict: "id" });
    if (upsertErr) { await logErrorToServer({ error: upsertErr, tag: "sign-up:profilesUpsert" }); throw upsertErr; }
    try {
      await supabase.auth.updateUser({
        data: {
          full_name: payload.full_name ?? undefined,
          phone: payload.phone ?? undefined,
          gender: payload.gender ?? undefined,
          address: payload.address ?? undefined,
          role: selectedRole,
        },
      });
    } catch (e) { /* ignore */ }
    await keepOnlyActiveUserSlice();
    try { void ensureRoleRecord(user.id, selectedRole); } catch (e) { /* ignore */ }
  };

  const goToStep2 = () => {
    clearMessages();
    const v = validateStep1();
    if (v) { setErrorText(v); return; }
    setSignupMode("manual");
    setStep(2);
  };

  const handleManualSignUp = async () => {
    clearMessages();
    const v2 = validateStep2();
    if (v2) { setErrorText(v2); return; }
    const v1 = validateStep1();
    if (v1) { setErrorText(v1); return; }
    try {
      setLoading(true);
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo,
          data: {
            full_name: fullName.trim(),
            phone: phone.trim(),
            gender,
            role: selectedRole,
            signup_mode: "manual",
            country: addressParts.country || "Indonesia",
            province: addressParts.provinceName || "",
            city: addressParts.cityName || "",
            district: addressParts.districtName || "",
            village: addressParts.villageName || "",
            postal_code: addressParts.postalCode || "",
            address_detail: addressParts.addressDetail || "",
            address: addressParts.formattedAddress || "",
          },
        },
      });
      if (signUpError) {
        const msg = (signUpError.message || "").toLowerCase();
        if (signUpError.code === "user_already_exists" || msg.includes("already registered") || msg.includes("already exists")) {
          setErrorText("Email sudah terdaftar. Silakan login atau gunakan email lain.");
          return;
        }
        throw signUpError;
      }
      if (data.session) {
        const { data: userData, error: userErr } = await supabase.auth.getUser();
        if (!userErr && userData.user) await syncProfile(userData.user);
        await sendSuccessNotification("Pendaftaran Berhasil!", "Selamat datang di MyCoach. Akun kamu sudah aktif.");
        router.replace(selectedRole === "trainer" ? "/trainer" : "/customer");
        return;
      }
      setSuccessText("Registrasi berhasil. Silakan cek email dan klik link verifikasi untuk mengaktifkan akun.");
      await sendSuccessNotification("Pendaftaran Berhasil!", "Silakan cek email untuk memverifikasi akun kamu.");
      setTimeout(() => router.replace("/sign-in"), 1600);
    } catch (err: any) {
      await logErrorToServer({ error: err, tag: "sign-up:handleManualSignUp" });
      setErrorText(err?.message ?? "Terjadi kesalahan saat registrasi.");
    } finally { setLoading(false); }
  };

  const finishOAuthSignup = async (providerTag: "google" | "apple") => {
    clearMessages();
    try {
      setLoadingOAuth(true);
      const { data: userData, error: userErr } = await supabase.auth.getUser();
      if (userErr || !userData.user) { setErrorText("Gagal mengambil data user dari OAuth."); return; }
      await hydrateProfileFromUser(userData.user);
      setSignupMode(providerTag);
      setStep(2);
    } catch (e: any) {
      setErrorText(e?.message ?? `Terjadi kesalahan saat sign up dengan ${providerTag}.`);
    } finally { setLoadingOAuth(false); }
  };

  const handleGoogleSignUp = async () => {
    clearMessages();
    try {
      setLoadingOAuth(true);
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: emailRedirectTo,
          skipBrowserRedirect: Platform.OS !== "web",
          queryParams: { access_type: "offline", prompt: "consent" },
        },
      });
      if (error) { setErrorText("Gagal memulai sign up dengan Google."); return; }
      if (Platform.OS === "web") { if (data?.url) window.location.href = data.url; return; }
      if (!data?.url) { setErrorText("Tidak dapat membuka halaman Google."); return; }
      const result = await WebBrowser.openAuthSessionAsync(data.url, emailRedirectTo);
      if (result.type !== "success" || !result.url) {
        setErrorText(result.type === "dismiss" ? "Sign up dengan Google dibatalkan." : "Sign up dengan Google tidak selesai.");
        return;
      }
      const parsed = parseSupabaseAuthUrl(result.url);
      if (parsed.error) { setErrorText(parsed.error_description || parsed.error); return; }
      let { access_token, refresh_token, code } = parsed;
      if (!access_token && !refresh_token && code) {
        const { data: exData, error: exErr } = await supabase.auth.exchangeCodeForSession(code);
        if (exErr) { setErrorText("Gagal menukarkan code Google."); return; }
        access_token = exData.session?.access_token ?? undefined;
        refresh_token = exData.session?.refresh_token ?? undefined;
      }
      if (!access_token || !refresh_token) { setErrorText("Callback Google tidak mengandung token."); return; }
      const { error: setErr } = await supabase.auth.setSession({ access_token, refresh_token });
      if (setErr) { setErrorText("Gagal mengatur sesi Google."); return; }
      await finishOAuthSignup("google");
    } catch (e: any) {
      setErrorText(e?.message ?? "Terjadi kesalahan saat sign up dengan Google.");
    } finally { setLoadingOAuth(false); }
  };

  const handleAppleSignUp = async () => {
    clearMessages();
    try {
      setLoadingOAuth(true);
      if (Platform.OS === "ios") {
        const credential = await AppleAuthentication.signInAsync({
          requestedScopes: [
            AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
            AppleAuthentication.AppleAuthenticationScope.EMAIL,
          ],
        });
        if (!credential.identityToken) throw new Error("Tidak ada identityToken dari Apple.");
        const { error: signErr } = await supabase.auth.signInWithIdToken({ provider: "apple", token: credential.identityToken });
        if (signErr) { setErrorText("Gagal sign up dengan Apple."); return; }
        if (credential.fullName) {
          const parts: string[] = [];
          if (credential.fullName.givenName) parts.push(credential.fullName.givenName);
          if (credential.fullName.familyName) parts.push(credential.fullName.familyName);
          try {
            await supabase.auth.updateUser({ data: { full_name: parts.join(" ") || undefined } });
          } catch (e) { /* ignore */ }
        }
        await finishOAuthSignup("apple");
        return;
      }
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "apple",
        options: { redirectTo: emailRedirectTo, skipBrowserRedirect: Platform.OS !== "web" },
      });
      if (error) { setErrorText("Gagal memulai sign up dengan Apple."); return; }
      if (Platform.OS === "web") { if (data?.url) window.location.href = data.url; return; }
      if (!data?.url) { setErrorText("Tidak dapat membuka halaman Apple."); return; }
      const result = await WebBrowser.openAuthSessionAsync(data.url, emailRedirectTo);
      if (result.type !== "success" || !result.url) {
        setErrorText(result.type === "dismiss" ? "Sign up dengan Apple dibatalkan." : "Sign up dengan Apple tidak selesai.");
        return;
      }
      const parsed = parseSupabaseAuthUrl(result.url);
      if (parsed.error) { setErrorText(parsed.error_description || parsed.error); return; }
      let { access_token, refresh_token, code } = parsed;
      if (!access_token && !refresh_token && code) {
        const { data: exData, error: exErr } = await supabase.auth.exchangeCodeForSession(code);
        if (exErr) { setErrorText("Gagal menukarkan code Apple."); return; }
        access_token = exData.session?.access_token ?? undefined;
        refresh_token = exData.session?.refresh_token ?? undefined;
      }
      if (!access_token || !refresh_token) { setErrorText("Callback Apple tidak mengandung token."); return; }
      const { error: setErr } = await supabase.auth.setSession({ access_token, refresh_token });
      if (setErr) { setErrorText("Gagal mengatur sesi Apple."); return; }
      await finishOAuthSignup("apple");
    } catch (e: any) {
      setErrorText(e?.message ?? "Terjadi kesalahan saat sign up dengan Apple.");
    } finally { setLoadingOAuth(false); }
  };

  const handleFinalStep = async () => {
    if (signupMode === "manual") { await handleManualSignUp(); return; }
    clearMessages();
    const v2 = validateStep2();
    if (v2) { setErrorText(v2); return; }
    try {
      setLoadingOAuth(true);
      const { data: userData, error: userErr } = await supabase.auth.getUser();
      if (userErr || !userData.user) { setErrorText("Sesi login tidak ditemukan. Silakan login ulang."); return; }
      await syncProfile(userData.user);
      await sendSuccessNotification("Pendaftaran Berhasil!", "Profil kamu berhasil diperbarui.");
      router.replace(selectedRole === "trainer" ? "/trainer" : "/customer");
    } catch (e: any) {
      setErrorText(e?.message ?? "Terjadi kesalahan saat menyimpan profil.");
    } finally { setLoadingOAuth(false); }
  };

  const inputStyle = (focused: boolean = false) => ({
    backgroundColor: C.surface,
    borderColor: focused ? C.borderFocus : C.border,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: wp("4%"),
    paddingVertical: hp("1.8%"),
    fontSize: RFValue(14),
    fontFamily: F.body,
    color: C.textPrimary,
  });

  const OAuthButtons = () => {
    if (isIOS) {
      return (
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={handleAppleSignUp}
          disabled={loading || loadingOAuth}
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            paddingVertical: hp("1.6%"),
            borderRadius: 12,
            borderWidth: 1,
            borderColor: C.border,
            backgroundColor: "#000",
            opacity: loading || loadingOAuth ? 0.6 : 1,
          }}
        >
          <Text style={{ color: "#FFF", fontSize: 18, marginRight: 8 }}></Text>
          <Text style={{ fontFamily: F.body, fontSize: RFValue(13), color: "#FFF", fontWeight: "500" }}>
            Lanjutkan dengan Apple
          </Text>
        </TouchableOpacity>
      );
    }

    if (isAndroid) {
      return (
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={handleGoogleSignUp}
          disabled={loading || loadingOAuth}
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            paddingVertical: hp("1.6%"),
            borderRadius: 12,
            borderWidth: 1,
            borderColor: C.border,
            backgroundColor: C.surface,
            opacity: loading || loadingOAuth ? 0.6 : 1,
          }}
        >
          <GoogleIcon size={18} />
          <Text style={{ fontFamily: F.body, fontSize: RFValue(13), color: C.textPrimary, marginLeft: 10, fontWeight: "500" }}>
            Lanjutkan dengan Google
          </Text>
        </TouchableOpacity>
      );
    }

    return (
      <>
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={handleGoogleSignUp}
          disabled={loading || loadingOAuth}
          style={{
            flexDirection: "row", alignItems: "center", justifyContent: "center",
            paddingVertical: hp("1.6%"), borderRadius: 12, borderWidth: 1,
            borderColor: C.border, backgroundColor: C.surface,
            opacity: loading || loadingOAuth ? 0.6 : 1, marginBottom: hp("1.2%"),
          }}
        >
          <GoogleIcon size={18} />
          <Text style={{ fontFamily: F.body, fontSize: RFValue(13), color: C.textPrimary, marginLeft: 10, fontWeight: "500" }}>
            Lanjutkan dengan Google
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={handleAppleSignUp}
          disabled={loading || loadingOAuth}
          style={{
            flexDirection: "row", alignItems: "center", justifyContent: "center",
            paddingVertical: hp("1.6%"), borderRadius: 12, borderWidth: 1,
            borderColor: C.border, backgroundColor: "#000",
            opacity: loading || loadingOAuth ? 0.6 : 1,
          }}
        >
          <Text style={{ color: "#FFF", fontSize: 18, marginRight: 8 }}></Text>
          <Text style={{ fontFamily: F.body, fontSize: RFValue(13), color: "#FFF", fontWeight: "500" }}>
            Lanjutkan dengan Apple
          </Text>
        </TouchableOpacity>
      </>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />
      <SafeAreaView style={{ flex: 1 }}>
        {/* Header */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            paddingHorizontal: wp("5%"),
            paddingTop: hp("1%"),
            paddingBottom: hp("1.5%"),
          }}
        >
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => {
              if (step === 2) {
                clearMessages();
                if (isOAuthProfileCompletionFlow) {
                  router.replace({
                    pathname: "/signup/role",
                    params: { from: "oauth", ...(provider ? { provider } : {}) },
                  });
                  return;
                }
                setStep(1);
              } else {
                router.back();
              }
            }}
            style={{
              width: wp("10%"),
              height: wp("10%"),
              borderRadius: wp("5%"),
              backgroundColor: C.surface,
              borderWidth: 1,
              borderColor: C.border,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <BackIcon size={18} color={C.primary} />
          </TouchableOpacity>

          {/* Step Indicator */}
          <View style={{ flex: 1, flexDirection: "row", gap: 6, paddingHorizontal: wp("4%") }}>
            <View style={{ flex: 1, height: 3, backgroundColor: step >= 1 ? C.stepActive : C.stepInactive, borderRadius: 4 }} />
            <View style={{ flex: 1, height: 3, backgroundColor: step >= 2 ? C.stepActive : C.stepInactive, borderRadius: 4 }} />
          </View>

          {/* Step label */}
          <Text style={{ fontFamily: F.body, fontSize: RFValue(11), color: C.textMuted }}>
            {step} / 2
          </Text>
        </View>

        <ScrollView
          contentContainerStyle={{ paddingHorizontal: wp("7%"), paddingBottom: hp("5%") }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Title */}
          <View style={{ marginTop: hp("1%"), marginBottom: hp("3%") }}>
            <Text style={{ fontFamily: F.heading, fontSize: RFValue(26), color: C.textPrimary, letterSpacing: 1 }}>
              {step === 1 ? "DAFTAR" : "LENGKAPI PROFIL"}
            </Text>
            <Text style={{ fontFamily: F.body, fontSize: RFValue(13), color: C.textSecondary, marginTop: 4, lineHeight: RFValue(13) * 1.5 }}>
              {step === 1
                ? `Buat akun ${effectiveRole === "trainer" ? "Trainer" : "Customer"} baru`
                : "Isi data diri kamu untuk melanjutkan"}
            </Text>
          </View>

          {/* Messages */}
          {errorText && (
            <View style={{ backgroundColor: C.errorSurface, borderRadius: 10, padding: 12, marginBottom: 14, borderLeftWidth: 3, borderLeftColor: C.error }}>
              <Text style={{ fontFamily: F.body, fontSize: RFValue(12), color: C.error }}>{errorText}</Text>
            </View>
          )}
          {successText && (
            <View style={{ backgroundColor: C.successSurface, borderRadius: 10, padding: 12, marginBottom: 14, borderLeftWidth: 3, borderLeftColor: C.success }}>
              <Text style={{ fontFamily: F.body, fontSize: RFValue(12), color: C.success }}>{successText}</Text>
            </View>
          )}

          {/* Step 1: Credentials */}
          {step === 1 ? (
            <View style={{ gap: hp("1.5%") }}>
              <View>
                <Text style={{ fontFamily: F.body, fontSize: RFValue(11), color: C.textSecondary, marginBottom: 6, fontWeight: "500" }}>Email</Text>
                <TextInput
                  placeholder="contoh@email.com"
                  placeholderTextColor={C.placeholder}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  value={email}
                  onChangeText={setEmail}
                  style={inputStyle()}
                  returnKeyType="next"
                />
              </View>

              <View>
                <Text style={{ fontFamily: F.body, fontSize: RFValue(11), color: C.textSecondary, marginBottom: 6, fontWeight: "500" }}>Password</Text>
                <View style={{ position: "relative" }}>
                  <TextInput
                    placeholder="Minimal 6 karakter"
                    placeholderTextColor={C.placeholder}
                    secureTextEntry={!showPassword}
                    value={password}
                    onChangeText={setPassword}
                    style={inputStyle()}
                    returnKeyType="next"
                  />
                  <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={{ position: "absolute", right: wp("4%"), top: "30%" }}>
                    {showPassword ? <EyeIcon /> : <EyeOffIcon />}
                  </TouchableOpacity>
                </View>
              </View>

              <View>
                <Text style={{ fontFamily: F.body, fontSize: RFValue(11), color: C.textSecondary, marginBottom: 6, fontWeight: "500" }}>Konfirmasi Password</Text>
                <View style={{ position: "relative" }}>
                  <TextInput
                    placeholder="Ulangi password"
                    placeholderTextColor={C.placeholder}
                    secureTextEntry={!showConfirm}
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    style={inputStyle()}
                    returnKeyType="done"
                  />
                  <TouchableOpacity onPress={() => setShowConfirm(!showConfirm)} style={{ position: "absolute", right: wp("4%"), top: "30%" }}>
                    {showConfirm ? <EyeIcon /> : <EyeOffIcon />}
                  </TouchableOpacity>
                </View>
              </View>

              {/* Continue Button */}
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={goToStep2}
                disabled={loading || loadingOAuth}
                style={{
                  backgroundColor: C.primary,
                  borderRadius: 12,
                  paddingVertical: hp("1.8%"),
                  alignItems: "center",
                  marginTop: hp("1%"),
                  opacity: loading || loadingOAuth ? 0.7 : 1,
                }}
              >
                <Text style={{ fontFamily: F.body, fontSize: RFValue(14), fontWeight: "700", color: "#1C1C1C", letterSpacing: 0.5 }}>
                  Lanjutkan
                </Text>
              </TouchableOpacity>

              {/* Divider */}
              <View style={{ flexDirection: "row", alignItems: "center", marginVertical: hp("1.5%") }}>
                <View style={{ flex: 1, height: 1, backgroundColor: C.divider }} />
                <Text style={{ fontFamily: F.body, fontSize: RFValue(11), color: C.textMuted, marginHorizontal: 14, letterSpacing: 1 }}>ATAU</Text>
                <View style={{ flex: 1, height: 1, backgroundColor: C.divider }} />
              </View>

              <OAuthButtons />
            </View>
          ) : (
            // Step 2: Profile
            <View style={{ gap: hp("1.5%") }}>
              <View>
                <Text style={{ fontFamily: F.body, fontSize: RFValue(11), color: C.textSecondary, marginBottom: 6, fontWeight: "500" }}>Nama Lengkap</Text>
                <TextInput
                  placeholder="Nama lengkap kamu"
                  placeholderTextColor={C.placeholder}
                  value={fullName}
                  onChangeText={setFullName}
                  style={inputStyle()}
                  returnKeyType="next"
                />
              </View>

              <AddressHierarchyPicker value={addressParts} onChange={setAddressParts} />

              <View>
                <Text style={{ fontFamily: F.body, fontSize: RFValue(11), color: C.textSecondary, marginBottom: 6, fontWeight: "500" }}>Nomor Handphone</Text>
                <TextInput
                  placeholder="08xxxxxxxxxx"
                  placeholderTextColor={C.placeholder}
                  keyboardType="phone-pad"
                  value={phone}
                  onChangeText={setPhone}
                  style={inputStyle()}
                  returnKeyType="next"
                />
              </View>

              {/* Gender */}
              <View>
                <Text style={{ fontFamily: F.body, fontSize: RFValue(11), color: C.textSecondary, marginBottom: 8, fontWeight: "500" }}>Gender</Text>
                <View style={{ flexDirection: "row", gap: 10 }}>
                  {genderOptions.map((item) => {
                    const active = gender === item.value;
                    return (
                      <TouchableOpacity
                        key={item.value}
                        onPress={() => setGender(item.value)}
                        style={{
                          flex: 1,
                          paddingVertical: 12,
                          borderRadius: 12,
                          borderWidth: 1,
                          borderColor: active ? C.primary : C.border,
                          backgroundColor: active ? C.primarySurface : C.surface,
                          alignItems: "center",
                        }}
                      >
                        <Text style={{ fontFamily: F.body, fontSize: RFValue(13), color: active ? C.primary : C.textSecondary, fontWeight: "600" }}>
                          {item.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Email preview */}
              {signupMode !== "manual" && (
                <View style={{ backgroundColor: C.surfaceAlt, borderRadius: 10, padding: 12, borderWidth: 1, borderColor: C.border }}>
                  <Text style={{ fontFamily: F.body, fontSize: RFValue(11), color: C.textMuted }}>
                    Email: <Text style={{ color: C.textSecondary }}>{email.trim() || "-"}</Text>
                  </Text>
                </View>
              )}

              {/* Submit Button */}
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={handleFinalStep}
                disabled={loading || loadingOAuth}
                style={{
                  backgroundColor: C.primary,
                  borderRadius: 12,
                  paddingVertical: hp("1.8%"),
                  alignItems: "center",
                  justifyContent: "center",
                  marginTop: hp("1%"),
                  opacity: loading || loadingOAuth ? 0.7 : 1,
                }}
              >
                {loading || loadingOAuth ? (
                  <ActivityIndicator color="#1C1C1C" />
                ) : (
                  <Text style={{ fontFamily: F.body, fontSize: RFValue(14), fontWeight: "700", color: "#1C1C1C", letterSpacing: 0.5 }}>
                    {signupMode === "manual" ? "Daftar Sekarang" : "Simpan Profil"}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          )}

          {/* Footer */}
          <View style={{ alignItems: "center", marginTop: hp("4%") }}>
            <Text style={{ fontFamily: F.body, fontSize: RFValue(12), color: C.textSecondary }}>
              Sudah punya akun?{" "}
              <Text onPress={() => router.replace("/sign-in")} style={{ color: C.link, fontWeight: "600" }}>
                Masuk sekarang
              </Text>
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}
