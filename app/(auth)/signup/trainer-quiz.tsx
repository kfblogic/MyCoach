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
  Alert,
  KeyboardAvoidingView,
  Modal,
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
import { ChevronDownIcon, XMarkIcon, PencilSquareIcon, TrashIcon, LockClosedIcon } from "react-native-heroicons/outline";
import { EyeglassIcon, MaskIcon, SurgeryMaskIcon, LightingIcon, CertificationIcon } from "@lib/icons";
import { Ionicons } from "@expo/vector-icons";

import { supabase } from "@lib/supabase";
import { validateFaceCapture } from "@lib/verify/faceScanValidation";
import { parseSupabaseAuthUrl } from "@lib/auth/parseSupabaseAuthUrl";
import { logErrorToServer } from "@lib/errorLogger";
import { keepOnlyActiveUserSlice } from "@lib/verify/verify-slice";
import { ensureRoleRecord, uploadAvatar } from "@lib/profile";
import { saveSignupDraft, loadSignupDraft, clearSignupDraft, TRAINER_SIGNUP_DRAFT_KEY } from "@lib/auth/signupDraft";
import { toLocalDateString } from "@lib/toLocalDateString";
import { useCategoriesRealtime } from "@hooks/useCategoriesRealtime";
import { uploadLocalToBucket, saveCertificates, guessMime, type CertItem } from "@lib/trainer/certificateActions";
import { C, F } from "@components/auth/AuthTokens";
import { GoogleIcon, CameraFillIcon, BackIcon } from "@components/auth/icons";
import { getGroupStyle } from "@components/auth/categoryGroupStyle";
import { safeBack } from "@lib/auth/safeBack";
import AuthStepShell from "@components/auth/AuthStepShell";
import DateField from "@components/auth/DateField";
import LocationHierarchyPicker, { AddressParts, DEFAULT_ADDRESS_PARTS } from "@components/auth/LocationHierarchyPicker";
import PinBoxInput from "@ui/PinBoxInput";

const formatBytes = (bytes?: number) => {
  if (!bytes) return "";
  const mb = bytes / (1024 * 1024);
  return mb >= 0.1 ? `${mb.toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
};

type GenderValue = "male" | "female";
type DraftCertFile = { uri: string; name: string; mime: string; title: string; size?: number; categoryName: string };
type Phase = "checking" | "gate" | "form" | "pin-new" | "pin-confirm";

type TrainerDraft = {
  step: 1 | 2 | 3 | 4;
  fullName: string;
  birthDateISO: string | null;
  gender: GenderValue | "";
  address: AddressParts;
  avatarUri: string | null;
  bio: string;
  experience: string;
  hasCertifications: boolean | null;
  certDrafts: DraftCertFile[];
};

const EXPERIENCE_OPTIONS = ["<1 year", "1-3 years", "4-7 years", "8+ years"];

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export default function TrainerQuiz() {
  const { provider } = useLocalSearchParams<{ from?: string; provider?: string }>();

  const emailRedirectTo = useMemo(() => {
    if (Platform.OS === "web") {
      return (typeof window !== "undefined" ? window.location.origin : "") + "/callback";
    }
    return "my-coach://callback";
  }, []);

  const { groups: categoryGroups } = useCategoriesRealtime();

  const [phase, setPhase] = useState<Phase>("checking");
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [loading, setLoading] = useState(false);
  const [loadingOAuth, setLoadingOAuth] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  // Step 1 — Let's Get To Know You
  const [fullName, setFullName] = useState("");
  const [birthDate, setBirthDate] = useState<Date | null>(null);
  const [gender, setGender] = useState<GenderValue | "">("");
  const [address, setAddress] = useState<AddressParts>(DEFAULT_ADDRESS_PARTS);

  // Step 2 — Add Your Profile Photo
  const [avatarUri, setAvatarUri] = useState<string | null>(null);

  // Step 3 — Build Your Coaching Profile
  const [bio, setBio] = useState("");
  const [experience, setExperience] = useState("");

  // Step 4 — Showcase Your Certifications
  const [hasCertifications, setHasCertifications] = useState<boolean | null>(null);
  const [certDrafts, setCertDrafts] = useState<DraftCertFile[]>([]);
  const [certModalVisible, setCertModalVisible] = useState(false);
  const [certModalIndex, setCertModalIndex] = useState<number | null>(null);
  const [certModalName, setCertModalName] = useState("");
  const [certModalCategory, setCertModalCategory] = useState("");
  const [certModalCategoryOpen, setCertModalCategoryOpen] = useState(false);
  const [certModalFile, setCertModalFile] = useState<{ uri: string; name: string; mime: string; size?: number } | null>(null);

  // PIN
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");

  const clearError = () => setErrorText(null);

  const sendSuccessNotification = async (title: string, body: string) => {
    try {
      const { status } = await Notifications.getPermissionsAsync();
      if (status !== "granted") return;
      await Notifications.scheduleNotificationAsync({ content: { title, body }, trigger: null });
    } catch (e) { /* ignore */ }
  };

  const hydrateFromUser = async (user: any) => {
    const meta: any = user?.user_metadata || {};
    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name, gender, birth_date, bio, avatar_url")
      .eq("id", user.id)
      .maybeSingle();

    setFullName(profile?.full_name ?? meta.full_name ?? meta.name ?? "");
    setGender((profile?.gender ?? meta.gender ?? "") as GenderValue | "");
    setBio(profile?.bio ?? "");
    setAvatarUri(profile?.avatar_url ?? meta.avatar_url ?? meta.picture ?? null);
    if (profile?.birth_date) setBirthDate(new Date(profile.birth_date));
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase.auth.getUser();
      if (cancelled) return;
      if (error || !data.user) {
        setPhase("gate");
        return;
      }
      const draft = await loadSignupDraft<TrainerDraft>(TRAINER_SIGNUP_DRAFT_KEY);
      if (draft) {
        setStep(draft.step);
        setFullName(draft.fullName);
        setBirthDate(draft.birthDateISO ? new Date(draft.birthDateISO) : null);
        setGender(draft.gender);
        setAddress(draft.address);
        setAvatarUri(draft.avatarUri);
        setBio(draft.bio);
        setExperience(draft.experience);
        setHasCertifications(draft.hasCertifications);
        setCertDrafts(draft.certDrafts);
      } else {
        try { await hydrateFromUser(data.user); } catch (e) { /* ignore */ }
      }
      if (!cancelled) setPhase("form");
    })();
    return () => { cancelled = true; };
  }, []);

  // Simpan draft tiap field berubah supaya isian tidak hilang kalau app
  // ditutup/di-kill di tengah wizard. Hanya field profil, tidak termasuk PIN.
  useEffect(() => {
    if (phase !== "form") return;
    const t = setTimeout(() => {
      void saveSignupDraft<TrainerDraft>(TRAINER_SIGNUP_DRAFT_KEY, {
        step, fullName, birthDateISO: birthDate ? birthDate.toISOString() : null,
        gender, address, avatarUri, bio, experience, hasCertifications, certDrafts,
      });
    }, 400);
    return () => clearTimeout(t);
  }, [phase, step, fullName, birthDate, gender, address, avatarUri, bio, experience, hasCertifications, certDrafts]);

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

  // ---- OAuth gate (Sign Up = same OAuth buttons as Sign In) ----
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
      const { data: userData } = await supabase.auth.getUser();
      if (userData.user) { await hydrateFromUser(userData.user); setPhase("form"); }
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
        const { data: userData } = await supabase.auth.getUser();
        if (userData.user) { await hydrateFromUser(userData.user); setPhase("form"); }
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
      const { data: userData } = await supabase.auth.getUser();
      if (userData.user) { await hydrateFromUser(userData.user); setPhase("form"); }
    } catch (e: any) {
      setErrorText(e?.message ?? "Terjadi kesalahan saat sign up dengan Apple.");
    } finally { setLoadingOAuth(false); }
  };

  // ---- Certification modal ----
  const openCertModal = (idx: number | null) => {
    if (idx === null) {
      setCertModalName("");
      setCertModalCategory(categoryGroups[0]?.name ?? "");
      setCertModalFile(null);
    } else {
      const d = certDrafts[idx];
      setCertModalName(d.title);
      setCertModalCategory(d.categoryName);
      setCertModalFile({ uri: d.uri, name: d.name, mime: d.mime, size: d.size });
    }
    setCertModalIndex(idx);
    setCertModalCategoryOpen(false);
    setCertModalVisible(true);
  };

  const pickCertFile = async () => {
    try {
      const pick = await DocumentPicker.getDocumentAsync({ type: ["application/pdf", "image/*"] });
      if (!pick.assets || pick.assets.length === 0) return;
      const a = pick.assets[0];
      const name = a.name ?? a.uri.split("/").pop() ?? "file";
      setCertModalFile({ uri: a.uri, name, mime: a.mimeType ?? guessMime(name), size: a.size });
    } catch (e: any) {
      setErrorText(e?.message ?? "Tidak bisa memilih file.");
    }
  };

  const saveCertModal = () => {
    if (!certModalName.trim() || !certModalFile) {
      Alert.alert("Lengkapi Data", "Nama sertifikasi dan file wajib diisi.");
      return;
    }
    const draft: DraftCertFile = {
      uri: certModalFile.uri,
      name: certModalFile.name,
      mime: certModalFile.mime,
      size: certModalFile.size,
      title: certModalName.trim(),
      categoryName: certModalCategory || categoryGroups[0]?.name || "Fitness",
    };
    setCertDrafts((prev) => {
      if (certModalIndex !== null) return prev.map((d, i) => (i === certModalIndex ? draft : d));
      return [...prev, draft];
    });
    setCertModalVisible(false);
  };

  const removeCertDraft = (idx: number) => setCertDrafts((prev) => prev.filter((_, i) => i !== idx));

  // ---- Finalize: tulis profil ke DB (kategori/layanan diatur belakangan lewat Profile > Service Setting) ----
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
      email: user.email ?? meta.email ?? null,
      full_name: fullName.trim(),
      gender: gender || null,
      birth_date: birthDate ? toLocalDateString(birthDate) : null,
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

    if (hasCertifications && certDrafts.length > 0) {
      try {
        const uploaded: CertItem[] = [];
        for (const d of certDrafts) {
          const item = await uploadLocalToBucket(user.id, d.uri, d.name, d.mime, d.title);
          uploaded.push({ ...item, category: d.categoryName });
        }
        await saveCertificates(user.id, uploaded);
      } catch (e) {
        await logErrorToServer({ error: e, tag: "trainer-quiz:uploadCertificates" });
      }
    }
  };

  // Semua field di step 1-3 wajib diisi — hanya sertifikasi (step 4) yang opsional.
  const goNextFrom1 = () => {
    clearError();
    if (!fullName.trim()) { setErrorText("Nama lengkap wajib diisi."); return; }
    if (!birthDate) { setErrorText("Tanggal lahir wajib diisi."); return; }
    if (!gender) { setErrorText("Jenis kelamin wajib dipilih."); return; }
    if (!address.provinceId) { setErrorText("Lokasi wajib dipilih."); return; }
    setStep(2);
  };

  const goNextFrom2 = () => {
    clearError();
    if (!avatarUri) { setErrorText("Foto profil wajib diisi."); return; }
    setStep(3);
  };

  const goNextFrom3 = () => {
    clearError();
    if (!bio.trim()) { setErrorText("Bio wajib diisi."); return; }
    if (!experience) { setErrorText("Pengalaman coaching wajib dipilih."); return; }
    setStep(4);
  };

  const goFinishForm = () => {
    clearError();
    Alert.alert(
      "Selesaikan Pendaftaran?",
      "Profil coach kamu akan disimpan.",
      [
        { text: "Batal", style: "cancel" },
        {
          text: "Selesaikan", onPress: async () => {
            clearError();
            try {
              setLoading(true);
              const { data: userData, error: userErr } = await supabase.auth.getUser();
              if (userErr || !userData.user) { setErrorText("Sesi login tidak ditemukan. Silakan login ulang."); return; }
              await finalizeTrainerProfile(userData.user);
              await clearSignupDraft(TRAINER_SIGNUP_DRAFT_KEY);
              setPhase("pin-new");
            } catch (e: any) {
              setErrorText(e?.message ?? "Terjadi kesalahan saat menyimpan profil.");
            } finally { setLoading(false); }
          },
        },
      ]
    );
  };

  const submitNewPin = () => {
    if (newPin.length !== 6) {
      Alert.alert("PIN Tidak Valid", "PIN harus 6 digit.");
      return;
    }
    setPhase("pin-confirm");
  };

  const submitConfirmPin = async () => {
    if (confirmPin !== newPin) {
      Alert.alert("Tidak Cocok", "Konfirmasi PIN tidak sama dengan PIN baru.");
      setConfirmPin("");
      return;
    }
    try {
      setLoading(true);
      const { data, error } = await supabase.rpc("trainer_set_pin", { p_old_pin: null, p_new_pin: newPin });
      if (error || !data) {
        logErrorToServer({ error, tag: "trainer-quiz:trainer_set_pin" });
        Alert.alert("Error", "Gagal menyimpan PIN.");
        return;
      }
      await sendSuccessNotification("Pendaftaran Berhasil!", "Selamat datang di MyCoach. Akun kamu sudah aktif.");
      router.replace("/trainer-ready");
    } finally {
      setLoading(false);
    }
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
    4: { h: "SHOWCASE YOUR CERTIFICATIONS", sub: "Upload your coaching certifications to build credibility and help members trust your expertise." },
  };

  // ================== PHASE: checking ==================
  if (phase === "checking") {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, alignItems: "center", justifyContent: "center" }}>
        <StatusBar barStyle="light-content" backgroundColor={C.bg} />
        <ActivityIndicator color={C.primary} size="large" />
      </View>
    );
  }

  // ================== PHASE: gate (OAuth) ==================
  if (phase === "gate") {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <StatusBar barStyle="light-content" backgroundColor={C.bg} />
        <SafeAreaView style={{ flex: 1 }}>
          <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: wp("5%"), paddingTop: hp("1%"), paddingBottom: hp("1.5%") }}>
            <TouchableOpacity activeOpacity={0.7} onPress={() => safeBack("/signup/role")} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <BackIcon size={20} color={C.textPrimary} />
            </TouchableOpacity>
          </View>

          <View style={{ flex: 1, paddingHorizontal: wp("7%"), justifyContent: "center" }}>
            <Text style={{ fontFamily: F.heading, fontSize: RFValue(24), color: C.textPrimary, letterSpacing: 0.5, marginBottom: 8 }}>
              SIGN UP AS COACH
            </Text>
            <Text style={{ fontFamily: F.body, fontSize: RFValue(13), color: C.textSecondary, lineHeight: RFValue(13) * 1.5, marginBottom: hp("3%") }}>
              Create your coach account to start offering your services on MyCoach.
            </Text>

            {errorText && (
              <View style={{ backgroundColor: C.errorSurface, borderRadius: 10, padding: 12, marginBottom: 14, borderLeftWidth: 3, borderLeftColor: C.error }}>
                <Text style={{ fontFamily: F.body, fontSize: RFValue(12), color: C.error }}>{errorText}</Text>
              </View>
            )}

            <TouchableOpacity
              activeOpacity={0.85} onPress={handleGoogleSignUp} disabled={loadingOAuth}
              style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", paddingVertical: hp("1.6%"), borderRadius: 14, borderWidth: 1, borderColor: C.border, backgroundColor: C.surface, marginBottom: hp("1.2%"), opacity: loadingOAuth ? 0.7 : 1 }}
            >
              <GoogleIcon size={18} />
              <Text style={{ fontFamily: F.body, fontSize: RFValue(13), color: C.textPrimary, marginLeft: 10, fontWeight: "600" }}>Sign Up with Google</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85} onPress={handleAppleSignUp} disabled={loadingOAuth}
              style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", paddingVertical: hp("1.6%"), borderRadius: 14, borderWidth: 1, borderColor: C.border, backgroundColor: "#000", opacity: loadingOAuth ? 0.7 : 1 }}
            >
              <Ionicons name="logo-apple" size={18} color="#FFF" style={{ marginRight: 8 }} />
              <Text style={{ fontFamily: F.body, fontSize: RFValue(13), color: "#FFFFFF", fontWeight: "600" }}>Sign Up with Apple</Text>
            </TouchableOpacity>

            {loadingOAuth && <ActivityIndicator color={C.primary} style={{ marginTop: 16 }} />}
          </View>
        </SafeAreaView>
      </View>
    );
  }

  // ================== PHASE: pin-new / pin-confirm ==================
  if (phase === "pin-new" || phase === "pin-confirm") {
    const value = phase === "pin-new" ? newPin : confirmPin;
    const setValue = phase === "pin-new" ? setNewPin : setConfirmPin;
    return (
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <StatusBar barStyle="light-content" backgroundColor={C.bg} />
        <SafeAreaView style={{ flex: 1 }}>
          <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
            <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: wp("5%"), paddingTop: hp("1%"), paddingBottom: hp("1.5%") }}>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => (phase === "pin-confirm" ? setPhase("pin-new") : setPhase("form"))}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <BackIcon size={20} color={C.textPrimary} />
              </TouchableOpacity>
              <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(15), color: C.textPrimary, marginLeft: wp("3%") }}>Create PIN</Text>
            </View>

            <View style={{ alignItems: "center", marginTop: hp("4%") }}>
              <LockClosedIcon size={56} color={C.primary} />
              <Text style={{ fontFamily: F.heading, fontSize: RFValue(24), color: C.textPrimary, letterSpacing: 0.5, marginTop: hp("2%"), textAlign: "center" }}>
                {phase === "pin-new" ? "CREATE YOUR NEW PIN" : "CONFIRM YOUR PIN"}
              </Text>
            </View>

            <View style={{ marginTop: hp("4%"), paddingHorizontal: wp("7%") }}>
              <PinBoxInput key={phase} value={value} onChangeText={setValue} length={6} />
            </View>

            <View style={{ paddingHorizontal: wp("7%"), marginTop: hp("5%") }}>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={phase === "pin-new" ? submitNewPin : submitConfirmPin}
                disabled={loading}
                style={{ backgroundColor: C.primary, borderRadius: 12, paddingVertical: hp("1.8%"), alignItems: "center", opacity: loading ? 0.7 : 1 }}
              >
                {loading ? <ActivityIndicator color="#1C1C1C" /> : (
                  <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(14), color: "#1C1C1C" }}>Continue</Text>
                )}
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </View>
    );
  }

  // ================== PHASE: form (4-step wizard) ==================
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />
      <SafeAreaView style={{ flex: 1 }}>
        <AuthStepShell
          segments={4}
          activeIndex={step}
          title="Complete Registration"
          onBack={() => (step === 1 ? safeBack("/signup/role") : setStep((s) => (s - 1) as any))}
          onSkip={step === 4 ? goFinishForm : undefined}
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

              <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-around", rowGap: hp("1.5%"), marginTop: hp("1%") }}>
                {[
                  { label: "No Glasses", Icon: EyeglassIcon },
                  { label: "No Mask", Icon: MaskIcon },
                  { label: "No Face Mask", Icon: SurgeryMaskIcon },
                  { label: "Good Lighting", Icon: LightingIcon },
                ].map((hint) => (
                  <View key={hint.label} style={{ alignItems: "center", gap: 6, width: "45%" }}>
                    <hint.Icon size={20} color={C.textSecondary} />
                    <Text style={{ fontFamily: F.body, fontSize: RFValue(10), color: C.textSecondary }}>{hint.label}</Text>
                  </View>
                ))}
              </View>

              <View style={{ flexDirection: "row", gap: 10, marginTop: hp("2%") }}>
                <TouchableOpacity onPress={() => setStep(1)} style={{ flex: 1, borderWidth: 1, borderColor: C.border, borderRadius: 12, paddingVertical: hp("1.8%"), alignItems: "center" }}>
                  <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(14), color: C.textSecondary }}>Previous</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={goNextFrom2} style={{ flex: 1, backgroundColor: C.primary, borderRadius: 12, paddingVertical: hp("1.8%"), alignItems: "center" }}>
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
                  placeholder="Short bio"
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

              <View style={{ flexDirection: "row", gap: 10, marginTop: hp("1%") }}>
                <TouchableOpacity onPress={() => setStep(2)} style={{ flex: 1, borderWidth: 1, borderColor: C.border, borderRadius: 12, paddingVertical: hp("1.8%"), alignItems: "center" }}>
                  <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(14), color: C.textSecondary }}>Previous</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={goNextFrom3} style={{ flex: 1, backgroundColor: C.primary, borderRadius: 12, paddingVertical: hp("1.8%"), alignItems: "center" }}>
                  <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(14), color: "#1C1C1C" }}>Next</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {step === 4 && (
            <View style={{ gap: hp("1.5%") }}>
              <View>
                {label("Do you have any certifications?")}
                <View style={{ flexDirection: "row", gap: 10 }}>
                  {[{ label: "Yes", value: true }, { label: "No", value: false }].map((item) => {
                    const active = hasCertifications === item.value;
                    return (
                      <TouchableOpacity
                        key={item.label}
                        onPress={() => {
                          setHasCertifications(item.value);
                          if (!item.value) setCertDrafts([]);
                        }}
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
                  {certDrafts.map((d, i) => {
                    const style = getGroupStyle(d.categoryName);
                    return (
                      <View key={`${d.uri}-${i}`} style={{ backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 12, padding: 12, gap: 8 }}>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                          <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, backgroundColor: style.bg, flexDirection: "row", alignItems: "center", gap: 4 }}>
                            <style.Icon size={12} color={style.fg} />
                            <Text style={{ fontFamily: F.bodyMedium, fontSize: RFValue(9), color: style.fg }}>{d.categoryName}</Text>
                          </View>
                        </View>
                        <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(13), color: C.textPrimary }}>{d.title}</Text>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                          <View style={{ width: 28, height: 28, borderRadius: 8, backgroundColor: C.primarySurface, alignItems: "center", justifyContent: "center" }}>
                            <CertificationIcon size={16} color={C.primary} />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontFamily: F.bodyMedium, fontSize: RFValue(12), color: C.textPrimary }} numberOfLines={1}>{d.name}</Text>
                            {!!d.size && <Text style={{ fontFamily: F.body, fontSize: RFValue(10), color: C.textMuted }}>{formatBytes(d.size)}</Text>}
                          </View>
                          <TouchableOpacity onPress={() => openCertModal(i)} style={{ padding: 4 }}>
                            <PencilSquareIcon size={18} color={C.textSecondary} />
                          </TouchableOpacity>
                          <TouchableOpacity onPress={() => removeCertDraft(i)} style={{ padding: 4 }}>
                            <TrashIcon size={18} color={C.error} />
                          </TouchableOpacity>
                        </View>
                      </View>
                    );
                  })}
                  <TouchableOpacity
                    onPress={() => openCertModal(null)}
                    style={{ borderWidth: 0, backgroundColor: C.primary, borderRadius: 12, paddingVertical: hp("1.4%"), alignItems: "center" }}
                  >
                    <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(12), color: "#1C1C1C" }}>+ Add Certifications</Text>
                  </TouchableOpacity>
                </View>
              )}

              <View style={{ flexDirection: "row", gap: 10, marginTop: hp("1%") }}>
                <TouchableOpacity onPress={() => setStep(3)} style={{ flex: 1, borderWidth: 1, borderColor: C.border, borderRadius: 12, paddingVertical: hp("1.8%"), alignItems: "center" }}>
                  <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(14), color: C.textSecondary }}>Previous</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={goFinishForm} disabled={loading} style={{ flex: 1, backgroundColor: C.primary, borderRadius: 12, paddingVertical: hp("1.8%"), alignItems: "center", opacity: loading ? 0.7 : 1 }}>
                  {loading ? <ActivityIndicator color="#1C1C1C" /> : (
                    <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(14), color: "#1C1C1C" }}>Next</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          )}
        </ScrollView>
        </KeyboardAvoidingView>

        {/* Add Certifications modal */}
        <Modal visible={certModalVisible} transparent animationType="slide" onRequestClose={() => setCertModalVisible(false)}>
          <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
          <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" }}>
            <View style={{ backgroundColor: C.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: wp("6%"), maxHeight: "85%" }}>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: hp("2%") }}>
                <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(16), color: C.textPrimary }}>Add Certifications</Text>
                <TouchableOpacity onPress={() => setCertModalVisible(false)}>
                  <XMarkIcon size={22} color={C.textSecondary} />
                </TouchableOpacity>
              </View>

              <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                {label("Certification Name")}
                <TextInput
                  placeholder="e.g. NASM Certified Personal Trainer"
                  placeholderTextColor={C.placeholder}
                  value={certModalName}
                  onChangeText={setCertModalName}
                  style={[inputStyle(), { marginBottom: hp("2%") }]}
                />

                {label("Certification Category")}
                <TouchableOpacity
                  onPress={() => setCertModalCategoryOpen((v) => !v)}
                  style={[inputStyle(), { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: certModalCategoryOpen ? 6 : hp("2%") }]}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    {!!certModalCategory && (() => {
                      const s = getGroupStyle(certModalCategory);
                      return <s.Icon size={16} color={s.fg} />;
                    })()}
                    <Text style={{ fontFamily: F.body, fontSize: RFValue(13), color: C.textPrimary }}>{certModalCategory || "Pilih kategori"}</Text>
                  </View>
                  <ChevronDownIcon size={16} color={C.textSecondary} />
                </TouchableOpacity>
                {certModalCategoryOpen && (
                  <View style={{ borderWidth: 1, borderColor: C.border, borderRadius: 12, marginBottom: hp("2%"), overflow: "hidden" }}>
                    {categoryGroups.map((g) => (
                      <TouchableOpacity
                        key={g.id}
                        onPress={() => { setCertModalCategory(g.name); setCertModalCategoryOpen(false); }}
                        style={{ paddingVertical: 12, paddingHorizontal: 14, borderBottomWidth: 1, borderBottomColor: C.border }}
                      >
                        <Text style={{ fontFamily: F.body, fontSize: RFValue(13), color: C.textPrimary }}>{g.name}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}

                <View style={{ backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 12, padding: 12, marginBottom: hp("2.5%") }}>
                  {certModalFile ? (
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                      <View style={{ width: 32, height: 32, borderRadius: 8, backgroundColor: C.primarySurface, alignItems: "center", justifyContent: "center" }}>
                        <CertificationIcon size={18} color={C.primary} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontFamily: F.bodyMedium, fontSize: RFValue(12), color: C.textPrimary }} numberOfLines={1}>{certModalFile.name}</Text>
                        {!!certModalFile.size && <Text style={{ fontFamily: F.body, fontSize: RFValue(10), color: C.textMuted }}>{formatBytes(certModalFile.size)}</Text>}
                      </View>
                      <TouchableOpacity onPress={pickCertFile} style={{ borderWidth: 1, borderColor: C.primary, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 }}>
                        <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(11), color: C.primary }}>Change File</Text>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <TouchableOpacity onPress={pickCertFile} style={{ alignItems: "center", paddingVertical: 8 }}>
                      <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(12), color: C.primary }}>+ Upload File</Text>
                    </TouchableOpacity>
                  )}
                </View>

                <TouchableOpacity
                  onPress={saveCertModal}
                  style={{ backgroundColor: C.primary, borderRadius: 12, paddingVertical: hp("1.8%"), alignItems: "center", marginBottom: hp("2%") }}
                >
                  <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(14), color: "#1C1C1C" }}>Save</Text>
                </TouchableOpacity>
              </ScrollView>
            </View>
          </View>
          </KeyboardAvoidingView>
        </Modal>
      </SafeAreaView>
    </View>
  );
}
