// app/customer/profile/edit.tsx — Figma_Customer/Profile/Profile Setting(.png/-1.png)
// Pola sama dengan Profile Setting trainer: baris display label/value + pencil,
// tap pencil membuka bottom-sheet 1 field (EditFieldModal shared). BUKAN form
// panjang dengan tombol SAVE besar seperti EditProfileForm lama (sudah dihapus).
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  KeyboardAvoidingView,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";

import HeaderActions, { useHeaderContentTop } from "@ui/BackChatHeader";
import EditFieldModal from "@ui/EditFieldModal";
import { showAppAlert } from "@ui/AppAlert";
import { useProfile } from "@hooks/useProfile";
import { updateProfile, uploadAvatar } from "@lib/profile";
import { setCachedProfile } from "@lib/profile-cache";
import { supabase } from "@lib/supabase";
import { logErrorToServer } from "@lib/errorLogger";
import { validateFaceCapture } from "@lib/verify/faceScanValidation";
import { toLocalDateString } from "@lib/toLocalDateString";
import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import { EditIcon } from "@lib/icons";

const DEFAULT_AVATAR = "https://i.pravatar.cc/300?img=15";
const H_PAD = cw(4.3);

/** Baris flat: label kecil abu di atas, value putih di bawah, pencil di kanan. */
function DisplayRow({ label, value }: { label: string; value?: string | null }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={{ fontFamily: F.body, color: C.textSecondary, fontSize: cw(3.2), marginBottom: cw(1) }}>
        {label}
      </Text>
      <Text style={{ fontFamily: F.body, color: C.textPrimary, fontSize: cw(4) }}>{value || "-"}</Text>
    </View>
  );
}

function Row({
  children,
  onEdit,
}: {
  children: React.ReactNode;
  onEdit: () => void;
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "flex-start",
        justifyContent: "space-between",
        marginBottom: hp("2.6%"),
      }}
    >
      <View style={{ flex: 1, flexDirection: "row", gap: cw(4) }}>{children}</View>
      <TouchableOpacity onPress={onEdit} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }} style={{ paddingTop: cw(3) }}>
        <EditIcon size={cw(4.6)} color={C.primary} />
      </TouchableOpacity>
    </View>
  );
}

type TextField = "name" | "phone";

export default function CustomerProfileSetting() {
  const headerTop = useHeaderContentTop();
  const insets = useSafeAreaInsets();
  const { user, profile, loading, refresh } = useProfile();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [gender, setGender] = useState<string | null>(null);
  const [birthDate, setBirthDate] = useState<string | null>(null);
  const [height, setHeight] = useState<string>("");
  const [weight, setWeight] = useState<string>("");
  const [avatarUrl, setAvatarUrl] = useState<string>(DEFAULT_AVATAR);

  const [saving, setSaving] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [editModal, setEditModal] = useState<{ field: TextField; label: string; value: string } | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [bodyModal, setBodyModal] = useState(false);

  useEffect(() => {
    if (loading) return;
    const p = profile as any;
    setName(p?.full_name ?? "");
    setPhone(p?.phone ?? "");
    setGender(p?.gender ?? null);
    setHeight(p?.height != null ? String(p.height) : "");
    setWeight(p?.weight != null ? String(p.weight) : "");
    setAvatarUrl(p?.avatar_url || DEFAULT_AVATAR);
  }, [loading, profile]);

  // birth_date tidak ikut di-select oleh getProfile(), jadi dibaca terpisah.
  const loadBirthDate = useCallback(async () => {
    if (!user?.id) return;
    const { data, error } = await supabase.from("profiles").select("birth_date").eq("id", user.id).maybeSingle();
    if (error) {
      logErrorToServer({ error, tag: "CustomerProfileSetting:loadBirthDate" });
      return;
    }
    setBirthDate(data?.birth_date ?? null);
  }, [user?.id]);

  useEffect(() => {
    void loadBirthDate();
  }, [loadBirthDate]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([refresh(), loadBirthDate()]);
    setRefreshing(false);
  }, [refresh, loadBirthDate]);

  const save = useCallback(
    async (patch: Record<string, any>) => {
      if (!user?.id) return;
      setSaving(true);
      try {
        await updateProfile(user.id, patch as any);
        await setCachedProfile({ id: user.id, ...patch, updatedAt: Date.now() } as any);
        await refresh();
      } catch (e: any) {
        logErrorToServer({ error: e, tag: "CustomerProfileSetting:save" });
        showAppAlert({ type: "error", title: "Gagal", message: e?.message ?? "Tidak dapat menyimpan profil." });
      } finally {
        setSaving(false);
      }
    },
    [user?.id, refresh]
  );

  const submitEditModal = async (value: string) => {
    if (!editModal) return;
    const trimmed = value.trim();
    if (editModal.field === "name") {
      if (!trimmed) {
        showAppAlert({ type: "warning", title: "Nama kosong", message: "Nama lengkap tidak boleh kosong." });
        return;
      }
      setName(trimmed);
      await save({ full_name: trimmed });
    } else {
      setPhone(trimmed);
      await save({ phone: trimmed || null });
    }
    setEditModal(null);
  };

  const pickGender = () => {
    showAppAlert({
      type: "info",
      title: "Gender",
      actions: [
        { label: "Male", onPress: () => { setGender("male"); void save({ gender: "male" }); } },
        { label: "Female", onPress: () => { setGender("female"); void save({ gender: "female" }); } },
        { label: "Batal", style: "cancel" },
      ],
    });
  };

  const doPickAvatar = async (source: "camera" | "library") => {
    if (!user?.id) return;
    const perm =
      source === "camera"
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (perm.status !== "granted") {
      showAppAlert({
        type: "error",
        title: "Izin Ditolak",
        message: source === "camera" ? "Izin akses kamera ditolak." : "Izin akses galeri ditolak.",
      });
      return;
    }
    const opts = { allowsEditing: true, aspect: [1, 1] as [number, number], quality: 0.85 };
    const result =
      source === "camera"
        ? await ImagePicker.launchCameraAsync(opts)
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], ...opts });
    if (result.canceled || !result.assets?.[0]?.uri) return;

    setAvatarBusy(true);
    try {
      const manip = await ImageManipulator.manipulateAsync(
        result.assets[0].uri,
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
      const uploaded = await uploadAvatar(user.id, manip.uri, { useSignedUrl: false });
      const busted = `${uploaded}${uploaded.includes("?") ? "&" : "?"}v=${Date.now()}`;
      setAvatarUrl(busted);
      await save({ avatar_url: busted });
    } catch (e: any) {
      logErrorToServer({ error: e, tag: "CustomerProfileSetting:pickAvatar" });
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

  const birthDisplay = birthDate
    ? new Date(birthDate).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })
    : null;
  const genderDisplay = gender === "male" ? "Male" : gender === "female" ? "Female" : null;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <HeaderActions backTo="back" title="Profile Setting" hideChat forceDark />

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: H_PAD, paddingTop: headerTop, paddingBottom: hp("8%") }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} colors={[C.primary]} />
        }
      >
        {/* Avatar + pencil (Figma: avatar rata kiri, pencil rata kanan) */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: hp("3%"),
          }}
        >
          <TouchableOpacity activeOpacity={0.85} onPress={pickAvatar} disabled={avatarBusy}>
            {avatarBusy ? (
              <View
                style={{
                  width: cw(22),
                  height: cw(22),
                  borderRadius: cw(11),
                  backgroundColor: C.surface,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <ActivityIndicator size="small" color={C.primary} />
              </View>
            ) : (
              <Image
                key={avatarUrl}
                source={{ uri: avatarUrl }}
                style={{ width: cw(22), height: cw(22), borderRadius: cw(11), backgroundColor: C.surface }}
              />
            )}
          </TouchableOpacity>
          <TouchableOpacity
            onPress={pickAvatar}
            disabled={avatarBusy}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <EditIcon size={cw(4.6)} color={C.primary} />
          </TouchableOpacity>
        </View>

        <Row onEdit={() => setEditModal({ field: "name", label: "Full Name", value: name })}>
          <DisplayRow label="Full Name" value={name} />
        </Row>

        <Row
          onEdit={() =>
            showAppAlert({
              type: "info",
              title: "Email Address",
              message: "Email login tidak dapat diubah di sini. Hubungi support untuk mengganti email akun.",
            })
          }
        >
          <DisplayRow label="Email Address" value={user?.email ?? "-"} />
        </Row>

        <Row onEdit={() => setEditModal({ field: "phone", label: "Phone Number", value: phone })}>
          <DisplayRow label="Phone Number" value={phone} />
        </Row>

        <Row onEdit={() => setShowDatePicker(true)}>
          <DisplayRow label="Birthdate" value={birthDisplay} />
        </Row>

        <Row onEdit={pickGender}>
          <DisplayRow label="Gender" value={genderDisplay} />
        </Row>

        {/* Figma: Height & Weight satu baris, satu pencil untuk keduanya */}
        <Row onEdit={() => setBodyModal(true)}>
          <DisplayRow label="Height" value={height ? `${height} cm` : null} />
          <DisplayRow label="Weight" value={weight ? `${weight} kg` : null} />
        </Row>

        {saving ? <ActivityIndicator color={C.primary} style={{ marginTop: hp("2%") }} /> : null}
      </ScrollView>

      <EditFieldModal
        visible={!!editModal}
        label={editModal?.label ?? ""}
        initialValue={editModal?.value ?? ""}
        keyboardType={editModal?.field === "phone" ? "phone-pad" : "default"}
        saving={saving}
        onCancel={() => setEditModal(null)}
        onSave={submitEditModal}
      />

      {showDatePicker ? (
        <DateTimePicker
          value={birthDate ? new Date(birthDate) : new Date(new Date().getFullYear() - 20, 0, 1)}
          mode="date"
          maximumDate={new Date()}
          display={Platform.OS === "ios" ? "spinner" : "default"}
          onChange={(event, date) => {
            setShowDatePicker(false);
            if (event.type === "dismissed" || !date) return;
            // toLocalDateString: hindari geser 1 hari akibat toISOString() di WIB.
            const iso = toLocalDateString(date);
            setBirthDate(iso);
            void save({ birth_date: iso });
          }}
        />
      ) : null}

      <BodyMeasureModal
        visible={bodyModal}
        height={height}
        weight={weight}
        saving={saving}
        insetBottom={insets.bottom}
        onCancel={() => setBodyModal(false)}
        onSave={async (h, w) => {
          setHeight(h);
          setWeight(w);
          await save({ height: h ? Number(h) : null, weight: w ? Number(w) : null });
          setBodyModal(false);
        }}
      />
    </View>
  );
}

/** Sheet 2 field — Height & Weight dibuka dari satu pencil (sesuai Figma). */
function BodyMeasureModal({
  visible,
  height,
  weight,
  saving,
  insetBottom,
  onCancel,
  onSave,
}: {
  visible: boolean;
  height: string;
  weight: string;
  saving: boolean;
  insetBottom: number;
  onCancel: () => void;
  onSave: (height: string, weight: string) => void;
}) {
  const [h, setH] = useState(height);
  const [w, setW] = useState(weight);

  useEffect(() => {
    if (visible) {
      setH(height);
      setW(weight);
    }
  }, [visible, height, weight]);

  const field = (
    label: string,
    value: string,
    onChange: (v: string) => void,
    suffix: string
  ) => (
    <View style={{ flex: 1 }}>
      <Text style={{ fontFamily: F.body, color: C.textPrimary, marginBottom: 8 }}>{label}</Text>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          backgroundColor: C.surfaceAlt,
          borderRadius: 12,
          paddingHorizontal: 14,
        }}
      >
        <TextInput
          value={value}
          onChangeText={(t) => onChange(t.replace(/[^0-9.]/g, ""))}
          keyboardType="number-pad"
          placeholder="0"
          placeholderTextColor={C.placeholder}
          style={{ flex: 1, paddingVertical: 14, color: C.textPrimary, fontFamily: F.body, fontSize: cw(3.8) }}
        />
        <Text style={{ color: C.textSecondary, fontFamily: F.body, fontSize: cw(3.8) }}>{suffix}</Text>
      </View>
    </View>
  );

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onCancel}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1, justifyContent: "flex-end" }}
      >
        <View
          style={{
            backgroundColor: C.bg,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            padding: wp(6),
            paddingBottom: insetBottom + hp(2),
          }}
        >
          <View style={{ flexDirection: "row", gap: cw(4), marginBottom: hp(2.5) }}>
            {field("Height", h, setH, "cm")}
            {field("Weight", w, setW, "kg")}
          </View>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <TouchableOpacity
              onPress={onCancel}
              style={{ flex: 1, borderWidth: 1, borderColor: C.primary, borderRadius: 12, paddingVertical: 14, alignItems: "center" }}
            >
              <Text style={{ color: C.primary, fontFamily: F.bodySemiBold }}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => onSave(h, w)}
              disabled={saving}
              style={{ flex: 1, backgroundColor: C.primary, borderRadius: 12, paddingVertical: 14, alignItems: "center", opacity: saving ? 0.7 : 1 }}
            >
              {saving ? <ActivityIndicator color={C.bg} /> : <Text style={{ color: C.bg, fontFamily: F.bodySemiBold }}>Save</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
