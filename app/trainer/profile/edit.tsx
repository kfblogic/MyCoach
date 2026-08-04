// app/trainer/profile/edit.tsx
import React, { useEffect, useMemo, useState, useCallback, useRef } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Pressable,
  Image,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  RefreshControl,
  Modal,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { PhotoIcon } from "react-native-heroicons/solid";
import { EditIcon, InstagramIcon, TiktokIcon, YoutubeIcon, TrashIconFigma as TrashIcon, UploadIcon, NotesIcon } from "@lib/icons";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import * as DocumentPicker from "expo-document-picker";
import * as WebBrowser from "expo-web-browser";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import { cw } from "@lib/responsive";
import HeaderActions, { useHeaderContentTop } from "@components/ui/BackChatHeader";
import { useProfile } from "@hooks/useProfile";
import { updateProfile } from "@lib/profile";
import { setCachedProfile } from "@lib/profile-cache";
import { supabase } from "@lib/supabase";
import {
  loadTrainerPhotos,
  uploadTrainerPhoto,
  deleteTrainerPhoto,
  getPhotoPublicUrl,
  type TrainerPhoto,
} from "@lib/trainer/photoActions";
import { useSpecializationsRealtime } from "@hooks/useSpecializationsRealtime";
import { useCategoriesRealtime } from "@hooks/useCategoriesRealtime";
import { validateFaceCapture } from "@lib/verify/faceScanValidation";
import { showAppAlert } from "@components/ui/AppAlert";
import { C, F } from "@components/auth/AuthTokens";
import { getGroupStyle } from "@components/auth/categoryGroupStyle";
import { getSignedUrl } from "@lib/getBucketUrl";
import {
  loadTrainerCertificates,
  saveCertificates,
  uploadLocalToBucket,
  guessMime,
  fallbackTitle,
  CERT_BUCKET,
  type CertItem,
} from "@lib/trainer/certificateActions";

const DEFAULT_AVATAR = "https://i.pravatar.cc/300?img=15";

type TabKey = "general" | "id" | "coaching" | "certification" | "social";

const TABS: { key: TabKey; label: string }[] = [
  { key: "general", label: "General" },
  { key: "id", label: "Profile ID" },
  { key: "coaching", label: "Coaching" },
  { key: "certification", label: "Certification" },
  { key: "social", label: "Social Media" },
];

type VerificationView = {
  full_name?: string | null;
  nik?: string | null;
  gender?: string | null;
  place_of_birth?: string | null;
  birth_date?: string | null;
  address?: string | null;
  rt?: string | null;
  rw?: string | null;
  village?: string | null;
  city?: string | null;
  province?: string | null;
  postal_code?: string | null;
};

// Figma "Profile Setting": baris flat label/value + pencil di kanan (BUKAN kotak
// input bordered) — tap pencil membuka EditFieldModal (bottom-sheet 1 field + Cancel/Save).
const DisplayFieldRow = ({
  label,
  value,
  onEdit,
}: {
  label: string;
  value?: string | null;
  onEdit?: () => void;
}) => (
  <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", marginBottom: hp(2.4) }}>
    <View style={{ flex: 1, paddingRight: 12 }}>
      <Text style={{ color: C.textSecondary, fontSize: cw(3.2), marginBottom: 4 }}>{label}</Text>
      <Text style={{ color: C.textPrimary, fontSize: cw(4), fontWeight: "600" }}>{value || "-"}</Text>
    </View>
    {onEdit && (
      <TouchableOpacity onPress={onEdit} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} style={{ paddingTop: 4 }}>
        <EditIcon size={16} color={C.primary} />
      </TouchableOpacity>
    )}
  </View>
);

export default function TrainerProfileSetting() {
  const headerTop = useHeaderContentTop(8);
  const { user, profile, loading, refresh } = useProfile();

  const [activeTab, setActiveTab] = useState<TabKey>("general");
  const [saving, setSaving] = useState(false);

  // GENERAL
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [avatarUrl, setAvatarUrl] = useState(DEFAULT_AVATAR);
  const [avatarBusy, setAvatarBusy] = useState(false);

  // COACHING
  const [bio, setBio] = useState("");
  const [yearsExperience, setYearsExperience] = useState("");
  const [photos, setPhotos] = useState<TrainerPhoto[]>([]);
  const [photosLoading, setPhotosLoading] = useState(true);
  const { items: specializations, loading: specializationsLoading, reload: reloadSpecializations } = useSpecializationsRealtime(user?.id);
  const activeSpecializations = specializations.filter((s) => s.is_active !== false);

  // SOCIAL
  const [instagram, setInstagram] = useState("");
  const [tiktok, setTiktok] = useState("");
  const [youtube, setYoutube] = useState("");

  // PROFILE ID (read-only, dari verifications)
  const [verification, setVerification] = useState<VerificationView | null>(null);
  const [verificationLoading, setVerificationLoading] = useState(true);

  // CERTIFICATION (Figma: inline di tab ini, BUKAN layar terpisah)
  const [certificates, setCertificates] = useState<CertItem[]>([]);
  const [certLoading, setCertLoading] = useState(true);
  const [certUploading, setCertUploading] = useState(false);
  const [certCategoryPicker, setCertCategoryPicker] = useState(false);
  const { groups: categoryGroups } = useCategoriesRealtime();

  useEffect(() => {
    if (loading) return;
    setName(profile?.full_name ?? "");
    setPhone(profile?.phone ?? "");
    setBio(profile?.bio ?? "");
    setAvatarUrl(profile?.avatar_url || DEFAULT_AVATAR);
  }, [loading, profile]);

  const loadTrainerRow = useCallback(async () => {
    if (!user?.id) return;
    const { data, error } = await supabase
      .from("trainer")
      .select("years_experience, instagram_handle, tiktok_handle, youtube_handle")
      .eq("id", user.id)
      .maybeSingle();
    if (error) {
      logErrorToServer({ error, tag: "TrainerProfileSetting:loadTrainerRow" });
      return;
    }
    setYearsExperience(data?.years_experience ?? "");
    setInstagram(data?.instagram_handle ?? "");
    setTiktok(data?.tiktok_handle ?? "");
    setYoutube(data?.youtube_handle ?? "");
  }, [user?.id]);

  const loadVerification = useCallback(async () => {
    if (!user?.id) return;
    setVerificationLoading(true);
    try {
      const { data, error } = await supabase
        .from("verifications")
        .select("full_name, nik, gender, place_of_birth, birth_date, address, rt, rw, village, city, province, postal_code")
        .eq("user_id", user.id)
        .maybeSingle();
      if (error) {
        logErrorToServer({ error, tag: "TrainerProfileSetting:loadVerification" });
        return;
      }
      setVerification(data ?? null);
    } finally {
      setVerificationLoading(false);
    }
  }, [user?.id]);

  const loadCertificates = useCallback(async () => {
    if (!user?.id) return;
    setCertLoading(true);
    try {
      const r = await loadTrainerCertificates(user.id);
      setCertificates(r.saved);
    } catch (e) {
      logErrorToServer({ error: e, tag: "TrainerProfileSetting:loadCertificates" });
    } finally {
      setCertLoading(false);
    }
  }, [user?.id]);

  const addCertificationWithCategory = async (categoryGroupName: string) => {
    if (!user?.id) return;
    setCertCategoryPicker(false);
    try {
      const pick = await DocumentPicker.getDocumentAsync({ type: ["application/pdf", "image/*"] });
      if (pick.canceled || !pick.assets?.[0]) return;
      const asset = pick.assets[0];
      setCertUploading(true);
      const name = asset.name ?? asset.uri.split("/").pop() ?? "file";
      const mime = asset.mimeType ?? guessMime(name);
      const meta = await uploadLocalToBucket(user.id, asset.uri, name, mime);
      const next = [...certificates, { ...meta, category: categoryGroupName }];
      await saveCertificates(user.id, next);
      setCertificates(next);
    } catch (e: any) {
      logErrorToServer({ error: e, tag: "TrainerProfileSetting:addCertification" });
      showAppAlert({ type: "error", title: "Gagal", message: e?.message ?? "Tidak dapat mengunggah sertifikat." });
    } finally {
      setCertUploading(false);
    }
  };

  const removeCertification = (index: number) => {
    showAppAlert({
      type: "warning",
      title: "Hapus Sertifikat",
      message: "Yakin ingin menghapus sertifikat ini?",
      actions: [
        { label: "Batal", style: "cancel" },
        {
          label: "Hapus",
          style: "destructive",
          onPress: async () => {
            if (!user?.id) return;
            const next = certificates.filter((_, i) => i !== index);
            try {
              await saveCertificates(user.id, next);
              setCertificates(next);
            } catch (e) {
              logErrorToServer({ error: e, tag: "TrainerProfileSetting:removeCertification" });
              showAppAlert({ type: "error", title: "Gagal", message: "Tidak dapat menghapus sertifikat." });
            }
          },
        },
      ],
    });
  };

  const [certRenameIndex, setCertRenameIndex] = useState<number | null>(null);
  const renameCertification = (index: number) => setCertRenameIndex(index);
  const submitCertRename = async (value: string) => {
    if (certRenameIndex == null || !user?.id) return;
    const next = certificates.map((c, i) => (i === certRenameIndex ? { ...c, title: value } : c));
    try {
      await saveCertificates(user.id, next);
      setCertificates(next);
    } catch (e) {
      logErrorToServer({ error: e, tag: "TrainerProfileSetting:renameCertification" });
      showAppAlert({ type: "error", title: "Gagal", message: "Tidak dapat mengubah nama sertifikat." });
    }
    setCertRenameIndex(null);
  };

  const openCertificatePreview = async (item: CertItem) => {
    try {
      const signed = await getSignedUrl(item.url, CERT_BUCKET);
      await WebBrowser.openBrowserAsync(signed);
    } catch (e) {
      logErrorToServer({ error: e, tag: "TrainerProfileSetting:openCertificatePreview" });
    }
  };

  const loadPhotos = useCallback(async () => {
    if (!user?.id) return;
    setPhotosLoading(true);
    try {
      const rows = await loadTrainerPhotos(user.id);
      setPhotos(rows);
    } catch (e) {
      logErrorToServer({ error: e, tag: "TrainerProfileSetting:loadPhotos" });
    } finally {
      setPhotosLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadTrainerRow();
    loadVerification();
    loadPhotos();
    loadCertificates();
  }, [loadTrainerRow, loadVerification, loadPhotos, loadCertificates]);

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([refresh(), loadTrainerRow(), loadVerification(), loadPhotos(), reloadSpecializations()]);
    setRefreshing(false);
  }, [refresh, loadTrainerRow, loadVerification, loadPhotos, reloadSpecializations]);

  // Pilih sumber foto (kamera atau galeri) — action sheet, pola sama dengan
  // avatar picker di wizard signup trainer (app/(auth)/signup/trainer-quiz.tsx).
  const pickImageFrom = async (source: "camera" | "library", opts: ImagePicker.ImagePickerOptions) => {
    const perm = source === "camera"
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (perm.status !== "granted") {
      showAppAlert({ type: "error", title: "Izin Ditolak", message: source === "camera" ? "Izin akses kamera ditolak." : "Izin akses galeri ditolak." });
      return null;
    }
    const result = source === "camera"
      ? await ImagePicker.launchCameraAsync(opts)
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], ...opts });
    if (result.canceled || !result.assets?.[0]?.uri) return null;
    return result.assets[0].uri;
  };

  // Camera icon di avatar besar: upload foto baru ke gallery (trainer_photos) & langsung jadikan avatar aktif.
  // Foto lama tidak hilang — tetap ada di strip di bawah, tinggal foto lain yang bisa dipilih lagi kapan saja.
  // Foto profil (avatar) wajib lolos validasi wajah (harus wajah manusia, tanpa masker, tidak gelap) —
  // beda dari foto galeri Coaching yang bebas isi apa saja (bukan selfie).
  const doPickAvatar = async (source: "camera" | "library") => {
    if (!user?.id) return;
    const uri = await pickImageFrom(source, { allowsEditing: true, aspect: [1, 1], quality: 0.85 });
    if (!uri) return;
    setAvatarBusy(true);
    try {
      const manip = await ImageManipulator.manipulateAsync(
        uri,
        [{ resize: { width: 800 } }],
        { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG }
      );
      const check = await validateFaceCapture(manip.uri);
      if (!check.ok) {
        showAppAlert({
          type: "warning",
          title: "Foto Profil Belum Sesuai",
          message: check.reasons.map((r) => `•  ${r}`).join("\n\n"),
          actions: [{ label: "Coba Lagi" }],
        });
        return;
      }
      await uploadTrainerPhoto(user.id, manip.uri);
      const rows = await loadTrainerPhotos(user.id);
      setPhotos(rows);
      if (rows[0]) setAvatarUrl(getPhotoPublicUrl(rows[0].photo_path));
    } catch (e) {
      logErrorToServer({ error: e, tag: "TrainerProfileSetting:pickAvatar" });
      showAppAlert({ type: "error", title: "Gagal", message: "Tidak dapat mengunggah foto." });
    } finally {
      setAvatarBusy(false);
    }
  };

  const pickAvatar = () => {
    showAppAlert({
      type: "info",
      title: "Ubah Foto Profil",
      actions: [
        { label: "Ambil Foto", onPress: () => doPickAvatar("camera") },
        { label: "Pilih dari Galeri", onPress: () => doPickAvatar("library") },
        { label: "Batal", style: "cancel" },
      ],
    });
  };

  const doPickPhoto = async (source: "camera" | "library") => {
    if (!user?.id) return;
    const uri = await pickImageFrom(source, { quality: 0.8 });
    if (!uri) return;
    try {
      const manip = await ImageManipulator.manipulateAsync(
        uri,
        [{ resize: { width: 1000 } }],
        { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG }
      );
      await uploadTrainerPhoto(user.id, manip.uri);
      await loadPhotos();
    } catch (e) {
      logErrorToServer({ error: e, tag: "TrainerProfileSetting:pickPhoto" });
      showAppAlert({ type: "error", title: "Gagal", message: "Tidak dapat mengunggah foto." });
    }
  };

  const pickPhoto = () => {
    showAppAlert({
      type: "info",
      title: "Tambah Foto",
      actions: [
        { label: "Ambil Foto", onPress: () => doPickPhoto("camera") },
        { label: "Pilih dari Galeri", onPress: () => doPickPhoto("library") },
        { label: "Batal", style: "cancel" },
      ],
    });
  };

  const removePhoto = (photo: TrainerPhoto) => {
    const isCurrentAvatar = getPhotoPublicUrl(photo.photo_path) === avatarUrl;
    showAppAlert({
      type: "warning",
      title: "Hapus Foto",
      message: isCurrentAvatar ? "Foto ini sedang dipakai sebagai foto profil. Yakin ingin menghapusnya?" : "Yakin ingin menghapus foto ini?",
      actions: [
        { label: "Batal", style: "cancel" },
        {
          label: "Hapus",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteTrainerPhoto(photo.id, photo.photo_path);
              const remaining = photos.filter((p) => p.id !== photo.id);
              setPhotos(remaining);
              if (isCurrentAvatar) {
                setAvatarUrl(remaining[0] ? getPhotoPublicUrl(remaining[0].photo_path) : DEFAULT_AVATAR);
              }
            } catch (e) {
              logErrorToServer({ error: e, tag: "TrainerProfileSetting:removePhoto" });
              showAppAlert({ type: "error", title: "Gagal", message: "Tidak dapat menghapus foto." });
            }
          },
        },
      ],
    });
  };

  const saveGeneral = async (overrides?: { name?: string; phone?: string }) => {
    if (!user?.id) return;
    const nextName = overrides?.name ?? name;
    const nextPhone = overrides?.phone ?? phone;
    try {
      setSaving(true);
      await updateProfile(user.id, { full_name: nextName || null, phone: nextPhone || null, avatar_url: avatarUrl || null } as any);
      await setCachedProfile({ id: user.id, full_name: nextName || null, phone: nextPhone || null, avatar_url: avatarUrl || null, updatedAt: Date.now() } as any);
      setName(nextName);
      setPhone(nextPhone);
      await refresh();
      showAppAlert({ type: "success", title: "Berhasil", message: "Profil berhasil diperbarui." });
    } catch (e: any) {
      logErrorToServer({ error: e, tag: "TrainerProfileSetting:saveGeneral" });
      showAppAlert({ type: "error", title: "Gagal", message: e?.message ?? "Tidak dapat menyimpan profil." });
    } finally {
      setSaving(false);
    }
  };

  const saveCoaching = async (overrides?: { bio?: string; yearsExperience?: string }) => {
    if (!user?.id) return;
    const nextBio = overrides?.bio ?? bio;
    const nextYears = overrides?.yearsExperience ?? yearsExperience;
    try {
      setSaving(true);
      await updateProfile(user.id, { bio: nextBio || null } as any);
      const { error } = await supabase.from("trainer").upsert({ id: user.id, years_experience: nextYears || null }, { onConflict: "id" });
      if (error) throw error;
      setBio(nextBio);
      setYearsExperience(nextYears);
      await refresh();
      showAppAlert({ type: "success", title: "Berhasil", message: "Coaching profile berhasil diperbarui." });
    } catch (e: any) {
      logErrorToServer({ error: e, tag: "TrainerProfileSetting:saveCoaching" });
      showAppAlert({ type: "error", title: "Gagal", message: e?.message ?? "Tidak dapat menyimpan." });
    } finally {
      setSaving(false);
    }
  };

  const saveSocial = async (overrides?: { instagram?: string; tiktok?: string; youtube?: string }) => {
    if (!user?.id) return;
    const nextInstagram = overrides?.instagram ?? instagram;
    const nextTiktok = overrides?.tiktok ?? tiktok;
    const nextYoutube = overrides?.youtube ?? youtube;
    try {
      setSaving(true);
      const { error } = await supabase.from("trainer").upsert(
        {
          id: user.id,
          instagram_handle: nextInstagram || null,
          tiktok_handle: nextTiktok || null,
          youtube_handle: nextYoutube || null,
        },
        { onConflict: "id" }
      );
      if (error) throw error;
      setInstagram(nextInstagram);
      setTiktok(nextTiktok);
      setYoutube(nextYoutube);
      showAppAlert({ type: "success", title: "Berhasil", message: "Social media berhasil diperbarui." });
    } catch (e: any) {
      logErrorToServer({ error: e, tag: "TrainerProfileSetting:saveSocial" });
      showAppAlert({ type: "error", title: "Gagal", message: e?.message ?? "Tidak dapat menyimpan." });
    } finally {
      setSaving(false);
    }
  };

  // Bottom-sheet edit-per-field ala Figma ("Full Name" sheet: label + input + Cancel/Save) —
  // dipakai di semua tab (General/Coaching/Social Media), bukan cuma General.
  type EditableField = "name" | "phone" | "bio" | "experience" | "instagram" | "tiktok" | "youtube";
  const [editModal, setEditModal] = useState<{ field: EditableField; label: string; value: string; multiline?: boolean } | null>(null);
  const submitEditModal = async (value: string) => {
    if (!editModal) return;
    switch (editModal.field) {
      case "name": await saveGeneral({ name: value }); break;
      case "phone": await saveGeneral({ phone: value }); break;
      case "bio": await saveCoaching({ bio: value }); break;
      case "experience": await saveCoaching({ yearsExperience: value }); break;
      case "instagram": await saveSocial({ instagram: value }); break;
      case "tiktok": await saveSocial({ tiktok: value }); break;
      case "youtube": await saveSocial({ youtube: value }); break;
    }
    setEditModal(null);
  };

  const previewAvatarUri = avatarUrl || DEFAULT_AVATAR;

  const birthDateDisplay = useMemo(() => {
    if (!verification?.birth_date) return null;
    try {
      return new Date(verification.birth_date).toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" });
    } catch {
      return verification.birth_date;
    }
  }, [verification?.birth_date]);

  if (loading) {
    return (
      <LinearGradient colors={[C.bg, C.bg]} style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <Text style={{ color: C.primary }}>Loading profile…</Text>
      </LinearGradient>
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
      <LinearGradient colors={[C.bg, C.bg]} style={{ flex: 1 }}>
        {/* Figma: back + judul kecil rata kiri, tanpa ikon chat */}
        <HeaderActions backTo="/trainer/profile" title="Profile Setting" hideChat forceDark />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ flexGrow: 0 }}
          contentContainerStyle={{ flexDirection: "row", paddingHorizontal: wp(6), paddingTop: headerTop, paddingBottom: 12, gap: 10 }}
        >
          {TABS.map((t) => {
            const active = activeTab === t.key;
            // Figma: pill rounded-rect (bukan full capsule), aktif = bg olive gelap + border+teks
            // gold, inaktif = bg gelap datar + border abu tipis + teks abu. Row scroll horizontal
            // sesuai Figma (bukan wrap 2 baris).
            // paddingVertical pakai px tetap (BUKAN hp()) — hp() dihitung dari Dimensions().height,
            // yang di iOS bisa mengecil sesaat saat ada system banner transient (mis. "Code Scanner"),
            // bikin pill ikut mengecil. px tetap kebal terhadap itu.
            return (
              <Pressable
                key={t.key}
                onPress={() => setActiveTab(t.key)}
                style={{
                  paddingHorizontal: cw(4),
                  paddingVertical: 8,
                  borderRadius: 14,
                  borderWidth: 1,
                  backgroundColor: active ? C.primarySurface : C.surface,
                  borderColor: active ? C.primary : C.border,
                }}
              >
                <Text style={{ color: active ? C.primary : C.textSecondary, fontSize: cw(3.4), fontWeight: active ? "700" : "600" }}>{t.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: wp(7), paddingBottom: hp(10) }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} colors={[C.primary]} />}
        >
          {activeTab === "general" && (
            <View>
              {/* Figma: avatar rata kiri + pencil di kanan (satu baris), bukan avatar besar
                  di tengah dengan badge kamera/trash overlay. */}
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: hp(2.5) }}>
                <TouchableOpacity activeOpacity={0.85} onPress={pickAvatar} disabled={avatarBusy}>
                  {avatarBusy ? (
                    <View style={{ width: cw(22), height: cw(22), borderRadius: cw(11), backgroundColor: C.surface, alignItems: "center", justifyContent: "center" }}>
                      <ActivityIndicator size="small" color={C.primary} />
                    </View>
                  ) : (
                    <Image key={previewAvatarUri} source={{ uri: previewAvatarUri }} style={{ width: cw(22), height: cw(22), borderRadius: cw(11) }} />
                  )}
                </TouchableOpacity>
                <TouchableOpacity onPress={pickAvatar} disabled={avatarBusy} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                  <EditIcon size={18} color={C.primary} />
                </TouchableOpacity>
              </View>

              <DisplayFieldRow
                label="Username"
                value={name}
                onEdit={() => setEditModal({ field: "name", label: "Full Name", value: name })}
              />
              <DisplayFieldRow
                label="Email Address"
                value={user?.email ?? "-"}
                onEdit={() => showAppAlert({ type: "info", title: "Email Address", message: "Email login tidak dapat diubah langsung di sini. Hubungi support untuk mengganti email akun." })}
              />
              <DisplayFieldRow
                label="Phone Number"
                value={phone}
                onEdit={() => setEditModal({ field: "phone", label: "Phone Number", value: phone })}
              />
              <DisplayFieldRow
                label="Location"
                value={verificationLoading ? "Memuat…" : verification?.city ?? "Lengkapi di Verifikasi Akun"}
                onEdit={() => router.push("/trainer/profile/verify")}
              />
            </View>
          )}

          {activeTab === "id" && (
            <View>
              <Text style={{ color: C.textSecondary, fontSize: cw(3.2), marginBottom: hp(0), lineHeight: cw(5.6) }}>
                Data ini berasal dari Verifikasi Akun (e-KTP) dan tidak bisa diedit langsung di sini.
              </Text>
              <DisplayFieldRow label="Full Name" value={verification?.full_name} />
              <DisplayFieldRow label="NIK" value={verification?.nik} />
              <View style={{ flexDirection: "row", gap: 12 }}>
                <View style={{ flex: 1 }}><DisplayFieldRow label="Gender" value={verification?.gender} /></View>
                <View style={{ flex: 1 }}><DisplayFieldRow label="Place of Birth" value={verification?.place_of_birth} /></View>
              </View>
              <DisplayFieldRow label="Date of Birth" value={birthDateDisplay} />
              <DisplayFieldRow label="Street Address" value={verification?.address} />
              <View style={{ flexDirection: "row", gap: 12 }}>
                <View style={{ flex: 1 }}><DisplayFieldRow label="RT" value={verification?.rt} /></View>
                <View style={{ flex: 1 }}><DisplayFieldRow label="RW" value={verification?.rw} /></View>
              </View>
              <DisplayFieldRow label="Village" value={verification?.village} />
              <View style={{ flexDirection: "row", gap: 12 }}>
                <View style={{ flex: 1 }}><DisplayFieldRow label="City" value={verification?.city} /></View>
                <View style={{ flex: 1 }}><DisplayFieldRow label="Province" value={verification?.province} /></View>
              </View>
              <DisplayFieldRow label="Postal Code" value={verification?.postal_code} />

              <TouchableOpacity onPress={() => router.push("/trainer/profile/verify")} activeOpacity={0.9} style={{ marginTop: hp(1), backgroundColor: C.surface, borderWidth: 1, borderColor: C.primary, borderRadius: 999, paddingVertical: hp(1.6), alignItems: "center" }}>
                <Text style={{ color: C.primary, fontWeight: "700" }}>Ubah lewat Verifikasi Akun</Text>
              </TouchableOpacity>
            </View>
          )}

          {activeTab === "coaching" && (
            <View>
              <Text style={{ color: C.textSecondary, fontSize: cw(3.2), marginBottom: hp(2), lineHeight: cw(5.6) }}>
                Ceritakan pengalaman & keahlianmu di sini — bio dan foto ini yang dilihat customer sebelum booking.
              </Text>
              <DisplayFieldRow
                label="Bio"
                value={bio}
                onEdit={() => setEditModal({ field: "bio", label: "Bio", value: bio, multiline: true })}
              />
              <DisplayFieldRow
                label="Experience"
                value={yearsExperience}
                onEdit={() => setEditModal({ field: "experience", label: "Experience", value: yearsExperience })}
              />

              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: hp(1), marginBottom: hp(1.2) }}>
                <Text style={{ color: C.primary, fontSize: cw(3.6), fontWeight: "700" }}>Kategori Pelatihan Aktif</Text>
                <TouchableOpacity
                  onPress={() => router.push("/trainer/specializations")}
                  style={{ flexDirection: "row", alignItems: "center", gap: 4, borderWidth: 1, borderColor: C.primary, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}
                >
                  <Text style={{ color: C.primary, fontSize: cw(3), fontWeight: "700" }}>+ Tambah Kategori</Text>
                </TouchableOpacity>
              </View>
              {specializationsLoading ? (
                <Text style={{ color: C.textMuted, fontSize: cw(3.2) }}>Memuat…</Text>
              ) : activeSpecializations.length === 0 ? (
                <Text style={{ color: C.textMuted, fontSize: cw(3.2), marginBottom: hp(1) }}>
                  Belum ada kategori pelatihan aktif. Tap "+ Tambah Kategori" untuk mengaktifkan — kamu perlu memilih kategori, mengunggah sertifikat, dan menentukan harga di menu Specialization.
                </Text>
              ) : (
                <View style={{ gap: 8, marginBottom: hp(1) }}>
                  {activeSpecializations.map((s) => (
                    <View
                      key={s.id}
                      style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12 }}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: C.textPrimary, fontSize: cw(3.6), fontWeight: "600" }} numberOfLines={1}>{s.category_name ?? "-"}</Text>
                        <Text style={{ color: s.status === "Verified" ? "#2AC659" : C.primary, fontSize: cw(2.9), marginTop: 2 }}>{s.status}</Text>
                      </View>
                      {typeof s.price === "number" && (
                        <Text style={{ color: C.primary, fontSize: cw(3.2), fontWeight: "700" }}>Rp {s.price.toLocaleString("id-ID")}</Text>
                      )}
                    </View>
                  ))}
                </View>
              )}

              <Text style={{ color: C.primary, fontSize: cw(3.6), fontWeight: "700", marginTop: hp(1), marginBottom: hp(1.2) }}>Photos</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
                {photos.map((p) => (
                  <View key={p.id} style={{ width: cw(20), height: cw(20), borderRadius: 12, overflow: "hidden" }}>
                    <Image source={{ uri: getPhotoPublicUrl(p.photo_path) }} style={{ width: "100%", height: "100%" }} resizeMode="cover" />
                    <TouchableOpacity
                      onPress={() => removePhoto(p)}
                      style={{ position: "absolute", top: 2, right: 2, backgroundColor: "rgba(0,0,0,0.6)", borderRadius: 10, width: 20, height: 20, alignItems: "center", justifyContent: "center" }}
                    >
                      <Text style={{ color: C.textPrimary, fontSize: 11 }}>×</Text>
                    </TouchableOpacity>
                  </View>
                ))}
                <TouchableOpacity
                  onPress={pickPhoto}
                  style={{ width: cw(20), height: cw(20), borderRadius: 12, borderWidth: 1, borderColor: C.border, backgroundColor: C.surface, alignItems: "center", justifyContent: "center" }}
                >
                  <PhotoIcon size={18} color={C.primary} />
                </TouchableOpacity>
              </View>
              {!photosLoading && photos.length === 0 && (
                <Text style={{ color: C.textMuted, fontSize: cw(3.2), marginTop: 8 }}>Belum ada foto. Tap ikon di atas untuk menambah.</Text>
              )}
            </View>
          )}

          {activeTab === "certification" && (
            <View>
              {certLoading ? (
                <Text style={{ color: C.textMuted, fontSize: cw(3.2) }}>Memuat…</Text>
              ) : certificates.length === 0 ? (
                <Text style={{ color: C.textMuted, fontSize: cw(3.2), marginBottom: hp(2) }}>Belum ada sertifikat tersimpan.</Text>
              ) : (
                certificates.map((c, idx) => {
                  const gs = c.category ? getGroupStyle(c.category) : null;
                  return (
                    <View key={`${c.url}-${idx}`} style={{ backgroundColor: C.surface, borderRadius: 16, padding: 14, marginBottom: 12 }}>
                      {!!c.category && gs && (
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", backgroundColor: gs.bg, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, marginBottom: 8 }}>
                          <gs.Icon size={12} color={gs.fg} />
                          <Text style={{ color: gs.fg, fontSize: cw(2.8), fontWeight: "600" }}>{c.category}</Text>
                        </View>
                      )}
                      <Text style={{ color: C.textPrimary, fontWeight: "600", fontSize: cw(3.6), marginBottom: 8 }} numberOfLines={2}>{c.title}</Text>
                      <TouchableOpacity onPress={() => openCertificatePreview(c)} activeOpacity={0.85} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                        {c.type === "pdf" ? <NotesIcon size={16} color={C.primary} /> : <PhotoIcon size={16} color={C.primary} />}
                        <Text style={{ color: C.textSecondary, fontSize: cw(3.2), flex: 1 }} numberOfLines={1}>{c.url.split("/").pop()}</Text>
                      </TouchableOpacity>
                      <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 16, marginTop: 10 }}>
                        <TouchableOpacity onPress={() => renameCertification(idx)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                          <EditIcon size={15} color={C.textSecondary} />
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => removeCertification(idx)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                          <TrashIcon size={15} color={C.error} />
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })
              )}

              <TouchableOpacity
                onPress={() => (certUploading ? null : setCertCategoryPicker(true))}
                activeOpacity={0.9}
                disabled={certUploading}
                style={{ borderWidth: 1, borderColor: C.primary, borderRadius: 999, paddingVertical: hp(1.6), alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8, opacity: certUploading ? 0.6 : 1 }}
              >
                {certUploading ? <ActivityIndicator color={C.primary} /> : <UploadIcon size={16} color={C.primary} />}
                <Text style={{ color: C.primary, fontWeight: "700" }}>{certUploading ? "Mengunggah..." : "+ Add Certifications"}</Text>
              </TouchableOpacity>

              <Modal visible={certCategoryPicker} transparent animationType="fade" onRequestClose={() => setCertCategoryPicker(false)}>
                <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "center", paddingHorizontal: wp(6) }}>
                  <View style={{ backgroundColor: C.surface, borderRadius: 20, padding: 16, maxHeight: hp(60) }}>
                    <Text style={{ color: C.textPrimary, fontWeight: "700", fontSize: cw(4.2), marginBottom: 12 }}>Pilih Kategori Sertifikat</Text>
                    <ScrollView showsVerticalScrollIndicator={false}>
                      {categoryGroups.map((g) => {
                        const gs = getGroupStyle(g.name);
                        return (
                          <TouchableOpacity
                            key={g.id}
                            onPress={() => addCertificationWithCategory(g.name)}
                            style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: 12, marginBottom: 6, backgroundColor: C.surfaceAlt }}
                          >
                            <gs.Icon size={16} color={gs.fg} />
                            <Text style={{ color: C.textPrimary, fontSize: cw(3.6) }}>{g.name}</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                    <TouchableOpacity onPress={() => setCertCategoryPicker(false)} style={{ marginTop: 10, paddingVertical: 12, alignItems: "center" }}>
                      <Text style={{ color: C.textSecondary }}>Batal</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </Modal>
            </View>
          )}

          {activeTab === "social" && (
            <View>
              <Text style={{ color: C.textSecondary, fontSize: cw(3.2), marginBottom: hp(2), lineHeight: cw(5.6) }}>
                Tautkan akun media sosialmu — akan tampil di Coach Profile supaya customer bisa lihat konten latihanmu.
              </Text>
              {[
                { key: "instagram" as const, label: "Instagram", Icon: InstagramIcon, value: instagram },
                { key: "tiktok" as const, label: "TikTok", Icon: TiktokIcon, value: tiktok },
                { key: "youtube" as const, label: "Youtube", Icon: YoutubeIcon, value: youtube },
              ].map((row) => (
                <TouchableOpacity
                  key={row.key}
                  activeOpacity={0.85}
                  onPress={() => setEditModal({ field: row.key, label: row.label, value: row.value })}
                  style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: C.surface, borderRadius: 16, padding: 14, marginBottom: 12 }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                    <row.Icon size={20} color={C.primary} />
                    <View>
                      <Text style={{ color: C.textPrimary, fontWeight: "600", fontSize: cw(3.6) }}>{row.label}</Text>
                      {!!row.value && <Text style={{ color: C.textSecondary, fontSize: cw(3.1), marginTop: 2 }}>@{row.value.replace(/^@/, "")}</Text>}
                    </View>
                  </View>
                  {row.value ? (
                    <EditIcon size={16} color={C.primary} />
                  ) : (
                    <View style={{ backgroundColor: C.primary, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 6 }}>
                      <Text style={{ color: C.bg, fontWeight: "700", fontSize: cw(3.1) }}>Connect</Text>
                    </View>
                  )}
                </TouchableOpacity>
              ))}
            </View>
          )}
        </ScrollView>

        <EditFieldModal
          visible={!!editModal}
          label={editModal?.label ?? ""}
          initialValue={editModal?.value ?? ""}
          multiline={editModal?.multiline}
          saving={saving}
          onCancel={() => setEditModal(null)}
          onSave={submitEditModal}
        />
        <EditFieldModal
          visible={certRenameIndex != null}
          label="Certificate Name"
          initialValue={certRenameIndex != null ? certificates[certRenameIndex]?.title ?? "" : ""}
          saving={false}
          onCancel={() => setCertRenameIndex(null)}
          onSave={submitCertRename}
        />
      </LinearGradient>
    </KeyboardAvoidingView>
  );
}

// Figma "Profile Setting": bottom-sheet edit 1 field (label + input + Cancel/Save), dipakai
// tiap kali pencil di General tab ditekan — dibuat generik supaya dipakai ulang per-field.
function EditFieldModal({
  visible,
  label,
  initialValue,
  multiline,
  saving,
  onCancel,
  onSave,
}: {
  visible: boolean;
  label: string;
  initialValue: string;
  multiline?: boolean;
  saving: boolean;
  onCancel: () => void;
  onSave: (value: string) => void;
}) {
  const insets = useSafeAreaInsets();
  const [value, setValue] = useState(initialValue);
  useEffect(() => {
    if (visible) setValue(initialValue);
  }, [visible, initialValue]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onCancel}>
      <View style={{ flex: 1, justifyContent: "flex-end" }}>
        <View style={{ backgroundColor: C.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: wp(6), paddingBottom: insets.bottom + hp(2) }}>
          <Text style={{ color: C.textPrimary, marginBottom: 8 }}>{label}</Text>
          <TextInput
            value={value}
            onChangeText={setValue}
            placeholder={label}
            placeholderTextColor={C.placeholder}
            autoFocus
            multiline={multiline}
            style={{
              backgroundColor: C.surfaceAlt,
              borderRadius: 12,
              padding: 14,
              color: C.textPrimary,
              fontSize: cw(3.8),
              marginBottom: hp(2.5),
              minHeight: multiline ? 120 : undefined,
              textAlignVertical: multiline ? "top" : "center",
            }}
          />
          <View style={{ flexDirection: "row", gap: 10 }}>
            <TouchableOpacity onPress={onCancel} style={{ flex: 1, borderWidth: 1, borderColor: C.primary, borderRadius: 12, paddingVertical: 14, alignItems: "center" }}>
              <Text style={{ color: C.primary, fontWeight: "700" }}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => onSave(value)} disabled={saving} style={{ flex: 1, backgroundColor: C.primary, borderRadius: 12, paddingVertical: 14, alignItems: "center", opacity: saving ? 0.7 : 1 }}>
              {saving ? <ActivityIndicator color={C.bg} /> : <Text style={{ color: C.bg, fontWeight: "700" }}>Save</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

