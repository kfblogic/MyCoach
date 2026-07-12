// app/(auth)/signup/trainer-quiz.tsx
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
import * as DocumentPicker from "expo-document-picker";
import * as Notifications from "expo-notifications";
import { RFValue } from "react-native-responsive-fontsize";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";

import { supabase } from "@lib/supabase";
import { parseSupabaseAuthUrl } from "@lib/auth/parseSupabaseAuthUrl";
import { logErrorToServer } from "@lib/errorLogger";
import { keepOnlyActiveUserSlice } from "@lib/verify/verify-slice";
import { ensureRoleRecord } from "@lib/profile";
import { useCategoriesRealtime, type CategoryGroup } from "@hooks/useCategoriesRealtime";
import { uploadLocalToBucket, saveCertificates, guessMime } from "@lib/trainer/certificateActions";
import { insertTrainerSpecialization } from "@lib/trainer/specializationActions";
import { C, F } from "@components/auth/AuthTokens";
import { EyeIcon, EyeOffIcon, GoogleIcon } from "@components/auth/icons";
import AuthStepShell from "@components/auth/AuthStepShell";
import DateField from "@components/auth/DateField";
import LocationSearchSheet, { LocationResult } from "@components/auth/LocationSearchSheet";

type SignupMode = "manual" | "google" | "apple";
type GenderValue = "male" | "female";
type PriceMode = "regular" | "package";

const EXPERIENCE_OPTIONS = ["+1 year", "1-3 years", "4-7 years", "8+ years"];
const BOOKING_TYPES = ["Single", "Couple", "Group", "Corporate"];
const DURATIONS = [30, 60, 90];

type CategoryConfig = {
  bookingTypes: string[];
  duration: number;
  priceMode: PriceMode;
  regularPrice: string;
  packages: { sessions: number; price: string }[];
};

type DraftCertFile = { uri: string; name: string; mime: string; title: string };

const defaultCategoryConfig = (): CategoryConfig => ({
  bookingTypes: [],
  duration: 60,
  priceMode: "regular",
  regularPrice: "",
  packages: [{ sessions: 5, price: "" }],
});

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export default function TrainerQuiz() {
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

  const { groups: categoryGroups } = useCategoriesRealtime();

  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [signupMode, setSignupMode] = useState<SignupMode>("manual");
  const [loading, setLoading] = useState(false);
  const [loadingOAuth, setLoadingOAuth] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  // Step 1
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [birthDate, setBirthDate] = useState<Date | null>(null);
  const [gender, setGender] = useState<GenderValue | "">("");
  const [location, setLocation] = useState<LocationResult | null>(null);
  const [locationSheetOpen, setLocationSheetOpen] = useState(false);

  // Step 2
  const [bio, setBio] = useState("");
  const [experience, setExperience] = useState("");
  const [hasCertifications, setHasCertifications] = useState<boolean | null>(null);
  const [certDrafts, setCertDrafts] = useState<DraftCertFile[]>([]);

  // Step 3 + 4
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([]);
  const [categoryConfig, setCategoryConfig] = useState<Record<string, CategoryConfig>>({});

  // Step 5
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const clearError = () => setErrorText(null);

  const toggleCategory = (id: string) => {
    setSelectedCategoryIds((prev) => {
      if (prev.includes(id)) return prev.filter((c) => c !== id);
      setCategoryConfig((cfg) => (cfg[id] ? cfg : { ...cfg, [id]: defaultCategoryConfig() }));
      return [...prev, id];
    });
  };

  const updateConfig = (id: string, patch: Partial<CategoryConfig>) => {
    setCategoryConfig((cfg) => ({ ...cfg, [id]: { ...(cfg[id] ?? defaultCategoryConfig()), ...patch } }));
  };

  const toggleBookingType = (id: string, type: string) => {
    const cfg = categoryConfig[id] ?? defaultCategoryConfig();
    const next = cfg.bookingTypes.includes(type)
      ? cfg.bookingTypes.filter((t) => t !== type)
      : [...cfg.bookingTypes, type];
    updateConfig(id, { bookingTypes: next });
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

  const hydrateFromUser = async (user: any) => {
    const meta: any = user?.user_metadata || {};
    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name, gender, email, birth_date, bio")
      .eq("id", user.id)
      .maybeSingle();

    setEmail(user.email ?? meta.email ?? profile?.email ?? "");
    setFullName(profile?.full_name ?? meta.full_name ?? meta.name ?? "");
    setGender((profile?.gender ?? meta.gender ?? "") as GenderValue | "");
    setBio(profile?.bio ?? "");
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
      clearError();
      try {
        setLoadingOAuth(true);
        const { data: userData, error: userErr } = await supabase.auth.getUser();
        if (userErr || !userData.user) {
          if (!cancelled) setErrorText("Sesi login tidak ditemukan. Silakan login ulang.");
          return;
        }
        if (cancelled) return;
        await hydrateFromUser(userData.user);
        if (!cancelled) setSignupMode(inferOAuthProvider(userData.user));
      } catch (e: any) {
        if (!cancelled) setErrorText(e?.message ?? "Terjadi kesalahan saat memuat data OAuth.");
      } finally {
        if (!cancelled) setLoadingOAuth(false);
      }
    })();
    return () => { cancelled = true; };
  }, [isOAuthProfileCompletionFlow, provider]);

  const pickCertFiles = async () => {
    try {
      const pick = await DocumentPicker.getDocumentAsync({ multiple: true, type: ["application/pdf", "image/*"] });
      if (!pick.assets || pick.assets.length === 0) return;
      const toAppend: DraftCertFile[] = pick.assets.map((a) => {
        const name = a.name ?? a.uri.split("/").pop() ?? "file";
        return { uri: a.uri!, name, mime: a.mimeType ?? guessMime(name), title: name };
      });
      setCertDrafts((prev) => [...prev, ...toAppend]);
    } catch (e: any) {
      setErrorText(e?.message ?? "Tidak bisa menambahkan file.");
    }
  };

  const removeCertDraft = (idx: number) => setCertDrafts((prev) => prev.filter((_, i) => i !== idx));

  // ---- Finalize: dipanggil setelah auth.users siap (manual signUp atau OAuth) ----
  const finalizeTrainerProfile = async (user: any) => {
    const meta: any = user?.user_metadata || {};

    const profilePayload = {
      id: user.id,
      email: user.email ?? meta.email ?? (email.trim() || null),
      full_name: fullName.trim(),
      gender: gender || null,
      birth_date: birthDate ? birthDate.toISOString().slice(0, 10) : null,
      bio: bio.trim() || null,
      role: "trainer",
      avatar_url: meta.avatar_url ?? meta.picture ?? null,
    };
    const { error: profErr } = await supabase.from("profiles").upsert(profilePayload, { onConflict: "id" });
    if (profErr) { await logErrorToServer({ error: profErr, tag: "trainer-quiz:profilesUpsert" }); throw profErr; }

    try {
      await supabase.auth.updateUser({ data: { full_name: profilePayload.full_name, gender: profilePayload.gender, role: "trainer" } });
    } catch (e) { /* ignore */ }

    await keepOnlyActiveUserSlice();
    try { void ensureRoleRecord(user.id, "trainer"); } catch (e) { /* ignore */ }

    const trainerPayload: Record<string, any> = { id: user.id, years_experience: experience || null };
    if (location) {
      trainerPayload.locations = [
        {
          id: `${Date.now()}`,
          label: location.label,
          phone: "",
          province_code: "", province_name: "",
          regency_code: "", regency_name: "",
          district_code: "", district_name: "",
          village_code: "", village_name: "",
          address: location.label,
          latitude: location.latitude,
          longitude: location.longitude,
          is_default: true,
        },
      ];
    }
    const { error: trainerErr } = await supabase.from("trainer").upsert(trainerPayload, { onConflict: "id" });
    if (trainerErr) await logErrorToServer({ error: trainerErr, tag: "trainer-quiz:trainerUpsert" });

    // Sertifikat
    if (certDrafts.length > 0) {
      try {
        const uploaded = [];
        for (const d of certDrafts) {
          uploaded.push(await uploadLocalToBucket(user.id, d.uri, d.name, d.mime, d.title));
        }
        await saveCertificates(user.id, uploaded);
      } catch (e) {
        await logErrorToServer({ error: e, tag: "trainer-quiz:uploadCertificates" });
      }
    }

    // Spesialisasi + availability per kategori terpilih
    for (const categoryId of selectedCategoryIds) {
      const cfg = categoryConfig[categoryId] ?? defaultCategoryConfig();
      const regularPriceNum = Number(cfg.regularPrice) || 0;

      try {
        await insertTrainerSpecialization({
          trainerId: user.id,
          categoryId,
          certificate: null,
          price: regularPriceNum,
        });
      } catch (e) {
        await logErrorToServer({ error: e, tag: "trainer-quiz:insertSpecialization" });
      }

      if (cfg.bookingTypes.length > 0) {
        const sessionPackages = cfg.priceMode === "package"
          ? cfg.packages.filter((p) => p.price).map((p) => ({ sessions: p.sessions, price: Number(p.price) || 0 }))
          : [];

        try {
          // ponytail: wizard belum ada picker hari/jam (tidak ada di Figma) — default
          // jadwal seminggu penuh 06:00-21:00, trainer sesuaikan lagi di layar Availability.
          await supabase.from("trainer_availability").insert({
            trainer_id: user.id,
            service_category_id: categoryId,
            days: [0, 1, 2, 3, 4, 5, 6],
            start_time: "06:00:00",
            end_time: "21:00:00",
            booking_types: cfg.bookingTypes,
            session_packages: sessionPackages,
            session_duration_minutes: cfg.duration,
          });
        } catch (e) {
          await logErrorToServer({ error: e, tag: "trainer-quiz:insertAvailability" });
        }
      }
    }
  };

  const handleManualSignUp = async () => {
    clearError();
    const vPass = validatePassword();
    if (vPass) { setErrorText(vPass); return; }
    try {
      setLoading(true);
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { emailRedirectTo, data: { full_name: fullName.trim(), gender, role: "trainer", signup_mode: "manual" } },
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
        if (!userErr && userData.user) await finalizeTrainerProfile(userData.user);
        await sendSuccessNotification("Pendaftaran Berhasil!", "Selamat datang di MyCoach. Akun kamu sudah aktif.");
        router.replace("/trainer-ready");
        return;
      }

      router.replace({ pathname: "/otp", params: { email: email.trim(), role: "trainer" } });
    } catch (err: any) {
      await logErrorToServer({ error: err, tag: "trainer-quiz:handleManualSignUp" });
      setErrorText(err?.message ?? "Terjadi kesalahan saat registrasi.");
    } finally { setLoading(false); }
  };

  const finishOAuthProfile = async () => {
    clearError();
    try {
      setLoadingOAuth(true);
      const { data: userData, error: userErr } = await supabase.auth.getUser();
      if (userErr || !userData.user) { setErrorText("Sesi login tidak ditemukan. Silakan login ulang."); return; }
      await finalizeTrainerProfile(userData.user);
      await sendSuccessNotification("Pendaftaran Berhasil!", "Profil coach kamu berhasil diperbarui.");
      router.replace("/trainer-ready");
    } catch (e: any) {
      setErrorText(e?.message ?? "Terjadi kesalahan saat menyimpan profil.");
    } finally { setLoadingOAuth(false); }
  };

  const finishOAuthSignup = async (providerTag: "google" | "apple") => {
    clearError();
    try {
      setLoadingOAuth(true);
      const { data: userData, error: userErr } = await supabase.auth.getUser();
      if (userErr || !userData.user) { setErrorText("Gagal mengambil data user dari OAuth."); return; }
      await hydrateFromUser(userData.user);
      setSignupMode(providerTag);
    } catch (e: any) {
      setErrorText(e?.message ?? `Terjadi kesalahan saat sign up dengan ${providerTag}.`);
    } finally { setLoadingOAuth(false); }
  };

  const handleGoogleSignUp = async () => {
    clearError();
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
      setErrorText(e?.message ?? "Terjadi kesalahan saat sign up dengan Google.");
    } finally { setLoadingOAuth(false); }
  };

  const handleAppleSignUp = async () => {
    clearError();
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

  const goNextFrom1 = () => {
    clearError();
    const v = validateStep1();
    if (v) { setErrorText(v); return; }
    setStep(2);
  };

  const goNextFrom3Or4 = async () => {
    clearError();
    if (selectedCategoryIds.length > 0) { setStep(4); return; }
    await goToStep5OrFinish();
  };

  const goToStep5OrFinish = async () => {
    clearError();
    if (signupMode === "manual") { setStep(5); return; }
    await finishOAuthProfile();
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

  const titles: Record<number, { h: string; sub: string }> = {
    1: { h: "LET'S GET TO KNOW YOU", sub: "Tell us a little about yourself so clients can find and connect with you." },
    2: { h: "BUILD YOUR COACHING PROFILE", sub: "Share your background and expertise so we can match you with the right clients." },
    3: { h: "WHAT DO YOU OFFER", sub: "Let others know what services you provide and when you're available." },
    4: { h: "SERVICE SETTINGS", sub: "Atur tipe sesi, durasi, dan harga untuk tiap kategori yang kamu pilih." },
    5: { h: "CREATE PASSWORD", sub: "Buat password untuk mengamankan akun kamu." },
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />
      <SafeAreaView style={{ flex: 1 }}>
        <AuthStepShell
          segments={5}
          activeIndex={step}
          onBack={() => (step === 1 ? router.back() : setStep((s) => (s - 1) as any))}
        />

        <ScrollView contentContainerStyle={{ paddingHorizontal: wp("7%"), paddingBottom: hp("5%") }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <View style={{ marginTop: hp("1%"), marginBottom: hp("3%") }}>
            <Text style={{ fontFamily: F.heading, fontSize: RFValue(22), color: C.textPrimary, letterSpacing: 1 }}>{titles[step].h}</Text>
            <Text style={{ fontFamily: F.body, fontSize: RFValue(13), color: C.textSecondary, marginTop: 4, lineHeight: RFValue(13) * 1.5 }}>{titles[step].sub}</Text>
          </View>

          {errorText && (
            <View style={{ backgroundColor: C.errorSurface, borderRadius: 10, padding: 12, marginBottom: 14, borderLeftWidth: 3, borderLeftColor: C.error }}>
              <Text style={{ fontFamily: F.body, fontSize: RFValue(12), color: C.error }}>{errorText}</Text>
            </View>
          )}

          {step === 1 && (
            <View style={{ gap: hp("1.5%") }}>
              <View>
                {label("Email")}
                <TextInput
                  placeholder="contoh@email.com" placeholderTextColor={C.placeholder}
                  keyboardType="email-address" autoCapitalize="none"
                  editable={signupMode === "manual"} value={email} onChangeText={setEmail}
                  style={[inputStyle(), signupMode !== "manual" ? { opacity: 0.6 } : null]}
                />
              </View>
              <View>
                {label("What is your fullname?")}
                <TextInput placeholder="Nama lengkap kamu" placeholderTextColor={C.placeholder} value={fullName} onChangeText={setFullName} style={inputStyle()} />
              </View>
              <DateField label="What is your age?" value={birthDate} onChange={setBirthDate} />
              <View>
                {label("What is your gender?")}
                <View style={{ flexDirection: "row", gap: 10 }}>
                  {([{ label: "Male", value: "male" as GenderValue }, { label: "Female", value: "female" as GenderValue }]).map((item) => {
                    const active = gender === item.value;
                    return (
                      <TouchableOpacity
                        key={item.value} onPress={() => setGender(item.value)}
                        style={{ flex: 1, paddingVertical: 12, borderRadius: 12, borderWidth: 1, borderColor: active ? C.primary : C.border, backgroundColor: active ? C.primarySurface : C.surface, alignItems: "center" }}
                      >
                        <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(13), color: active ? C.primary : C.textSecondary }}>{item.label}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
              <View>
                {label("Where are you based?")}
                <TouchableOpacity activeOpacity={0.8} onPress={() => setLocationSheetOpen(true)} style={inputStyle()}>
                  <Text style={{ fontFamily: F.body, fontSize: RFValue(14), color: location ? C.textPrimary : C.placeholder }}>
                    {location?.label ?? "Select Location"}
                  </Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                activeOpacity={0.85} onPress={goNextFrom1} disabled={loading || loadingOAuth}
                style={{ backgroundColor: C.primary, borderRadius: 12, paddingVertical: hp("1.8%"), alignItems: "center", marginTop: hp("1%"), opacity: loading || loadingOAuth ? 0.7 : 1 }}
              >
                <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(14), color: "#1C1C1C" }}>Next</Text>
              </TouchableOpacity>

              {signupMode === "manual" && !isOAuthProfileCompletionFlow && (
                <>
                  <View style={{ flexDirection: "row", alignItems: "center", marginVertical: hp("1.5%") }}>
                    <View style={{ flex: 1, height: 1, backgroundColor: C.divider }} />
                    <Text style={{ fontFamily: F.body, fontSize: RFValue(11), color: C.textMuted, marginHorizontal: 14, letterSpacing: 1 }}>ATAU</Text>
                    <View style={{ flex: 1, height: 1, backgroundColor: C.divider }} />
                  </View>
                  {isIOS ? (
                    <TouchableOpacity onPress={handleAppleSignUp} disabled={loading || loadingOAuth} style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", paddingVertical: hp("1.6%"), borderRadius: 12, borderWidth: 1, borderColor: C.border, backgroundColor: "#000" }}>
                      <Text style={{ fontFamily: F.bodyMedium, fontSize: RFValue(13), color: "#FFF" }}>Lanjutkan dengan Apple</Text>
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity onPress={handleGoogleSignUp} disabled={loading || loadingOAuth} style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", paddingVertical: hp("1.6%"), borderRadius: 12, borderWidth: 1, borderColor: C.border, backgroundColor: C.surface }}>
                      <GoogleIcon size={18} />
                      <Text style={{ fontFamily: F.bodyMedium, fontSize: RFValue(13), color: C.textPrimary, marginLeft: 10 }}>Lanjutkan dengan Google</Text>
                    </TouchableOpacity>
                  )}
                </>
              )}
            </View>
          )}

          {step === 2 && (
            <View style={{ gap: hp("1.5%") }}>
              <View>
                {label("Tell us about yourself")}
                <TextInput
                  placeholder="Ceritakan pengalaman & keahlian kamu"
                  placeholderTextColor={C.placeholder}
                  value={bio}
                  onChangeText={setBio}
                  multiline
                  numberOfLines={4}
                  style={[inputStyle(), { minHeight: hp("12%"), textAlignVertical: "top" }]}
                />
              </View>

              <View>
                {label("How many years of coaching experience do you have?")}
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                  {EXPERIENCE_OPTIONS.map((opt) => {
                    const active = experience === opt;
                    return (
                      <TouchableOpacity
                        key={opt} onPress={() => setExperience(opt)}
                        style={{ paddingVertical: 10, paddingHorizontal: 14, borderRadius: 10, borderWidth: 1, borderColor: active ? C.primary : C.border, backgroundColor: active ? C.primarySurface : C.surface }}
                      >
                        <Text style={{ fontFamily: F.body, fontSize: RFValue(12), color: active ? C.primary : C.textSecondary }}>{opt}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              <View>
                {label("Do you have any certifications?")}
                <View style={{ flexDirection: "row", gap: 10 }}>
                  {[{ label: "Yes", value: true }, { label: "No", value: false }].map((item) => {
                    const active = hasCertifications === item.value;
                    return (
                      <TouchableOpacity
                        key={item.label} onPress={() => setHasCertifications(item.value)}
                        style={{ flex: 1, paddingVertical: 12, borderRadius: 12, borderWidth: 1, borderColor: active ? C.primary : C.border, backgroundColor: active ? C.primarySurface : C.surface, alignItems: "center" }}
                      >
                        <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(13), color: active ? C.primary : C.textSecondary }}>{item.label}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {hasCertifications && (
                <View style={{ gap: 10 }}>
                  {certDrafts.map((d, i) => (
                    <View key={`${d.uri}-${i}`} style={{ flexDirection: "row", alignItems: "center", backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 12, padding: 10 }}>
                      <TextInput
                        value={d.title}
                        onChangeText={(t) => setCertDrafts((prev) => prev.map((it, idx) => (idx === i ? { ...it, title: t } : it)))}
                        placeholder="Nama sertifikat"
                        placeholderTextColor={C.placeholder}
                        style={{ flex: 1, fontFamily: F.body, fontSize: RFValue(13), color: C.textPrimary }}
                      />
                      <TouchableOpacity onPress={() => removeCertDraft(i)}>
                        <Text style={{ color: C.error, fontFamily: F.bodySemiBold, fontSize: RFValue(16) }}>×</Text>
                      </TouchableOpacity>
                    </View>
                  ))}
                  <TouchableOpacity
                    onPress={pickCertFiles}
                    style={{ borderWidth: 1, borderColor: C.primary, borderRadius: 12, paddingVertical: hp("1.4%"), alignItems: "center" }}
                  >
                    <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(12), color: C.primary }}>+ Upload File</Text>
                  </TouchableOpacity>
                </View>
              )}

              <View style={{ flexDirection: "row", gap: 10, marginTop: hp("1%") }}>
                <TouchableOpacity onPress={() => setStep(1)} style={{ flex: 1, borderWidth: 1, borderColor: C.border, borderRadius: 12, paddingVertical: hp("1.8%"), alignItems: "center" }}>
                  <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(14), color: C.textSecondary }}>Previous</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setStep(3)} style={{ flex: 1, backgroundColor: C.primary, borderRadius: 12, paddingVertical: hp("1.8%"), alignItems: "center" }}>
                  <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(14), color: "#1C1C1C" }}>Next</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {step === 3 && (
            <View style={{ gap: hp("2%") }}>
              <Text style={{ fontFamily: F.body, fontSize: RFValue(11), color: C.textMuted }}>Multiple selections allowed</Text>
              {categoryGroups.length === 0 ? (
                <ActivityIndicator color={C.primary} />
              ) : (
                categoryGroups.map((group: CategoryGroup) => (
                  <View key={group.id} style={{ gap: 8 }}>
                    <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(13), color: C.textPrimary }}>{group.name}</Text>
                    {group.categories.map((cat) => {
                      const active = selectedCategoryIds.includes(cat.id);
                      return (
                        <TouchableOpacity
                          key={cat.id}
                          onPress={() => toggleCategory(cat.id)}
                          style={{
                            flexDirection: "row", alignItems: "center", justifyContent: "space-between",
                            paddingVertical: hp("1.6%"), paddingHorizontal: wp("4%"), borderRadius: 12,
                            borderWidth: 1, borderColor: active ? C.primary : C.border,
                            backgroundColor: active ? C.primarySurface : C.surface,
                          }}
                        >
                          <Text style={{ fontFamily: F.body, fontSize: RFValue(13), color: active ? C.primary : C.textPrimary }}>{cat.name}</Text>
                          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                            {active && (
                              <Text onPress={() => setStep(4)} style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(11), color: C.link }}>Edit</Text>
                            )}
                            <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: active ? C.primary : C.border, backgroundColor: active ? C.primary : "transparent" }} />
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                ))
              )}

              <View style={{ flexDirection: "row", gap: 10, marginTop: hp("1%") }}>
                <TouchableOpacity onPress={() => setStep(2)} style={{ flex: 1, borderWidth: 1, borderColor: C.border, borderRadius: 12, paddingVertical: hp("1.8%"), alignItems: "center" }}>
                  <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(14), color: C.textSecondary }}>Previous</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={goNextFrom3Or4} style={{ flex: 1, backgroundColor: C.primary, borderRadius: 12, paddingVertical: hp("1.8%"), alignItems: "center" }}>
                  <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(14), color: "#1C1C1C" }}>Next</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {step === 4 && (
            <View style={{ gap: hp("2.5%") }}>
              {selectedCategoryIds.map((categoryId) => {
                const cat = categoryGroups.flatMap((g) => g.categories).find((c) => c.id === categoryId);
                const cfg = categoryConfig[categoryId] ?? defaultCategoryConfig();
                return (
                  <View key={categoryId} style={{ borderWidth: 1, borderColor: C.border, borderRadius: 14, padding: wp("4%"), gap: hp("1.4%") }}>
                    <Text style={{ fontFamily: F.heading, fontSize: RFValue(16), color: C.primary }}>{cat?.name ?? "Kategori"}</Text>

                    <View>
                      {label("Session Types (Multiple selections allowed)")}
                      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                        {BOOKING_TYPES.map((bt) => {
                          const active = cfg.bookingTypes.includes(bt);
                          return (
                            <TouchableOpacity
                              key={bt} onPress={() => toggleBookingType(categoryId, bt)}
                              style={{ paddingVertical: 10, paddingHorizontal: 14, borderRadius: 10, borderWidth: 1, borderColor: active ? C.primary : C.border, backgroundColor: active ? C.primarySurface : C.surface }}
                            >
                              <Text style={{ fontFamily: F.body, fontSize: RFValue(12), color: active ? C.primary : C.textSecondary }}>{bt}</Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>

                    <View>
                      {label("How many times per session?")}
                      <View style={{ flexDirection: "row", gap: 8 }}>
                        {DURATIONS.map((d) => {
                          const active = cfg.duration === d;
                          return (
                            <TouchableOpacity
                              key={d} onPress={() => updateConfig(categoryId, { duration: d })}
                              style={{ flex: 1, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: active ? C.primary : C.border, backgroundColor: active ? C.primarySurface : C.surface, alignItems: "center" }}
                            >
                              <Text style={{ fontFamily: F.body, fontSize: RFValue(12), color: active ? C.primary : C.textSecondary }}>{d} min</Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>

                    <View>
                      {label("How would you like to offer this service?")}
                      <View style={{ flexDirection: "row", gap: 10, marginBottom: 10 }}>
                        {([{ label: "Regular Sessions", value: "regular" as PriceMode }, { label: "Package Sessions", value: "package" as PriceMode }]).map((item) => {
                          const active = cfg.priceMode === item.value;
                          return (
                            <TouchableOpacity
                              key={item.value} onPress={() => updateConfig(categoryId, { priceMode: item.value })}
                              style={{ flex: 1, paddingVertical: 12, borderRadius: 12, borderWidth: 1, borderColor: active ? C.primary : C.border, backgroundColor: active ? C.primarySurface : C.surface, alignItems: "center" }}
                            >
                              <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(12), color: active ? C.primary : C.textSecondary }}>{item.label}</Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>

                      {cfg.priceMode === "regular" ? (
                        <TextInput
                          placeholder="Rp 0" placeholderTextColor={C.placeholder} keyboardType="numeric"
                          value={cfg.regularPrice} onChangeText={(t) => updateConfig(categoryId, { regularPrice: t })}
                          style={inputStyle()}
                        />
                      ) : (
                        <View style={{ gap: 8 }}>
                          {cfg.packages.map((pkg, idx) => (
                            <View key={idx} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                              <Text style={{ fontFamily: F.body, fontSize: RFValue(12), color: C.textSecondary, width: wp("18%") }}>{pkg.sessions} Session</Text>
                              <TextInput
                                placeholder="Rp 0" placeholderTextColor={C.placeholder} keyboardType="numeric"
                                value={pkg.price}
                                onChangeText={(t) => {
                                  const next = cfg.packages.map((p, i) => (i === idx ? { ...p, price: t } : p));
                                  updateConfig(categoryId, { packages: next });
                                }}
                                style={[inputStyle(), { flex: 1 }]}
                              />
                            </View>
                          ))}
                          <View style={{ flexDirection: "row", gap: 8 }}>
                            {[10, 15].map((n) => (
                              <TouchableOpacity
                                key={n}
                                onPress={() => {
                                  if (cfg.packages.some((p) => p.sessions === n)) return;
                                  updateConfig(categoryId, { packages: [...cfg.packages, { sessions: n, price: "" }] });
                                }}
                                style={{ paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: C.border }}
                              >
                                <Text style={{ fontFamily: F.body, fontSize: RFValue(11), color: C.textSecondary }}>+ {n} Session</Text>
                              </TouchableOpacity>
                            ))}
                          </View>
                        </View>
                      )}
                    </View>
                  </View>
                );
              })}

              <View style={{ flexDirection: "row", gap: 10 }}>
                <TouchableOpacity onPress={() => setStep(3)} style={{ flex: 1, borderWidth: 1, borderColor: C.border, borderRadius: 12, paddingVertical: hp("1.8%"), alignItems: "center" }}>
                  <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(14), color: C.textSecondary }}>Previous</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={goToStep5OrFinish} disabled={loadingOAuth} style={{ flex: 1, backgroundColor: C.primary, borderRadius: 12, paddingVertical: hp("1.8%"), alignItems: "center", opacity: loadingOAuth ? 0.7 : 1 }}>
                  {loadingOAuth ? <ActivityIndicator color="#1C1C1C" /> : (
                    <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(14), color: "#1C1C1C" }}>{signupMode === "manual" ? "Next" : "Finish"}</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          )}

          {step === 5 && (
            <View style={{ gap: hp("1.5%") }}>
              <View>
                {label("Password 8 Character")}
                <View style={{ position: "relative" }}>
                  <TextInput placeholder="Minimal 6 karakter" placeholderTextColor={C.placeholder} secureTextEntry={!showPassword} value={password} onChangeText={setPassword} style={inputStyle()} />
                  <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={{ position: "absolute", right: wp("4%"), top: "30%" }}>
                    {showPassword ? <EyeIcon /> : <EyeOffIcon />}
                  </TouchableOpacity>
                </View>
              </View>
              <View>
                {label("Password Confirmation")}
                <View style={{ position: "relative" }}>
                  <TextInput placeholder="Ulangi password" placeholderTextColor={C.placeholder} secureTextEntry={!showConfirm} value={confirmPassword} onChangeText={setConfirmPassword} style={inputStyle()} />
                  <TouchableOpacity onPress={() => setShowConfirm(!showConfirm)} style={{ position: "absolute", right: wp("4%"), top: "30%" }}>
                    {showConfirm ? <EyeIcon /> : <EyeOffIcon />}
                  </TouchableOpacity>
                </View>
              </View>

              <TouchableOpacity
                activeOpacity={0.85} onPress={handleManualSignUp} disabled={loading}
                style={{ backgroundColor: C.primary, borderRadius: 12, paddingVertical: hp("1.8%"), alignItems: "center", justifyContent: "center", marginTop: hp("1%"), opacity: loading ? 0.7 : 1 }}
              >
                {loading ? <ActivityIndicator color="#1C1C1C" /> : (
                  <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(14), color: "#1C1C1C" }}>Daftar Sekarang</Text>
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

        <LocationSearchSheet
          visible={locationSheetOpen}
          onClose={() => setLocationSheetOpen(false)}
          onSelect={(res) => { setLocation(res); setLocationSheetOpen(false); }}
        />
      </SafeAreaView>
    </View>
  );
}
