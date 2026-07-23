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
  Switch,
  Alert,
  KeyboardAvoidingView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import * as AppleAuthentication from "expo-apple-authentication";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import * as Notifications from "expo-notifications";
import { Image } from "expo-image";
import { RFValue } from "react-native-responsive-fontsize";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { ChevronDownIcon, ChevronUpIcon } from "react-native-heroicons/outline";

import { supabase } from "@lib/supabase";
import { validateFaceCapture } from "@lib/verify/faceScanValidation";
import { parseSupabaseAuthUrl } from "@lib/auth/parseSupabaseAuthUrl";
import { logErrorToServer } from "@lib/errorLogger";
import { keepOnlyActiveUserSlice } from "@lib/verify/verify-slice";
import { ensureRoleRecord, uploadAvatar } from "@lib/profile";
import { useCategoriesRealtime, type CategoryGroup } from "@hooks/useCategoriesRealtime";
import { uploadLocalToBucket, saveCertificates, guessMime } from "@lib/trainer/certificateActions";
import { insertTrainerSpecialization } from "@lib/trainer/specializationActions";
import { C, F } from "@components/auth/AuthTokens";
import { EyeIcon, EyeOffIcon, GoogleIcon, CameraFillIcon, NoSignIcon, BackIcon } from "@components/auth/icons";
import { getGroupStyle } from "@components/auth/categoryGroupStyle";
import { safeBack } from "@lib/auth/safeBack";
import AuthStepShell from "@components/auth/AuthStepShell";
import DateField from "@components/auth/DateField";
import LocationHierarchyPicker, { AddressParts, DEFAULT_ADDRESS_PARTS } from "@components/auth/LocationHierarchyPicker";

const formatBytes = (bytes?: number) => {
  if (!bytes) return "";
  const mb = bytes / (1024 * 1024);
  return mb >= 0.1 ? `${mb.toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
};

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

type DraftCertFile = { uri: string; name: string; mime: string; title: string; size?: number };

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
  const [address, setAddress] = useState<AddressParts>(DEFAULT_ADDRESS_PARTS);

  // Step 2 (Add Your Profile Photo)
  const [avatarUri, setAvatarUri] = useState<string | null>(null);

  // Step 3 (Build Your Coaching Profile)
  const [bio, setBio] = useState("");
  const [experience, setExperience] = useState("");
  const [hasCertifications, setHasCertifications] = useState<boolean | null>(null);
  const [certDrafts, setCertDrafts] = useState<DraftCertFile[]>([]);

  // Step 4 (What Do You Offer) + Service Settings (per-category, dibuka lewat "Edit")
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([]);
  const [categoryConfig, setCategoryConfig] = useState<Record<string, CategoryConfig>>({});
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);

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
      .select("full_name, gender, email, birth_date, bio, avatar_url")
      .eq("id", user.id)
      .maybeSingle();

    setEmail(user.email ?? meta.email ?? profile?.email ?? "");
    setFullName(profile?.full_name ?? meta.full_name ?? meta.name ?? "");
    setGender((profile?.gender ?? meta.gender ?? "") as GenderValue | "");
    setBio(profile?.bio ?? "");
    setAvatarUri(profile?.avatar_url ?? meta.avatar_url ?? meta.picture ?? null);
    if (profile?.birth_date) setBirthDate(new Date(profile.birth_date));
  };

  const pickAvatarFrom = async (source: "camera" | "library") => {
    const perm = source === "camera"
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (perm.status !== "granted") {
      setErrorText(source === "camera" ? "Izin akses kamera ditolak." : "Izin akses galeri ditolak.");
      return;
    }
    const pickOpts = { allowsEditing: true, aspect: [1, 1] as [number, number], quality: 0.85 };
    const result = source === "camera"
      ? await ImagePicker.launchCameraAsync(pickOpts)
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], ...pickOpts });
    if (result.canceled || !result.assets?.[0]?.uri) return;
    let finalUri = result.assets[0].uri;
    try {
      const manip = await ImageManipulator.manipulateAsync(
        result.assets[0].uri,
        [{ resize: { width: 800 } }],
        { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG }
      );
      finalUri = manip.uri;
    } catch (e) {
      // gagal resize — pakai uri asli
    }
    const check = await validateFaceCapture(finalUri);
    if (!check.ok) {
      setErrorText(check.reasons.join(" "));
      return;
    }
    setAvatarUri(finalUri);
  };

  const pickAvatar = () => {
    Alert.alert("Ubah Foto Profil", undefined, [
      { text: "Ambil Foto", onPress: () => pickAvatarFrom("camera") },
      { text: "Pilih dari Galeri", onPress: () => pickAvatarFrom("library") },
      { text: "Batal", style: "cancel" },
    ]);
  };

  const toggleGroupCollapse = (groupId: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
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
        return { uri: a.uri!, name, mime: a.mimeType ?? guessMime(name), title: name, size: a.size };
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

    let finalAvatarUrl: string | null = meta.avatar_url ?? meta.picture ?? null;
    if (avatarUri?.startsWith("file")) {
      try {
        finalAvatarUrl = await uploadAvatar(user.id, avatarUri);
      } catch (e) {
        await logErrorToServer({ error: e, tag: "trainer-quiz:uploadAvatar" });
      }
    } else if (avatarUri) {
      finalAvatarUrl = avatarUri;
    }

    const profilePayload = {
      id: user.id,
      email: user.email ?? meta.email ?? (email.trim() || null),
      full_name: fullName.trim(),
      gender: gender || null,
      birth_date: birthDate ? birthDate.toISOString().slice(0, 10) : null,
      bio: bio.trim() || null,
      role: "trainer",
      avatar_url: finalAvatarUrl,
    };
    const { error: profErr } = await supabase.from("profiles").upsert(profilePayload, { onConflict: "id" });
    if (profErr) { await logErrorToServer({ error: profErr, tag: "trainer-quiz:profilesUpsert" }); throw profErr; }

    try {
      await supabase.auth.updateUser({ data: { full_name: profilePayload.full_name, gender: profilePayload.gender, role: "trainer" } });
    } catch (e) { /* ignore */ }

    await keepOnlyActiveUserSlice();
    try { void ensureRoleRecord(user.id, "trainer"); } catch (e) { /* ignore */ }

    const trainerPayload: Record<string, any> = { id: user.id, years_experience: experience || null };
    if (address.provinceId) {
      trainerPayload.locations = [
        {
          id: `${Date.now()}`,
          label: address.addressDetail.trim() || address.villageName || address.cityName,
          phone: "",
          province_code: address.provinceId, province_name: address.provinceName,
          regency_code: address.cityId, regency_name: address.cityName,
          district_code: address.districtId, district_name: address.districtName,
          village_code: address.villageId, village_name: address.villageName,
          postal_code: address.postalCode,
          address: address.formattedAddress,
          // ponytail: wizard tidak punya pin peta (Figma juga tidak) — koordinat
          // 0 sampai trainer atur pin presisi di layar Lokasi/Alamat existing.
          latitude: 0,
          longitude: 0,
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

  const goToStep5OrFinish = async () => {
    clearError();
    if (signupMode === "manual") { setStep(5); return; }
    // Akun OAuth sudah sign-in sejak awal (tidak ada step password) — "Finish" di
    // sini adalah aksi tulis-ke-DB yang final. Konfirmasi dulu supaya tap tanpa
    // sengaja tidak langsung menyimpan & mengaktifkan akun coach.
    Alert.alert(
      "Selesaikan Pendaftaran?",
      "Profil coach kamu akan disimpan dan akun langsung aktif.",
      [
        { text: "Batal", style: "cancel" },
        { text: "Selesaikan", onPress: () => { void finishOAuthProfile(); } },
      ]
    );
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
    2: { h: "ADD YOUR PROFILE PHOTO", sub: "A professional photo helps clients recognize and trust you." },
    3: { h: "BUILD YOUR COACHING PROFILE", sub: "Share your background and expertise so we can match you with the right clients." },
    4: { h: "WHAT DO YOU OFFER", sub: "Let others know what services you provide and when you're available." },
    5: { h: "CREATE PASSWORD", sub: "Buat password untuk mengamankan akun kamu." },
  };

  if (editingCategoryId) {
    const editingGroup = categoryGroups.find((g) => g.categories.some((c) => c.id === editingCategoryId));
    const editingCat = editingGroup?.categories.find((c) => c.id === editingCategoryId);
    const cfg = categoryConfig[editingCategoryId] ?? defaultCategoryConfig();
    const isOn = selectedCategoryIds.includes(editingCategoryId);
    const groupStyle = getGroupStyle(editingGroup?.name ?? "");
    const closeOverlay = () => setEditingCategoryId(null);

    return (
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <StatusBar barStyle="light-content" backgroundColor={C.bg} />
        <SafeAreaView style={{ flex: 1 }}>
          <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: wp("5%"), paddingTop: hp("1%"), paddingBottom: hp("1.5%") }}>
            <TouchableOpacity
              activeOpacity={0.8} onPress={closeOverlay}
              style={{ width: wp("10%"), height: wp("10%"), borderRadius: wp("5%"), backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, alignItems: "center", justifyContent: "center", marginRight: wp("3%") }}
            >
              <BackIcon size={18} color={C.primary} />
            </TouchableOpacity>
            <Text style={{ fontFamily: F.heading, fontSize: RFValue(20), color: C.textPrimary, letterSpacing: 0.5 }}>{editingCat?.name ?? "Kategori"}</Text>
          </View>

          <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={{ paddingHorizontal: wp("7%"), paddingBottom: hp("5%") }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 12, padding: wp("4%"), marginBottom: hp("2.5%") }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: wp("3%") }}>
                <View style={{ width: wp("9%"), height: wp("9%"), borderRadius: wp("4.5%"), backgroundColor: groupStyle.bg, alignItems: "center", justifyContent: "center" }}>
                  <groupStyle.Icon size={RFValue(16)} color={groupStyle.fg} />
                </View>
                <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(14), color: C.textPrimary }}>{editingCat?.name ?? "Kategori"}</Text>
              </View>
              <Switch
                value={isOn}
                onValueChange={() => toggleCategory(editingCategoryId)}
                trackColor={{ false: C.border, true: C.success }}
                thumbColor="#FFFFFF"
              />
            </View>

            <Text style={{ fontFamily: F.heading, fontSize: RFValue(18), color: C.textPrimary, letterSpacing: 0.5, marginBottom: 4 }}>SESSION TYPES</Text>
            {label("Which session types do you offer? Multiple selections allowed")}
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: hp("2%") }}>
              {BOOKING_TYPES.map((bt) => {
                const active = cfg.bookingTypes.includes(bt);
                return (
                  <TouchableOpacity
                    key={bt} onPress={() => toggleBookingType(editingCategoryId, bt)}
                    style={{ paddingVertical: 10, paddingHorizontal: 14, borderRadius: 10, borderWidth: 1, borderColor: active ? C.primary : C.border, backgroundColor: active ? C.primarySurface : C.surface }}
                  >
                    <Text style={{ fontFamily: F.body, fontSize: RFValue(12), color: active ? C.primary : C.textSecondary }}>{bt}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={{ marginBottom: hp("2%") }}>
              {label("How many times per sessions?")}
              <View style={{ flexDirection: "row", gap: 8 }}>
                {DURATIONS.map((d) => {
                  const active = cfg.duration === d;
                  return (
                    <TouchableOpacity
                      key={d} onPress={() => updateConfig(editingCategoryId, { duration: d })}
                      style={{ flex: 1, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: active ? C.primary : C.border, backgroundColor: active ? C.primarySurface : C.surface, alignItems: "center" }}
                    >
                      <Text style={{ fontFamily: F.body, fontSize: RFValue(12), color: active ? C.primary : C.textSecondary }}>{d} min</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <View style={{ marginBottom: hp("2%") }}>
              {label("How would you like to offer this service? Multiple selections allowed")}
              <View style={{ gap: 10 }}>
                {([
                  { label: "Regular Sessions", desc: "Allow clients to book individual sessions based on their needs", value: "regular" as PriceMode },
                  { label: "Package Sessions", desc: "Offer pre-defined session bundles at a special package rate", value: "package" as PriceMode },
                ]).map((item) => {
                  const active = cfg.priceMode === item.value;
                  return (
                    <TouchableOpacity
                      key={item.value} onPress={() => updateConfig(editingCategoryId, { priceMode: item.value })}
                      style={{ padding: wp("4%"), borderRadius: 12, borderWidth: 1, borderColor: active ? C.primary : C.border, backgroundColor: active ? C.primarySurface : C.surface }}
                    >
                      <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(13), color: active ? C.primary : C.textPrimary }}>{item.label}</Text>
                      <Text style={{ fontFamily: F.body, fontSize: RFValue(11), color: C.textSecondary, marginTop: 2 }}>{item.desc}</Text>

                      {active && item.value === "regular" && (
                        <View style={{ marginTop: 10 }}>
                          {label("Price per session")}
                          <TextInput
                            placeholder="Rp 0" placeholderTextColor={C.placeholder} keyboardType="numeric"
                            value={cfg.regularPrice} onChangeText={(t) => updateConfig(editingCategoryId, { regularPrice: t })}
                            style={inputStyle()}
                          />
                        </View>
                      )}

                      {active && item.value === "package" && (
                        <View style={{ marginTop: 10, gap: 8 }}>
                          {cfg.packages.map((pkg, idx) => (
                            <View key={idx}>
                              {label(`${pkg.sessions} Session`)}
                              <TextInput
                                placeholder="Rp 0" placeholderTextColor={C.placeholder} keyboardType="numeric"
                                value={pkg.price}
                                onChangeText={(t) => {
                                  const next = cfg.packages.map((p, i) => (i === idx ? { ...p, price: t } : p));
                                  updateConfig(editingCategoryId, { packages: next });
                                }}
                                style={inputStyle()}
                              />
                            </View>
                          ))}
                          <View style={{ flexDirection: "row", gap: 8 }}>
                            {[10, 15].map((n) => (
                              <TouchableOpacity
                                key={n}
                                onPress={() => {
                                  if (cfg.packages.some((p) => p.sessions === n)) return;
                                  updateConfig(editingCategoryId, { packages: [...cfg.packages, { sessions: n, price: "" }] });
                                }}
                                style={{ paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: C.primary }}
                              >
                                <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(11), color: C.primary }}>+ {n} Session</Text>
                              </TouchableOpacity>
                            ))}
                          </View>
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <View style={{ flexDirection: "row", gap: 10 }}>
              <TouchableOpacity onPress={closeOverlay} style={{ flex: 1, borderWidth: 1, borderColor: C.primary, borderRadius: 12, paddingVertical: hp("1.8%"), alignItems: "center" }}>
                <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(14), color: C.primary }}>Previous</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={closeOverlay} style={{ flex: 1, backgroundColor: C.primary, borderRadius: 12, paddingVertical: hp("1.8%"), alignItems: "center" }}>
                <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(14), color: "#1C1C1C" }}>Next</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />
      <SafeAreaView style={{ flex: 1 }}>
        <AuthStepShell
          segments={5}
          activeIndex={step}
          onBack={() => (step === 1 ? safeBack("/signup/role") : setStep((s) => (s - 1) as any))}
          onSkip={step === 3 ? () => setStep(4) : undefined}
        />

        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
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
                  {([{ label: "Male", glyph: "♂", value: "male" as GenderValue }, { label: "Female", glyph: "♀", value: "female" as GenderValue }]).map((item) => {
                    const active = gender === item.value;
                    return (
                      <TouchableOpacity
                        key={item.value} onPress={() => setGender(item.value)}
                        style={{ flex: 1, flexDirection: "row", paddingVertical: 12, borderRadius: 12, borderWidth: 1, borderColor: active ? C.primary : C.border, backgroundColor: active ? C.primarySurface : C.surface, alignItems: "center", justifyContent: "center", gap: 6 }}
                      >
                        <Text style={{ fontSize: RFValue(14), color: active ? C.primary : C.textSecondary }}>{item.glyph}</Text>
                        <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(13), color: active ? C.primary : C.textSecondary }}>{item.label}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
              <View>
                {label("Where are you based?")}
                <LocationHierarchyPicker value={address} onChange={setAddress} />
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
            <View style={{ gap: hp("2%") }}>
              <View style={{ alignItems: "center" }}>
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={pickAvatar}
                  style={{
                    width: wp("38%"), height: wp("38%"), borderRadius: wp("19%"),
                    backgroundColor: C.surface, borderWidth: 1, borderColor: C.border,
                    alignItems: "center", justifyContent: "center", overflow: "hidden",
                  }}
                >
                  {avatarUri ? (
                    <Image source={{ uri: avatarUri }} style={{ width: "100%", height: "100%" }} contentFit="cover" />
                  ) : (
                    <CameraFillIcon size={36} color={C.textSecondary} />
                  )}
                </TouchableOpacity>
              </View>

              <Text style={{ fontFamily: F.body, fontSize: RFValue(12), color: C.textSecondary, textAlign: "center" }}>
                Use a clear, high-quality photo with your face visible.
              </Text>

              <View style={{ flexDirection: "row", justifyContent: "space-around", marginTop: hp("1%") }}>
                {["No Glasses", "No Mask", "No Face Mask"].map((hint) => (
                  <View key={hint} style={{ alignItems: "center", gap: 6 }}>
                    <NoSignIcon size={20} color={C.textSecondary} />
                    <Text style={{ fontFamily: F.body, fontSize: RFValue(10), color: C.textSecondary }}>{hint}</Text>
                  </View>
                ))}
              </View>

              <View style={{ flexDirection: "row", gap: 10, marginTop: hp("2%") }}>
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
                    <View key={`${d.uri}-${i}`} style={{ backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 12, padding: 10, gap: 8 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                        <View style={{ width: 28, height: 28, borderRadius: 8, backgroundColor: C.primarySurface, alignItems: "center", justifyContent: "center" }}>
                          <Text style={{ fontSize: RFValue(12) }}>🎓</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontFamily: F.bodyMedium, fontSize: RFValue(12), color: C.textPrimary }} numberOfLines={1}>{d.name}</Text>
                          {!!d.size && <Text style={{ fontFamily: F.body, fontSize: RFValue(10), color: C.textMuted }}>{formatBytes(d.size)}</Text>}
                        </View>
                        <TouchableOpacity onPress={() => removeCertDraft(i)}>
                          <Text style={{ color: C.error, fontFamily: F.bodySemiBold, fontSize: RFValue(16) }}>×</Text>
                        </TouchableOpacity>
                      </View>
                      <TextInput
                        value={d.title}
                        onChangeText={(t) => setCertDrafts((prev) => prev.map((it, idx) => (idx === i ? { ...it, title: t } : it)))}
                        placeholder="Certification Name"
                        placeholderTextColor={C.placeholder}
                        style={{ fontFamily: F.body, fontSize: RFValue(13), color: C.textPrimary }}
                      />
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
                <TouchableOpacity onPress={() => setStep(2)} style={{ flex: 1, borderWidth: 1, borderColor: C.border, borderRadius: 12, paddingVertical: hp("1.8%"), alignItems: "center" }}>
                  <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(14), color: C.textSecondary }}>Previous</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setStep(4)} style={{ flex: 1, backgroundColor: C.primary, borderRadius: 12, paddingVertical: hp("1.8%"), alignItems: "center" }}>
                  <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(14), color: "#1C1C1C" }}>Next</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {step === 4 && (
            <View style={{ gap: hp("2%") }}>
              <Text style={{ fontFamily: F.body, fontSize: RFValue(11), color: C.textMuted }}>Multiple selections allowed</Text>
              {categoryGroups.length === 0 ? (
                <ActivityIndicator color={C.primary} />
              ) : (
                categoryGroups.map((group: CategoryGroup) => {
                  const collapsed = !!collapsedGroups[group.id];
                  return (
                    <View key={group.id} style={{ gap: 8 }}>
                      <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={() => toggleGroupCollapse(group.id)}
                        style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}
                      >
                        <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(13), color: C.textPrimary }}>{group.name}</Text>
                        {collapsed ? <ChevronDownIcon size={16} color={C.textSecondary} /> : <ChevronUpIcon size={16} color={C.textSecondary} />}
                      </TouchableOpacity>
                      {!collapsed && group.categories.map((cat) => {
                        const active = selectedCategoryIds.includes(cat.id);
                        const { Icon, fg, bg } = getGroupStyle(group.name);
                        return (
                          <View
                            key={cat.id}
                            style={{
                              flexDirection: "row", alignItems: "center", gap: wp("3%"),
                              paddingVertical: hp("1.2%"), paddingHorizontal: wp("4%"), borderRadius: 12,
                              borderWidth: 1, borderColor: active ? C.primary : C.border,
                              backgroundColor: active ? C.primarySurface : C.surface,
                            }}
                          >
                            <View style={{ width: wp("9%"), height: wp("9%"), borderRadius: wp("4.5%"), backgroundColor: bg, alignItems: "center", justifyContent: "center" }}>
                              <Icon size={RFValue(16)} color={fg} />
                            </View>
                            <Text style={{ flex: 1, fontFamily: F.body, fontSize: RFValue(13), color: active ? C.primary : C.textPrimary }}>{cat.name}</Text>
                            {active && (
                              <TouchableOpacity
                                onPress={() => setEditingCategoryId(cat.id)}
                                style={{ borderWidth: 1, borderColor: C.primary, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 }}
                              >
                                <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(10), color: C.primary }}>Edit</Text>
                              </TouchableOpacity>
                            )}
                            <Switch
                              value={active}
                              onValueChange={() => toggleCategory(cat.id)}
                              trackColor={{ false: C.border, true: C.success }}
                              thumbColor="#FFFFFF"
                            />
                          </View>
                        );
                      })}
                    </View>
                  );
                })
              )}

              <View style={{ flexDirection: "row", gap: 10, marginTop: hp("1%") }}>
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
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}
