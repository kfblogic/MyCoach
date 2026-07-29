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
  Alert,
  KeyboardAvoidingView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import * as AppleAuthentication from "expo-apple-authentication";
import * as Notifications from "expo-notifications";
import { RFValue } from "react-native-responsive-fontsize";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";

import { supabase } from "@lib/supabase";
import { toLocalDateString } from "@lib/toLocalDateString";
import { parseSupabaseAuthUrl } from "@lib/auth/parseSupabaseAuthUrl";
import { logErrorToServer } from "@lib/errorLogger";
import { keepOnlyActiveUserSlice } from "@lib/verify/verify-slice";
import { ensureRoleRecord } from "@lib/profile";
import { C, F } from "@components/auth/AuthTokens";
import { EyeIcon, EyeOffIcon, GoogleIcon } from "@components/auth/icons";
import AuthStepShell from "@components/auth/AuthStepShell";
import DateField from "@components/auth/DateField";
import { getGroupStyle } from "@components/auth/categoryGroupStyle";
import { safeBack } from "@lib/auth/safeBack";

type SignupMode = "manual" | "google" | "apple";
type GenderValue = "male" | "female";

const INTEREST_OPTIONS = [
  "Fitness & Body Training",
  "Mind-Body & Wellness",
  "Sports Skill Coaching",
  "Combat & Self Defense",
  "Outdoor & Adventure",
  "Rehab & Corrective Training",
  "Performance & Mental Coaching",
];

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export default function SignUpCustomer() {
  const { from, provider } = useLocalSearchParams<{ from?: string; provider?: string }>();
  const isOAuthProfileCompletionFlow = from === "oauth";

  const emailRedirectTo = useMemo(() => {
    if (Platform.OS === "web") {
      return (typeof window !== "undefined" ? window.location.origin : "") + "/callback";
    }
    return "my-coach://callback";
  }, []);

  const isIOS = Platform.OS === "ios";
  const isAndroid = Platform.OS === "android";

  const [step, setStep] = useState<1 | 2 | 3>(1);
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
  const [birthDate, setBirthDate] = useState<Date | null>(null);
  const [gender, setGender] = useState<GenderValue | "">("");
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  const [interests, setInterests] = useState<string[]>([]);

  const clearMessages = () => { setErrorText(null); setSuccessText(null); };

  const toggleInterest = (item: string) => {
    setInterests((prev) => (prev.includes(item) ? prev.filter((i) => i !== item) : [...prev, item]));
  };

  const sendSuccessNotification = async (title: string, body: string) => {
    try {
      const { status } = await Notifications.getPermissionsAsync();
      if (status !== "granted") return;
      await Notifications.scheduleNotificationAsync({ content: { title, body }, trigger: null });
    } catch (e) { /* ignore */ }
  };

  const validateStep1 = () => {
    if (!email.trim()) return "Email wajib diisi.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return "Format email tidak valid.";
    if (!fullName.trim()) return "Nama lengkap wajib diisi.";
    return null;
  };

  const validatePassword = () => {
    if (!password || !confirmPassword) return "Password dan konfirmasi password wajib diisi.";
    if (password.length < 6) return "Password minimal 6 karakter.";
    if (password !== confirmPassword) return "Konfirmasi password tidak cocok.";
    return null;
  };

  const hydrateProfileFromUser = async (user: any) => {
    const meta: any = user?.user_metadata || {};
    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name, gender, email, birth_date, height, weight")
      .eq("id", user.id)
      .maybeSingle();

    setEmail(user.email ?? meta.email ?? profile?.email ?? "");
    setFullName(profile?.full_name ?? meta.full_name ?? meta.name ?? "");
    setGender((profile?.gender ?? meta.gender ?? "") as GenderValue | "");
    setHeight(profile?.height ? String(profile.height) : "");
    setWeight(profile?.weight ? String(profile.weight) : "");
    if (profile?.birth_date) setBirthDate(new Date(profile.birth_date));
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
        if (!cancelled) setSignupMode(inferOAuthProvider(userData.user));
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
      gender: gender || null,
      birth_date: birthDate ? toLocalDateString(birthDate) : null,
      height: height ? Number(height) : null,
      weight: weight ? Number(weight) : null,
      role: "customer",
      avatar_url: meta.avatar_url ?? meta.picture ?? null,
    };
    const { error: upsertErr } = await supabase.from("profiles").upsert(payload, { onConflict: "id" });
    if (upsertErr) { await logErrorToServer({ error: upsertErr, tag: "signup:profilesUpsert" }); throw upsertErr; }

    try {
      await supabase.auth.updateUser({
        data: {
          full_name: payload.full_name ?? undefined,
          gender: payload.gender ?? undefined,
          role: "customer",
        },
      });
    } catch (e) { /* ignore */ }

    await keepOnlyActiveUserSlice();
    try { void ensureRoleRecord(user.id, "customer"); } catch (e) { /* ignore */ }

    if (interests.length > 0) {
      try {
        await supabase.from("customer").update({ fitness_interests: interests }).eq("id", user.id);
      } catch (e) { /* ignore */ }
    }
  };

  const goToStep2 = () => {
    clearMessages();
    const v = validateStep1();
    if (v) { setErrorText(v); return; }
    setStep(2);
  };

  // Akun OAuth sudah sign-in sejak awal (tidak ada step password) — Finish/Skip di
  // step ini adalah aksi tulis-ke-DB yang final. Konfirmasi dulu supaya tap tanpa
  // sengaja tidak langsung menyimpan & mengaktifkan akun.
  const confirmFinishOAuth = () => {
    Alert.alert(
      "Selesaikan Pendaftaran?",
      "Profil kamu akan disimpan dan akun langsung aktif.",
      [
        { text: "Batal", style: "cancel" },
        { text: "Selesaikan", onPress: () => { void finishOAuthProfile(); } },
      ]
    );
  };

  const goToStep3OrFinish = async () => {
    clearMessages();
    if (signupMode === "manual") {
      setStep(3);
      return;
    }
    confirmFinishOAuth();
  };

  const skipToPassword = () => {
    clearMessages();
    setInterests([]);
    if (signupMode === "manual") { setStep(3); return; }
    confirmFinishOAuth();
  };

  const handleManualSignUp = async () => {
    clearMessages();
    const vPass = validatePassword();
    if (vPass) { setErrorText(vPass); return; }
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
            gender,
            role: "customer",
            signup_mode: "manual",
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
        router.replace("/customer");
        return;
      }

      // Email belum terverifikasi — arahkan ke OTP jika project ini pakai email OTP,
      // fallback ke pesan link verifikasi kalau belum diaktifkan di dashboard.
      router.replace({ pathname: "/otp", params: { email: email.trim(), role: "customer" } });
    } catch (err: any) {
      await logErrorToServer({ error: err, tag: "signup:handleManualSignUp" });
      setErrorText(err?.message ?? "Terjadi kesalahan saat registrasi.");
    } finally { setLoading(false); }
  };

  const finishOAuthProfile = async () => {
    clearMessages();
    try {
      setLoadingOAuth(true);
      const { data: userData, error: userErr } = await supabase.auth.getUser();
      if (userErr || !userData.user) { setErrorText("Sesi login tidak ditemukan. Silakan login ulang."); return; }
      await syncProfile(userData.user);
      await sendSuccessNotification("Pendaftaran Berhasil!", "Profil kamu berhasil diperbarui.");
      router.replace("/customer");
    } catch (e: any) {
      setErrorText(e?.message ?? "Terjadi kesalahan saat menyimpan profil.");
    } finally { setLoadingOAuth(false); }
  };

  const finishOAuthSignup = async (providerTag: "google" | "apple") => {
    clearMessages();
    try {
      setLoadingOAuth(true);
      const { data: userData, error: userErr } = await supabase.auth.getUser();
      if (userErr || !userData.user) { setErrorText("Gagal mengambil data user dari OAuth."); return; }
      await hydrateProfileFromUser(userData.user);
      setSignupMode(providerTag);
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
        options: { redirectTo: emailRedirectTo, skipBrowserRedirect: Platform.OS !== "web", queryParams: { access_type: "offline", prompt: "consent" } },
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
      if (!access_token || !refresh_token) { setErrorText("Callback Google tidak mengandung token login."); return; }
      const { error: setErr } = await supabase.auth.setSession({ access_token, refresh_token });
      if (setErr) { setErrorText("Gagal mengatur sesi Google."); return; }
      await finishOAuthSignup("google");
    } catch (e: any) {
      await logErrorToServer({ error: e, tag: "signup:handleGoogleSignUp" });
      setErrorText(e?.message ?? "Terjadi kesalahan saat sign up dengan Google.");
    } finally { setLoadingOAuth(false); }
  };

  const handleAppleSignUp = async () => {
    clearMessages();
    try {
      setLoadingOAuth(true);
      if (Platform.OS === "ios") {
        const credential = await AppleAuthentication.signInAsync({
          requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
        });
        if (!credential.identityToken) throw new Error("Tidak ada identityToken dari Apple.");
        const { error: signErr } = await supabase.auth.signInWithIdToken({ provider: "apple", token: credential.identityToken });
        if (signErr) { setErrorText("Gagal sign up dengan Apple."); return; }
        if (credential.fullName) {
          const parts: string[] = [];
          if (credential.fullName.givenName) parts.push(credential.fullName.givenName);
          if (credential.fullName.familyName) parts.push(credential.fullName.familyName);
          try { await supabase.auth.updateUser({ data: { full_name: parts.join(" ") || undefined } }); } catch (e) { /* ignore */ }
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
      if (!access_token || !refresh_token) { setErrorText("Callback Apple tidak mengandung token login."); return; }
      const { error: setErr } = await supabase.auth.setSession({ access_token, refresh_token });
      if (setErr) { setErrorText("Gagal mengatur sesi Apple."); return; }
      await finishOAuthSignup("apple");
    } catch (e: any) {
      setErrorText(e?.message ?? "Terjadi kesalahan saat sign up dengan Apple.");
    } finally { setLoadingOAuth(false); }
  };

  const inputStyle = () => ({
    backgroundColor: C.surface,
    borderColor: C.border,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: wp("4%"),
    paddingVertical: hp("1.8%"),
    fontSize: RFValue(14),
    fontFamily: F.body,
    color: C.textPrimary,
  });

  const label = (text: string) => (
    <Text style={{ fontFamily: F.body, fontSize: RFValue(11), color: C.textSecondary, marginBottom: 6, fontWeight: "500" }}>{text}</Text>
  );

  const OAuthButtons = () => {
    const Button = ({ onPress, bg, children }: { onPress: () => void; bg: string; children: React.ReactNode }) => (
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={onPress}
        disabled={loading || loadingOAuth}
        style={{
          flexDirection: "row", alignItems: "center", justifyContent: "center",
          paddingVertical: hp("1.6%"), borderRadius: 12, borderWidth: 1,
          borderColor: C.border, backgroundColor: bg,
          opacity: loading || loadingOAuth ? 0.6 : 1, marginBottom: hp("1.2%"),
        }}
      >
        {children}
      </TouchableOpacity>
    );
    if (isIOS) {
      return (
        <Button onPress={handleAppleSignUp} bg="#000">
          <Text style={{ fontFamily: F.bodyMedium, fontSize: RFValue(13), color: "#FFF" }}>Lanjutkan dengan Apple</Text>
        </Button>
      );
    }
    if (isAndroid) {
      return (
        <Button onPress={handleGoogleSignUp} bg={C.surface}>
          <GoogleIcon size={18} />
          <Text style={{ fontFamily: F.bodyMedium, fontSize: RFValue(13), color: C.textPrimary, marginLeft: 10 }}>Lanjutkan dengan Google</Text>
        </Button>
      );
    }
    return (
      <>
        <Button onPress={handleGoogleSignUp} bg={C.surface}>
          <GoogleIcon size={18} />
          <Text style={{ fontFamily: F.bodyMedium, fontSize: RFValue(13), color: C.textPrimary, marginLeft: 10 }}>Lanjutkan dengan Google</Text>
        </Button>
        <Button onPress={handleAppleSignUp} bg="#000">
          <Text style={{ fontFamily: F.bodyMedium, fontSize: RFValue(13), color: "#FFF" }}>Lanjutkan dengan Apple</Text>
        </Button>
      </>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />
      <SafeAreaView style={{ flex: 1 }}>
        <AuthStepShell
          segments={3}
          activeIndex={step}
          onBack={() => (step === 1 ? safeBack("/signup/role") : setStep((s) => (s - 1) as 1 | 2 | 3))}
          onSkip={step === 2 ? skipToPassword : undefined}
        />

        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ paddingHorizontal: wp("7%"), paddingBottom: hp("5%") }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <View style={{ marginTop: hp("1%"), marginBottom: hp("3%") }}>
            <Text style={{ fontFamily: F.heading, fontSize: RFValue(24), color: C.textPrimary, letterSpacing: 1 }}>
              {step === 1 ? "TELL US ABOUT YOURSELF" : step === 2 ? "PERSONALIZE YOUR EXPERIENCE" : "CREATE PASSWORD"}
            </Text>
            <Text style={{ fontFamily: F.body, fontSize: RFValue(13), color: C.textSecondary, marginTop: 4, lineHeight: RFValue(13) * 1.5 }}>
              {step === 1
                ? "Help us calculate your health metrics and personalize your fitness plan"
                : step === 2
                ? "Help us recommend activities that fit your lifestyle and health needs"
                : "Buat password untuk mengamankan akun kamu"}
            </Text>
          </View>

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

          {step === 1 && (
            <View style={{ gap: hp("1.5%") }}>
              <View>
                {label("Email")}
                <TextInput
                  placeholder="contoh@email.com"
                  placeholderTextColor={C.placeholder}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  editable={signupMode === "manual"}
                  value={email}
                  onChangeText={setEmail}
                  style={[inputStyle(), signupMode !== "manual" ? { opacity: 0.6 } : null]}
                />
              </View>

              <View>
                {label("Nama Lengkap")}
                <TextInput
                  placeholder="Nama lengkap kamu"
                  placeholderTextColor={C.placeholder}
                  value={fullName}
                  onChangeText={setFullName}
                  style={inputStyle()}
                />
              </View>

              <DateField label="What is your age?" value={birthDate} onChange={setBirthDate} />

              <View>
                {label("What is your gender?")}
                <View style={{ flexDirection: "row", gap: 10 }}>
                  {([{ label: "Male", glyph: "♂", value: "male" as GenderValue }, { label: "Female", glyph: "♀", value: "female" as GenderValue }]).map((item) => {
                    const active = gender === item.value;
                    return (
                      <TouchableOpacity
                        key={item.value}
                        onPress={() => setGender(item.value)}
                        style={{
                          flex: 1, flexDirection: "row", paddingVertical: 12, borderRadius: 12, borderWidth: 1,
                          borderColor: active ? C.primary : C.border,
                          backgroundColor: active ? C.primarySurface : C.surface,
                          alignItems: "center", justifyContent: "center", gap: 6,
                        }}
                      >
                        <Text style={{ fontSize: RFValue(14), color: active ? C.primary : C.textSecondary }}>{item.glyph}</Text>
                        <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(13), color: active ? C.primary : C.textSecondary }}>{item.label}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              <View>
                {label("What's your current body profile?")}
                <View style={{ flexDirection: "row", gap: 10 }}>
                  <TextInput placeholder="cm" placeholderTextColor={C.placeholder} keyboardType="numeric" value={height} onChangeText={setHeight} style={[inputStyle(), { flex: 1 }]} />
                  <TextInput placeholder="kg" placeholderTextColor={C.placeholder} keyboardType="numeric" value={weight} onChangeText={setWeight} style={[inputStyle(), { flex: 1 }]} />
                </View>
              </View>

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={goToStep2}
                disabled={loading || loadingOAuth}
                style={{ backgroundColor: C.primary, borderRadius: 12, paddingVertical: hp("1.8%"), alignItems: "center", marginTop: hp("1%"), opacity: loading || loadingOAuth ? 0.7 : 1 }}
              >
                <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(14), color: "#1C1C1C", letterSpacing: 0.5 }}>Next</Text>
              </TouchableOpacity>

              {signupMode === "manual" && !isOAuthProfileCompletionFlow && (
                <>
                  <View style={{ flexDirection: "row", alignItems: "center", marginVertical: hp("1.5%") }}>
                    <View style={{ flex: 1, height: 1, backgroundColor: C.divider }} />
                    <Text style={{ fontFamily: F.body, fontSize: RFValue(11), color: C.textMuted, marginHorizontal: 14, letterSpacing: 1 }}>ATAU</Text>
                    <View style={{ flex: 1, height: 1, backgroundColor: C.divider }} />
                  </View>
                  <OAuthButtons />
                </>
              )}
            </View>
          )}

          {step === 2 && (
            <View style={{ gap: 10 }}>
              <Text style={{ fontFamily: F.body, fontSize: RFValue(11), color: C.textMuted, marginBottom: 4 }}>Multiple selections allowed</Text>
              {INTEREST_OPTIONS.map((item) => {
                const active = interests.includes(item);
                const { Icon, fg, bg } = getGroupStyle(item);
                return (
                  <TouchableOpacity
                    key={item}
                    onPress={() => toggleInterest(item)}
                    style={{
                      flexDirection: "row", alignItems: "center", gap: wp("3%"),
                      paddingVertical: hp("1.4%"), paddingHorizontal: wp("4%"), borderRadius: 12,
                      borderWidth: 1, borderColor: active ? C.primary : C.border,
                      backgroundColor: active ? C.primarySurface : C.surface,
                    }}
                  >
                    <View style={{ width: wp("9%"), height: wp("9%"), borderRadius: wp("4.5%"), backgroundColor: bg, alignItems: "center", justifyContent: "center" }}>
                      <Icon size={RFValue(16)} color={fg} />
                    </View>
                    <Text style={{ flex: 1, fontFamily: F.body, fontSize: RFValue(13), color: active ? C.primary : C.textPrimary }}>{item}</Text>
                  </TouchableOpacity>
                );
              })}

              <View style={{ flexDirection: "row", gap: 10, marginTop: hp("2%") }}>
                <TouchableOpacity
                  onPress={() => setStep(1)}
                  style={{ flex: 1, borderWidth: 1, borderColor: C.border, borderRadius: 12, paddingVertical: hp("1.8%"), alignItems: "center" }}
                >
                  <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(14), color: C.textSecondary }}>Previous</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={goToStep3OrFinish}
                  disabled={loadingOAuth}
                  style={{ flex: 1, backgroundColor: C.primary, borderRadius: 12, paddingVertical: hp("1.8%"), alignItems: "center", opacity: loadingOAuth ? 0.7 : 1 }}
                >
                  {loadingOAuth ? <ActivityIndicator color="#1C1C1C" /> : (
                    <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(14), color: "#1C1C1C" }}>{signupMode === "manual" ? "Next" : "Finish"}</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          )}

          {step === 3 && (
            <View style={{ gap: hp("1.5%") }}>
              <View>
                {label("Password 8 Character")}
                <View style={{ position: "relative" }}>
                  <TextInput
                    placeholder="Minimal 6 karakter"
                    placeholderTextColor={C.placeholder}
                    secureTextEntry={!showPassword}
                    value={password}
                    onChangeText={setPassword}
                    style={inputStyle()}
                  />
                  <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={{ position: "absolute", right: wp("4%"), top: "30%" }}>
                    {showPassword ? <EyeIcon /> : <EyeOffIcon />}
                  </TouchableOpacity>
                </View>
              </View>

              <View>
                {label("Password Confirmation")}
                <View style={{ position: "relative" }}>
                  <TextInput
                    placeholder="Ulangi password"
                    placeholderTextColor={C.placeholder}
                    secureTextEntry={!showConfirm}
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    style={inputStyle()}
                  />
                  <TouchableOpacity onPress={() => setShowConfirm(!showConfirm)} style={{ position: "absolute", right: wp("4%"), top: "30%" }}>
                    {showConfirm ? <EyeIcon /> : <EyeOffIcon />}
                  </TouchableOpacity>
                </View>
              </View>

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={handleManualSignUp}
                disabled={loading}
                style={{ backgroundColor: C.primary, borderRadius: 12, paddingVertical: hp("1.8%"), alignItems: "center", justifyContent: "center", marginTop: hp("1%"), opacity: loading ? 0.7 : 1 }}
              >
                {loading ? <ActivityIndicator color="#1C1C1C" /> : (
                  <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(14), color: "#1C1C1C", letterSpacing: 0.5 }}>Daftar Sekarang</Text>
                )}
              </TouchableOpacity>
            </View>
          )}

          <View style={{ alignItems: "center", marginTop: hp("4%") }}>
            <Text style={{ fontFamily: F.body, fontSize: RFValue(12), color: C.textSecondary }}>
              Sudah punya akun?{" "}
              <Text onPress={() => router.replace("/sign-in")} style={{ color: C.link, fontWeight: "600" }}>Masuk sekarang</Text>
            </Text>
          </View>
        </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}
