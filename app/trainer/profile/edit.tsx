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
  Alert,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { PhotoIcon, TrashIcon } from "react-native-heroicons/solid";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import HeaderActions from "@components/ui/BackChatHeader";
import { useTheme } from "@hooks/useTheme";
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
import { validateFaceCapture } from "@lib/verify/faceScanValidation";
import { showAppAlert } from "@components/ui/AppAlert";

const DEFAULT_AVATAR = "https://i.pravatar.cc/300?img=15";

type TabKey = "general" | "id" | "coaching" | "certification" | "social";

const TABS: { key: TabKey; label: string }[] = [
  { key: "general", label: "General" },
  { key: "id", label: "Profile ID" },
  { key: "coaching", label: "Coaching" },
  { key: "social", label: "Social Media" },
  { key: "certification", label: "Certification" },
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

const FieldRow = ({ label, value }: { label: string; value?: string | null }) => (
  <View style={{ marginBottom: hp(1.8) }}>
    <Text style={{ color: "#c6a15b", fontSize: wp(3.2), marginBottom: 4 }}>{label}</Text>
    <View style={{ backgroundColor: "#161616", borderWidth: 1, borderColor: "#2a2a2a", borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12 }}>
      <Text style={{ color: value ? "#fff" : "#666", fontSize: wp(3.6) }}>{value || "-"}</Text>
    </View>
  </View>
);

export default function TrainerProfileSetting() {
  const { user, profile, loading, refresh } = useProfile();
  const { colors } = useTheme();

  const [activeTab, setActiveTab] = useState<TabKey>("general");
  const [saving, setSaving] = useState(false);

  // Tab pill row bisa discroll manual (mis. sampai ke "Social Media" di ujung kanan) — tanpa
  // auto-scroll-ke-tab-aktif, tab yang baru dipilih bisa kepotong/di luar layar begitu posisi
  // scroll ketinggalan dari `activeTab`. onLayout tiap pill dicatat, lalu di-scroll ke situ.
  const tabScrollRef = useRef<ScrollView>(null);
  const tabX = useRef<Partial<Record<TabKey, number>>>({});
  useEffect(() => {
    const x = tabX.current[activeTab];
    if (x !== undefined) {
      // ponytail: animated:true di sini memicu glitch render Android nyata (teks pill
      // kepotong/rusak persisten, bukan cuma motion-blur kamera — dikonfirmasi via
      // screenshot adb bersih). scrollTo tanpa animasi (snap instan) menghindarinya.
      tabScrollRef.current?.scrollTo({ x: Math.max(0, x - 12), animated: false });
    }
  }, [activeTab]);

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
  }, [loadTrainerRow, loadVerification, loadPhotos]);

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
      Alert.alert("Izin Ditolak", source === "camera" ? "Izin akses kamera ditolak." : "Izin akses galeri ditolak.");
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
      Alert.alert("Gagal", "Tidak dapat mengunggah foto.");
    } finally {
      setAvatarBusy(false);
    }
  };

  const pickAvatar = () => {
    Alert.alert("Ubah Foto Profil", undefined, [
      { text: "Ambil Foto", onPress: () => doPickAvatar("camera") },
      { text: "Pilih dari Galeri", onPress: () => doPickAvatar("library") },
      { text: "Batal", style: "cancel" },
    ]);
  };

  const selectAvatar = (photo: TrainerPhoto) => {
    setAvatarUrl(getPhotoPublicUrl(photo.photo_path));
  };

  const removeAvatar = () => {
    Alert.alert("Hapus Foto Profil", "Foto profil akan dikembalikan ke default. Tap Save untuk menyimpan.", [
      { text: "Batal", style: "cancel" },
      { text: "Hapus", style: "destructive", onPress: () => setAvatarUrl(DEFAULT_AVATAR) },
    ]);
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
      Alert.alert("Gagal", "Tidak dapat mengunggah foto.");
    }
  };

  const pickPhoto = () => {
    Alert.alert("Tambah Foto", undefined, [
      { text: "Ambil Foto", onPress: () => doPickPhoto("camera") },
      { text: "Pilih dari Galeri", onPress: () => doPickPhoto("library") },
      { text: "Batal", style: "cancel" },
    ]);
  };

  const removePhoto = (photo: TrainerPhoto) => {
    const isCurrentAvatar = getPhotoPublicUrl(photo.photo_path) === avatarUrl;
    Alert.alert(
      "Hapus Foto",
      isCurrentAvatar ? "Foto ini sedang dipakai sebagai foto profil. Yakin ingin menghapusnya?" : "Yakin ingin menghapus foto ini?",
      [
        { text: "Batal", style: "cancel" },
        {
          text: "Hapus",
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
              Alert.alert("Gagal", "Tidak dapat menghapus foto.");
            }
          },
        },
      ]
    );
  };

  const saveGeneral = async () => {
    if (!user?.id) return;
    try {
      setSaving(true);
      await updateProfile(user.id, { full_name: name || null, phone: phone || null, avatar_url: avatarUrl || null } as any);
      await setCachedProfile({ id: user.id, full_name: name || null, phone: phone || null, avatar_url: avatarUrl || null, updatedAt: Date.now() } as any);
      await refresh();
      Alert.alert("Berhasil", "Profil berhasil diperbarui.");
    } catch (e: any) {
      logErrorToServer({ error: e, tag: "TrainerProfileSetting:saveGeneral" });
      Alert.alert("Gagal", e?.message ?? "Tidak dapat menyimpan profil.");
    } finally {
      setSaving(false);
    }
  };

  const saveCoaching = async () => {
    if (!user?.id) return;
    try {
      setSaving(true);
      await updateProfile(user.id, { bio: bio || null } as any);
      const { error } = await supabase.from("trainer").upsert({ id: user.id, years_experience: yearsExperience || null }, { onConflict: "id" });
      if (error) throw error;
      await refresh();
      Alert.alert("Berhasil", "Coaching profile berhasil diperbarui.");
    } catch (e: any) {
      logErrorToServer({ error: e, tag: "TrainerProfileSetting:saveCoaching" });
      Alert.alert("Gagal", e?.message ?? "Tidak dapat menyimpan.");
    } finally {
      setSaving(false);
    }
  };

  const saveSocial = async () => {
    if (!user?.id) return;
    try {
      setSaving(true);
      const { error } = await supabase.from("trainer").upsert(
        {
          id: user.id,
          instagram_handle: instagram || null,
          tiktok_handle: tiktok || null,
          youtube_handle: youtube || null,
        },
        { onConflict: "id" }
      );
      if (error) throw error;
      Alert.alert("Berhasil", "Social media berhasil diperbarui.");
    } catch (e: any) {
      logErrorToServer({ error: e, tag: "TrainerProfileSetting:saveSocial" });
      Alert.alert("Gagal", e?.message ?? "Tidak dapat menyimpan.");
    } finally {
      setSaving(false);
    }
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
      <LinearGradient colors={colors.gradient} style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <Text style={{ color: "#E7CA66" }}>Loading profile…</Text>
      </LinearGradient>
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
      <LinearGradient colors={colors.gradient} style={{ flex: 1 }}>
        <HeaderActions backTo="/trainer/profile" showChatDot={true} onPressChat={() => router.push("/trainer/message/TrainerChatList")} />

        <Text style={{ color: "#d6b25e", fontWeight: "800", textAlign: "center", marginTop: hp(9), fontSize: wp(6), letterSpacing: 1 }}>
          Profile Setting
        </Text>

        <ScrollView
          ref={tabScrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: wp(6), paddingVertical: hp(2), gap: 12, alignItems: "flex-start" }}
        >
          {TABS.map((t) => {
            const active = activeTab === t.key;
            // ponytail: TANPA borderWidth secara sengaja (mitigasi, bukan fix terbukti 100%) —
            // ada bug rendering nyata di pill tab ini: teks jadi cuma sliver bawah glyph yg
            // kepaint begitu row horizontal discroll (dikonfirmasi lewat uiautomator bounds +
            // tes device fisik berkali-kali, BUKAN cuma motion-blur kamera). Dicoba: matikan
            // animasi scrollTo, lineHeight eksplisit, TouchableOpacity->Pressable, key-remount
            // paksa, collapsable={false}, hapus numberOfLines, hapus borderWidth — kombinasi
            // "hapus borderWidth" paling konsisten mengurangi kemunculan bug tapi TIDAK
            // terbukti hilang 100% di semua percobaan. Kemungkinan bug RN New Architecture/
            // Fabric (newArchEnabled=true di android/gradle.properties) terkait text+scroll.
            // Pill inactive dibedakan dari background lewat warna solid, bukan outline,
            // sebagai konsekuensi tidak bisa pakai borderWidth.
            if (t.key === "certification") {
              return (
                <Pressable
                  key={t.key}
                  onLayout={(e) => { tabX.current[t.key] = e.nativeEvent.layout.x; }}
                  onPress={() => router.push("/trainer/certificate")}
                  style={{ paddingHorizontal: wp(4), paddingVertical: hp(1), borderRadius: 999, backgroundColor: "#1f1f1f" }}
                >
                  <View collapsable={false}>
                    <Text style={{ color: "#c6a15b", fontSize: wp(3.4), fontWeight: "600" }}>{t.label}</Text>
                  </View>
                </Pressable>
              );
            }
            return (
              <Pressable
                key={t.key}
                onLayout={(e) => { tabX.current[t.key] = e.nativeEvent.layout.x; }}
                onPress={() => setActiveTab(t.key)}
                style={{
                  paddingHorizontal: wp(4),
                  paddingVertical: hp(1),
                  borderRadius: 999,
                  backgroundColor: active ? "#E7CA66" : "#1f1f1f",
                }}
              >
                <View collapsable={false}>
                  <Text style={{ color: active ? "#111" : "#c6a15b", fontSize: wp(3.4), fontWeight: "700" }}>{t.label}</Text>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: wp(7), paddingBottom: hp(10) }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#E7CA66" colors={["#E7CA66"]} />}
        >
          {activeTab === "general" && (
            <View>
              <View style={{ alignItems: "center", marginBottom: hp(4) }}>
                <View style={{ position: "relative" }}>
                  <Image key={previewAvatarUri} source={{ uri: previewAvatarUri }} style={{ width: wp(28), height: wp(28), borderRadius: wp(14), borderWidth: 2, borderColor: "#c6a15b" }} />
                  <TouchableOpacity
                    activeOpacity={0.9}
                    onPress={pickAvatar}
                    disabled={avatarBusy}
                    style={{ position: "absolute", bottom: 2, right: 2, backgroundColor: "#c6a15b", width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" }}
                  >
                    {avatarBusy ? (
                      <ActivityIndicator size="small" color="#0f0f0f" />
                    ) : (
                      <Feather name="camera" size={15} color="#0f0f0f" />
                    )}
                  </TouchableOpacity>
                  {previewAvatarUri !== DEFAULT_AVATAR && (
                    <TouchableOpacity
                      activeOpacity={0.9}
                      onPress={removeAvatar}
                      disabled={avatarBusy}
                      style={{ position: "absolute", bottom: 2, left: 2, backgroundColor: "#2a2a2a", width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#E56D61" }}
                    >
                      <TrashIcon size={14} color="#E56D61" />
                    </TouchableOpacity>
                  )}
                </View>

                {photos.length > 0 && (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingTop: hp(2), alignItems: "flex-start" }}>
                    {photos.map((p) => {
                      const uri = getPhotoPublicUrl(p.photo_path);
                      const selected = uri === avatarUrl;
                      return (
                        <View key={p.id} style={{ width: wp(13), height: wp(13) }}>
                          <TouchableOpacity onPress={() => selectAvatar(p)} activeOpacity={0.85}>
                            <Image
                              source={{ uri }}
                              style={{
                                width: wp(13), height: wp(13), borderRadius: wp(6.5),
                                borderWidth: selected ? 2 : 1,
                                borderColor: selected ? "#E7CA66" : "#3a3a3a",
                                opacity: selected ? 1 : 0.7,
                              }}
                            />
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => removePhoto(p)}
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                            style={{ position: "absolute", top: -4, right: -4, backgroundColor: "rgba(0,0,0,0.75)", borderRadius: 10, width: 20, height: 20, alignItems: "center", justifyContent: "center" }}
                          >
                            <Text style={{ color: "#fff", fontSize: 12, lineHeight: 14 }}>×</Text>
                          </TouchableOpacity>
                        </View>
                      );
                    })}
                    <TouchableOpacity
                      onPress={pickPhoto}
                      style={{ width: wp(13), height: wp(13), borderRadius: wp(6.5), borderWidth: 1, borderColor: "#3a3a3a", backgroundColor: "#161616", alignItems: "center", justifyContent: "center" }}
                    >
                      <PhotoIcon size={16} color="#c6a15b" />
                    </TouchableOpacity>
                  </ScrollView>
                )}
                {photos.length === 0 && !photosLoading && (
                  <Text style={{ color: "#666", fontSize: wp(3), marginTop: hp(1.2), textAlign: "center" }}>
                    Belum ada foto tersimpan. Tap ikon kamera untuk menambah.
                  </Text>
                )}
              </View>

              <FieldRowInput label="Username" value={name} onChangeText={setName} placeholder="Nama lengkap" />
              <FieldRow label="Email Address" value={user?.email ?? "-"} />
              <FieldRowInput label="Phone Number" value={phone} onChangeText={setPhone} placeholder="Nomor telepon" keyboardType="phone-pad" />
              <FieldRow label="Location" value={verificationLoading ? "Memuat…" : verification?.city ?? "Lengkapi di Verifikasi Akun"} />

              <TouchableOpacity onPress={saveGeneral} disabled={saving} activeOpacity={0.9} style={{ marginTop: hp(3), backgroundColor: "#E7CA66", borderRadius: 999, paddingVertical: hp(1.8), alignItems: "center" }}>
                <Text style={{ color: "#111", fontWeight: "800" }}>{saving ? "Menyimpan..." : "Save"}</Text>
              </TouchableOpacity>
            </View>
          )}

          {activeTab === "id" && (
            <View>
              <Text style={{ color: "#888", fontSize: wp(3.2), marginBottom: hp(2), lineHeight: wp(5.6) }}>
                Data ini berasal dari Verifikasi Akun (e-KTP) dan tidak bisa diedit langsung di sini.
              </Text>
              <FieldRow label="Full Name" value={verification?.full_name} />
              <FieldRow label="NIK" value={verification?.nik} />
              <View style={{ flexDirection: "row", gap: 12 }}>
                <View style={{ flex: 1 }}><FieldRow label="Gender" value={verification?.gender} /></View>
                <View style={{ flex: 1 }}><FieldRow label="Place of Birth" value={verification?.place_of_birth} /></View>
              </View>
              <FieldRow label="Date of Birth" value={birthDateDisplay} />
              <FieldRow label="Street Address" value={verification?.address} />
              <View style={{ flexDirection: "row", gap: 12 }}>
                <View style={{ flex: 1 }}><FieldRow label="RT" value={verification?.rt} /></View>
                <View style={{ flex: 1 }}><FieldRow label="RW" value={verification?.rw} /></View>
              </View>
              <FieldRow label="Village" value={verification?.village} />
              <View style={{ flexDirection: "row", gap: 12 }}>
                <View style={{ flex: 1 }}><FieldRow label="City" value={verification?.city} /></View>
                <View style={{ flex: 1 }}><FieldRow label="Province" value={verification?.province} /></View>
              </View>
              <FieldRow label="Postal Code" value={verification?.postal_code} />

              <TouchableOpacity onPress={() => router.push("/trainer/profile/verify")} activeOpacity={0.9} style={{ marginTop: hp(1), backgroundColor: "#161616", borderWidth: 1, borderColor: "#E7CA66", borderRadius: 999, paddingVertical: hp(1.6), alignItems: "center" }}>
                <Text style={{ color: "#E7CA66", fontWeight: "700" }}>Ubah lewat Verifikasi Akun</Text>
              </TouchableOpacity>
            </View>
          )}

          {activeTab === "coaching" && (
            <View>
              <Text style={{ color: "#888", fontSize: wp(3.2), marginBottom: hp(2), lineHeight: wp(5.6) }}>
                Ceritakan pengalaman & keahlianmu di sini — bio dan foto ini yang dilihat customer sebelum booking.
              </Text>
              <FieldRowInput label="Bio" value={bio} onChangeText={setBio} placeholder="Ceritakan tentang dirimu..." multiline />
              <FieldRowInput label="Experience" value={yearsExperience} onChangeText={setYearsExperience} placeholder="Contoh: 4-7 Years" />

              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: hp(1), marginBottom: hp(1.2) }}>
                <Text style={{ color: "#c6a15b", fontSize: wp(3.6), fontWeight: "700" }}>Kategori Pelatihan Aktif</Text>
                <TouchableOpacity
                  onPress={() => router.push("/trainer/specializations")}
                  style={{ flexDirection: "row", alignItems: "center", gap: 4, borderWidth: 1, borderColor: "#E7CA66", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}
                >
                  <Text style={{ color: "#E7CA66", fontSize: wp(3), fontWeight: "700" }}>+ Tambah Kategori</Text>
                </TouchableOpacity>
              </View>
              {specializationsLoading ? (
                <Text style={{ color: "#666", fontSize: wp(3.2) }}>Memuat…</Text>
              ) : activeSpecializations.length === 0 ? (
                <Text style={{ color: "#666", fontSize: wp(3.2), marginBottom: hp(1) }}>
                  Belum ada kategori pelatihan aktif. Tap "+ Tambah Kategori" untuk mengaktifkan — kamu perlu memilih kategori, mengunggah sertifikat, dan menentukan harga di menu Specialization.
                </Text>
              ) : (
                <View style={{ gap: 8, marginBottom: hp(1) }}>
                  {activeSpecializations.map((s) => (
                    <View
                      key={s.id}
                      style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: "#161616", borderWidth: 1, borderColor: "#2a2a2a", borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12 }}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: "#fff", fontSize: wp(3.6), fontWeight: "600" }} numberOfLines={1}>{s.category_name ?? "-"}</Text>
                        <Text style={{ color: s.status === "Verified" ? "#2AC659" : "#E7CA66", fontSize: wp(2.9), marginTop: 2 }}>{s.status}</Text>
                      </View>
                      {typeof s.price === "number" && (
                        <Text style={{ color: "#c6a15b", fontSize: wp(3.2), fontWeight: "700" }}>Rp {s.price.toLocaleString("id-ID")}</Text>
                      )}
                    </View>
                  ))}
                </View>
              )}

              <Text style={{ color: "#c6a15b", fontSize: wp(3.6), fontWeight: "700", marginTop: hp(1), marginBottom: hp(1.2) }}>Photos</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
                {photos.map((p) => (
                  <View key={p.id} style={{ width: wp(20), height: wp(20), borderRadius: 12, overflow: "hidden" }}>
                    <Image source={{ uri: getPhotoPublicUrl(p.photo_path) }} style={{ width: "100%", height: "100%" }} resizeMode="cover" />
                    <TouchableOpacity
                      onPress={() => removePhoto(p)}
                      style={{ position: "absolute", top: 2, right: 2, backgroundColor: "rgba(0,0,0,0.6)", borderRadius: 10, width: 20, height: 20, alignItems: "center", justifyContent: "center" }}
                    >
                      <Text style={{ color: "#fff", fontSize: 11 }}>×</Text>
                    </TouchableOpacity>
                  </View>
                ))}
                <TouchableOpacity
                  onPress={pickPhoto}
                  style={{ width: wp(20), height: wp(20), borderRadius: 12, borderWidth: 1, borderColor: "#3a3a3a", backgroundColor: "#161616", alignItems: "center", justifyContent: "center" }}
                >
                  <PhotoIcon size={18} color="#c6a15b" />
                </TouchableOpacity>
              </View>
              {!photosLoading && photos.length === 0 && (
                <Text style={{ color: "#666", fontSize: wp(3.2), marginTop: 8 }}>Belum ada foto. Tap ikon di atas untuk menambah.</Text>
              )}

              <TouchableOpacity onPress={saveCoaching} disabled={saving} activeOpacity={0.9} style={{ marginTop: hp(3), backgroundColor: "#E7CA66", borderRadius: 999, paddingVertical: hp(1.8), alignItems: "center" }}>
                <Text style={{ color: "#111", fontWeight: "800" }}>{saving ? "Menyimpan..." : "Save"}</Text>
              </TouchableOpacity>
            </View>
          )}

          {activeTab === "social" && (
            <View>
              <Text style={{ color: "#888", fontSize: wp(3.2), marginBottom: hp(2), lineHeight: wp(5.6) }}>
                Tautkan akun media sosialmu — akan tampil di Coach Profile supaya customer bisa lihat konten latihanmu.
              </Text>
              <FieldRowInput label="Instagram" value={instagram} onChangeText={setInstagram} placeholder="@username" autoCapitalize="none" />
              <FieldRowInput label="TikTok" value={tiktok} onChangeText={setTiktok} placeholder="@username" autoCapitalize="none" />
              <FieldRowInput label="YouTube" value={youtube} onChangeText={setYoutube} placeholder="@channel" autoCapitalize="none" />

              <TouchableOpacity onPress={saveSocial} disabled={saving} activeOpacity={0.9} style={{ marginTop: hp(2), backgroundColor: "#E7CA66", borderRadius: 999, paddingVertical: hp(1.8), alignItems: "center" }}>
                <Text style={{ color: "#111", fontWeight: "800" }}>{saving ? "Menyimpan..." : "Save"}</Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      </LinearGradient>
    </KeyboardAvoidingView>
  );
}

function FieldRowInput({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  multiline,
  autoCapitalize,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  keyboardType?: any;
  multiline?: boolean;
  autoCapitalize?: any;
}) {
  return (
    <View style={{ marginBottom: hp(1.8) }}>
      <Text style={{ color: "#c6a15b", fontSize: wp(3.2), marginBottom: 4, fontWeight: "600" }}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#777"
        keyboardType={keyboardType}
        multiline={multiline}
        autoCapitalize={autoCapitalize}
        style={{
          color: "#fff",
          backgroundColor: "#161616",
          borderWidth: 1,
          borderColor: "#2a2a2a",
          borderRadius: 14,
          paddingHorizontal: 14,
          paddingVertical: 12,
          fontSize: wp(3.6),
          minHeight: multiline ? 90 : undefined,
          textAlignVertical: multiline ? "top" : "center",
        }}
      />
    </View>
  );
}
