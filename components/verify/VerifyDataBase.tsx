import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Dimensions,
  Platform,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Image,
  Modal,
} from "react-native";
import type { KeyboardTypeOptions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { FadeInDown, FadeIn, FadeOut } from "react-native-reanimated";
import { ArrowLeftIcon } from "react-native-heroicons/solid";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import DateTimePicker, {
  DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import { AnimatedContainer, useFadeSlide } from "@ui/Ani";
import { GradientButton } from "@ui/GradientButton";
import { useServerDraft, DraftShape } from "@lib/verify/useServerDraft";
import { useVerifyStore } from "@lib/verify/verify-store";
import { useTheme } from "@hooks/useTheme";
import { showAppAlert } from "@components/ui/AppAlert";

type Draft = DraftShape;

type Props = {
  backTo: string;
  scanIdTo: string;
  scanFaceTo: string;
  afterSubmitReplaceTo: string;
  purpose?: "customer" | "trainer";
  onSubmit: (payload: {
    draft: Draft;
    ktpPath: string;
    facePath: string;
  }) => Promise<void>;
  uploadEncryptedAsset: (
    localUri: string,
    kind: "ktp" | "face"
  ) => Promise<{ objectPath: string }>;
  router: any;
};

const FIELDS: Array<{
  label: string;
  field: keyof Draft;
  placeholder: string;
  keyboardType?: KeyboardTypeOptions;
}> = [
    {
      label: "Full Name",
      field: "name",
      placeholder: "Your full name",
      keyboardType: "default",
    },
    {
      label: "NIK",
      field: "nik",
      placeholder: "Enter your NIK (16 digits)",
      keyboardType: "number-pad",
    },
  ];

const INITIAL: Draft = {
  nik: "",
  name: "",
  age: "",
  birthDate: "",
  address: "",
  placeOfBirth: "",
  gender: "",
  rt: "",
  rw: "",
  village: "",
  city: "",
  province: "",
  postalCode: "",
};

type Errors = {
  nik?: string;
  name?: string;
  age?: string;
  birthDate?: string;
  address?: string;
  placeOfBirth?: string;
  gender?: string;
  rt?: string;
  rw?: string;
  village?: string;
  city?: string;
  province?: string;
  postalCode?: string;
};

function calcAge(birthDate: string): string {
  const d = new Date(birthDate);
  if (isNaN(d.getTime())) return "";
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age--;
  return String(Math.max(age, 0));
}

function pad2(n: number) {
  return n < 10 ? `0${n}` : `${n}`;
}
function toYMD(d: Date) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}
function sanitizeNik(value: string) {
  const digitsOnly = value.replace(/\D/g, "");
  return digitsOnly.slice(0, 16);
}
function validateField(
  field: keyof Draft,
  value: string,
  all: Draft,
  purpose: "customer" | "trainer" = "customer"
) {
  switch (field) {
    case "nik":
      if (!value) return "NIK wajib diisi.";
      if (!/^\d{16}$/.test(value)) return "NIK harus 16 digit angka.";
      return;
    case "name":
      if (!value.trim()) return "Nama lengkap wajib diisi.";
      return;
    case "birthDate":
      if (!value.trim()) return "Tanggal lahir wajib diisi.";
      return;
    case "address":
      if (!value.trim()) return "Alamat wajib diisi.";
      return;
    case "placeOfBirth":
      if (purpose === "trainer" && !value.trim()) return "Tempat lahir wajib diisi.";
      return;
    case "gender":
      if (purpose === "trainer" && !value.trim()) return "Jenis kelamin wajib dipilih.";
      return;
    case "village":
      if (purpose === "trainer" && !value.trim()) return "Kelurahan/Desa wajib diisi.";
      return;
    case "city":
      if (purpose === "trainer" && !value.trim()) return "Kota/Kabupaten wajib diisi.";
      return;
    case "province":
      if (purpose === "trainer" && !value.trim()) return "Provinsi wajib diisi.";
      return;
    case "postalCode":
      if (purpose === "trainer" && !value.trim()) return "Kode pos wajib diisi.";
      return;
    default:
      return;
  }
}
function validateAll(draft: Draft, purpose: "customer" | "trainer" = "customer"): Errors {
  const base: Errors = {
    nik: validateField("nik", draft.nik, draft, purpose),
    name: validateField("name", draft.name, draft, purpose),
    birthDate: validateField("birthDate", draft.birthDate, draft, purpose),
    address: validateField("address", draft.address, draft, purpose),
  };
  if (purpose === "trainer") {
    base.placeOfBirth = validateField("placeOfBirth", draft.placeOfBirth, draft, purpose);
    base.gender = validateField("gender", draft.gender, draft, purpose);
    base.village = validateField("village", draft.village, draft, purpose);
    base.city = validateField("city", draft.city, draft, purpose);
    base.province = validateField("province", draft.province, draft, purpose);
    base.postalCode = validateField("postalCode", draft.postalCode, draft, purpose);
  }
  return base;
}

export default function VerifyDataBase({
  backTo,
  scanIdTo,
  scanFaceTo,
  afterSubmitReplaceTo,
  purpose = "customer",
  onSubmit,
  uploadEncryptedAsset,
  router,
}: Props) {
  const { theme, colors } = useTheme();
  const isLight = theme === "light";
  const textClass = isLight ? "text-[#0a0a0a]" : "text-white";
  const subtextClass = isLight ? "text-gray-700" : "text-[#c9a84a]/90";
  const screenWidth = Dimensions.get("window").width;
  const isTablet = screenWidth > 768;
  const minDate = new Date(1900, 0, 1);
  const maxDate = new Date();
  const btn = useFadeSlide(120, 22, 420);

  // --- ambil state & actions dari store (reactive) ---
  const ktpUri = useVerifyStore((s) => s.ktpUri);
  const faceUri = useVerifyStore((s) => s.faceUri);
  const draftFromStore = useVerifyStore((s) => s.draft);
  const loadForCurrentUser = useVerifyStore((s) => s.loadForCurrentUser);
  const setDraftField = useVerifyStore((s) => s.setDraftField);
  const setDraft = useVerifyStore((s) => s.setDraft);
  const resetStore = useVerifyStore((s) => s.reset);

  // local UI state
  const [form, setForm] = useState<Draft>(INITIAL);
  const [errors, setErrors] = useState<Errors>({});
  const [showDobPicker, setShowDobPicker] = useState(false);
  const [dob, setDob] = useState<Date | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const hasUserEditedRef = useRef(false);
  const markUserEdited = () => {
    if (!hasUserEditedRef.current) {
      hasUserEditedRef.current = true;
    }
  };

  // load slice user aktif dari persist
  useEffect(() => {
    loadForCurrentUser();
  }, [loadForCurrentUser]);

  // sinkronkan form lokal dengan draft dari store
  useEffect(() => {
    // hanya sync dari store kalau user BELUM mulai ngedit
    if (!hasUserEditedRef.current) {
      setForm(draftFromStore || INITIAL);
    }
  }, [draftFromStore]);

  // server draft (Supabase)
  const readLocal = async (): Promise<Draft> => draftFromStore || INITIAL;
  const writeLocal = async (draft: Draft) => {
    await setDraft(draft);
    // jangan override input user yang sudah jalan
    if (!hasUserEditedRef.current) {
      setForm(draft);
    }
  };

  const { save, saveNow } = useServerDraft({
    purpose,
    initial: INITIAL,
    onLocalLoad: (d) => {
      // hanya setForm dari server sebelum user mengedit
      if (!hasUserEditedRef.current) {
        setForm(d);
      }
    },
    readLocal,
    writeLocal,
  });

  // input handler
  const handleInput = (field: keyof Draft, raw: string) => {
    markUserEdited();

    let value = raw;
    if (field === "nik") value = sanitizeNik(raw);

    const next: Draft = { ...form, [field]: value };
    setForm(next);
    setDraftField(field, value);

    setErrors((prev) => ({
      ...prev,
      [field]: validateField(field, value, next, purpose),
    }));

    save(next);
  };


  // DOB picker
  function openDobPicker() {
    if (form.birthDate) {
      const [y, m, d] = form.birthDate.split("-").map(Number);
      const preset = new Date(y, (m || 1) - 1, d || 1);
      if (!isNaN(preset.getTime())) setDob(preset);
    }
    setShowDobPicker(true);
  }

  function onChangeDob(_e: DateTimePickerEvent, selected?: Date) {
    if (Platform.OS === "android") setShowDobPicker(false);
    if (!selected) return;
    setDob(selected);
    const v = toYMD(selected);
    const next: Draft = { ...form, birthDate: v };
    setForm(next);
    setDraftField("birthDate", v);
    setErrors((prev) => ({
      ...prev,
      birthDate: validateField("birthDate", v, next),
    }));
    save(next);
  }

  // Back tanpa reset
  const handleBack = async () => {
    await saveNow();
    router.replace(backTo);
  };

  // Submit
  const submitVerification = async () => {
    try {
      setSubmitting(true);

      // 1. Validasi final form
      const finalErrors = validateAll(form, purpose);
      setErrors(finalErrors);
      if (Object.values(finalErrors).some(Boolean)) {
        throw new Error("Periksa kembali data yang wajib diisi.");
      }

      // 2. Ambil URI terbaru dari store (reactive)
      if (!ktpUri) throw new Error("Foto KTP belum diambil.");
      if (!faceUri) throw new Error("Foto wajah belum diambil.");

      // 3. Upload terenkripsi
      const [ktpRes, faceRes] = await Promise.all([
        uploadEncryptedAsset(ktpUri, "ktp"),
        uploadEncryptedAsset(faceUri, "face"),
      ]);

      if (!ktpRes?.objectPath) {
        throw new Error("Gagal mengunggah foto KTP. Silakan coba lagi.");
      }
      if (!faceRes?.objectPath) {
        throw new Error("Gagal mengunggah foto wajah. Silakan coba lagi.");
      }

      const payloadDraft: Draft = {
        nik: form.nik.trim(),
        name: form.name.trim(),
        age: calcAge(form.birthDate.trim()),
        birthDate: form.birthDate.trim(),
        address: form.address.trim(),
        placeOfBirth: form.placeOfBirth.trim(),
        gender: form.gender.trim(),
        rt: form.rt.trim(),
        rw: form.rw.trim(),
        village: form.village.trim(),
        city: form.city.trim(),
        province: form.province.trim(),
        postalCode: form.postalCode.trim(),
      };

      // 4. Kirim ke parent
      await onSubmit({
        draft: payloadDraft,
        ktpPath: ktpRes.objectPath,
        facePath: faceRes.objectPath,
      });

      // 5. Reset lokal & navigate
      await resetStore();
      showAppAlert({ type: "success", title: "Berhasil", message: "Data verifikasi terkirim. Status: PENDING." });
      router.replace(afterSubmitReplaceTo);
    } catch (e: any) {
      logErrorToServer({
        error: e,
        tag: "VerifyDatabase:submitVerification(verifySubmit)"
      })
      showAppAlert({ type: "error", title: "Gagal", message: e?.message ?? "Gagal mengirim verifikasi." });
    } finally {
      setSubmitting(false);
    }
  };


  // ---------- UI ----------
  return (
    <SafeAreaView
      className="flex-1"
      style={{ paddingTop: Platform.OS === "android" ? hp(2) : 0 }}
    >
      <LinearGradient
        colors={colors.gradient}
        style={{ ...StyleSheet.absoluteFillObject }}
      />

      {/* Header */}
      <View
        className="absolute top-2 left-0 right-0 flex-row justify-between items-center"
        style={{
          paddingHorizontal: wp(6),
          paddingTop: hp(6),
          zIndex: 10,
        }}
      >
        <TouchableOpacity
          activeOpacity={0.8}
          className="rounded-full border"
          style={{ padding: wp(2.5), backgroundColor: colors.iconSurface, borderColor: colors.border }}
          onPress={handleBack}
        >
          <ArrowLeftIcon size={wp(5)} color="#D6B24E" />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingBottom: hp(10),
          paddingHorizontal: wp(isTablet ? 10 : 5),
          marginTop: hp(6),
        }}
      >
        {/* Title */}
        <Animated.View
          entering={FadeInDown.delay(200).springify()}
          className="mt-8"
        >
          <Text
            className="text-[#f2d58a] font-bold tracking-wide"
            style={{ fontSize: isTablet ? wp(2.5) : wp(6) }}
          >
            Verify Your Identity
          </Text>
          <Text
            className={`${subtextClass} mt-3 leading-6`}
            style={{ fontSize: isTablet ? wp(1.8) : wp(4) }}
          >
            Complete your data as stated on your ID card. Accuracy ensures
            smooth verification.
          </Text>
        </Animated.View>

        {/* Form */}
        <Animated.View
          entering={FadeInDown.delay(300).springify()}
          className="mt-10 space-y-5"
        >
          {FIELDS.map((item) => (
            <View key={item.field}>
              <Text
                className="text-[#c9a84a] mb-2 ml-1"
                style={{ fontSize: isTablet ? wp(1.6) : wp(4) }}
              >
                {item.label}
              </Text>
              <View className="border rounded-2xl px-4 py-3 mb-1" style={{ backgroundColor: colors.input, borderColor: colors.border }}>
                <TextInput
                  value={(form as any)[item.field]}
                  onChangeText={(v) => handleInput(item.field, v)}
                  placeholder={item.placeholder}
                  placeholderTextColor={colors.placeholder}
                  className={textClass}
                  style={{ fontSize: isTablet ? wp(1.8) : wp(4), color: colors.text }}
                  keyboardType={item.keyboardType}
                />
              </View>
              {errors[item.field] && (
                <Text
                  style={{
                    color: "#f97373",
                    fontSize: isTablet ? wp(1.4) : 12,
                    marginLeft: 4,
                  }}
                >
                  {errors[item.field]}
                </Text>
              )}
            </View>
          ))}

          {/* Place of Birth (trainer only, Figma order: before DOB) */}
          {purpose === "trainer" && (
            <View className="mb-4">
              <Text className="text-[#c9a84a] mb-2 ml-1" style={{ fontSize: isTablet ? wp(1.6) : wp(4) }}>
                Place of Birth
              </Text>
              <View className="border rounded-2xl px-4 py-3 mb-1" style={{ backgroundColor: colors.input, borderColor: colors.border }}>
                <TextInput
                  value={form.placeOfBirth}
                  onChangeText={(v) => handleInput("placeOfBirth", v)}
                  placeholder="City of birth"
                  placeholderTextColor={colors.placeholder}
                  className={textClass}
                  style={{ fontSize: isTablet ? wp(1.8) : wp(4), color: colors.text }}
                />
              </View>
              {errors.placeOfBirth && (
                <Text style={{ color: "#f97373", fontSize: isTablet ? wp(1.4) : 12, marginLeft: 4 }}>
                  {errors.placeOfBirth}
                </Text>
              )}
            </View>
          )}

          {/* Date of Birth */}
          <View className="mb-4">
            <Text
              className="text-[#c9a84a] mb-2 ml-1"
              style={{ fontSize: isTablet ? wp(1.6) : wp(4) }}
            >
              Date of Birth
            </Text>
            <TouchableOpacity
              activeOpacity={0.9}
              onPress={openDobPicker}
              className="flex-row items-center justify-between border rounded-2xl px-4 py-3 mb-1"
              style={{ backgroundColor: colors.input, borderColor: colors.border }}
            >
              <Text
                className={textClass}
                style={{ fontSize: isTablet ? wp(1.8) : wp(4) }}
              >
                {form.birthDate || "YYYY-MM-DD"}
              </Text>
              <Ionicons name="calendar-outline" size={20} color="#c9a84a" />
            </TouchableOpacity>
            {errors.birthDate && (
              <Text
                style={{
                  color: "#f97373",
                  fontSize: isTablet ? wp(1.4) : 12,
                  marginLeft: 4,
                }}
              >
                {errors.birthDate}
              </Text>
            )}
          </View>

          {/* Gender (trainer only) */}
          {purpose === "trainer" && (
            <View className="mb-4">
              <Text className="text-[#c9a84a] mb-2 ml-1" style={{ fontSize: isTablet ? wp(1.6) : wp(4) }}>
                Gender
              </Text>
              <View className="flex-row gap-3">
                {(["Male", "Female"] as const).map((g) => {
                  const selected = form.gender === g;
                  return (
                    <TouchableOpacity
                      key={g}
                      activeOpacity={0.85}
                      onPress={() => handleInput("gender", g)}
                      className="flex-1 flex-row items-center justify-center border rounded-2xl py-3"
                      style={{
                        backgroundColor: selected ? "rgba(214,178,78,0.15)" : colors.input,
                        borderColor: selected ? "#D6B24E" : colors.border,
                      }}
                    >
                      <Text style={{ color: selected ? "#D6B24E" : colors.text, fontSize: isTablet ? wp(1.8) : wp(4), fontWeight: "600" }}>
                        {g === "Male" ? "♂ MALE" : "♀ FEMALE"}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              {errors.gender && (
                <Text style={{ color: "#f97373", fontSize: isTablet ? wp(1.4) : 12, marginLeft: 4, marginTop: 4 }}>
                  {errors.gender}
                </Text>
              )}
            </View>
          )}

          {/* Address */}
          <View>
            <Text
              className="text-[#c9a84a] mb-3 ml-1"
              style={{ fontSize: isTablet ? wp(1.6) : wp(4) }}
            >
              {purpose === "trainer" ? "Street Address" : "Address"}
            </Text>
            <View className="border rounded-2xl px-4 py-3 mb-1" style={{ backgroundColor: colors.input, borderColor: colors.border }}>
              <TextInput
                value={form.address}
                onChangeText={(v) => handleInput("address", v)}
                placeholder="Your address"
                placeholderTextColor={colors.placeholder}
                className={textClass}
                style={{ fontSize: isTablet ? wp(1.8) : wp(4), color: colors.text }}
                multiline
              />
            </View>
            {errors.address && (
              <Text
                style={{
                  color: "#f97373",
                  fontSize: isTablet ? wp(1.4) : 12,
                  marginLeft: 4,
                }}
              >
                {errors.address}
              </Text>
            )}
          </View>

          {/* Trainer-only address detail (Figma: RT/RW, Village, City, Province, Postal Code) */}
          {purpose === "trainer" && (
            <>
              <View className="flex-row gap-3 mt-4">
                <View className="flex-1">
                  <Text className="text-[#c9a84a] mb-2 ml-1" style={{ fontSize: isTablet ? wp(1.6) : wp(4) }}>RT</Text>
                  <View className="border rounded-2xl px-4 py-3 mb-1" style={{ backgroundColor: colors.input, borderColor: colors.border }}>
                    <TextInput
                      value={form.rt}
                      onChangeText={(v) => handleInput("rt", v)}
                      placeholder="005"
                      placeholderTextColor={colors.placeholder}
                      className={textClass}
                      style={{ fontSize: isTablet ? wp(1.8) : wp(4), color: colors.text }}
                      keyboardType="number-pad"
                    />
                  </View>
                </View>
                <View className="flex-1">
                  <Text className="text-[#c9a84a] mb-2 ml-1" style={{ fontSize: isTablet ? wp(1.6) : wp(4) }}>RW</Text>
                  <View className="border rounded-2xl px-4 py-3 mb-1" style={{ backgroundColor: colors.input, borderColor: colors.border }}>
                    <TextInput
                      value={form.rw}
                      onChangeText={(v) => handleInput("rw", v)}
                      placeholder="003"
                      placeholderTextColor={colors.placeholder}
                      className={textClass}
                      style={{ fontSize: isTablet ? wp(1.8) : wp(4), color: colors.text }}
                      keyboardType="number-pad"
                    />
                  </View>
                </View>
              </View>

              {(
                [
                  { field: "village" as const, label: "Village", placeholder: "Kelurahan/Desa" },
                  { field: "city" as const, label: "City", placeholder: "City/Regency" },
                  { field: "province" as const, label: "Province", placeholder: "Province" },
                  { field: "postalCode" as const, label: "Postal Code", placeholder: "Postal code" },
                ]
              ).map((f) => (
                <View className="mt-4" key={f.field}>
                  <Text className="text-[#c9a84a] mb-2 ml-1" style={{ fontSize: isTablet ? wp(1.6) : wp(4) }}>{f.label}</Text>
                  <View className="border rounded-2xl px-4 py-3 mb-1" style={{ backgroundColor: colors.input, borderColor: colors.border }}>
                    <TextInput
                      value={(form as any)[f.field]}
                      onChangeText={(v) => handleInput(f.field, v)}
                      placeholder={f.placeholder}
                      placeholderTextColor={colors.placeholder}
                      className={textClass}
                      style={{ fontSize: isTablet ? wp(1.8) : wp(4), color: colors.text }}
                      keyboardType={f.field === "postalCode" ? "number-pad" : "default"}
                    />
                  </View>
                  {(errors as any)[f.field] && (
                    <Text style={{ color: "#f97373", fontSize: isTablet ? wp(1.4) : 12, marginLeft: 4 }}>
                      {(errors as any)[f.field]}
                    </Text>
                  )}
                </View>
              ))}
            </>
          )}
        </Animated.View>

        {/* Scan buttons */}
        <Animated.View
          entering={FadeInDown.delay(400).springify()}
          className="flex-row justify-between mt-8 space-x-3 gap-2"
        >
          <TouchableOpacity
            onPress={() => router.push(scanIdTo)}
            className="flex-1 border rounded-2xl px-5 py-4 flex-row justify-between items-center"
            style={{
              paddingVertical: isTablet ? hp(2.2) : hp(1.5),
              paddingHorizontal: isTablet ? wp(2) : wp(4),
              backgroundColor: colors.surface,
              borderColor: colors.border,
            }}
          >
            <View className="flex-row items-center space-x-3">
              <Ionicons
                name="scan"
                size={wp(isTablet ? 1.8 : 5)}
                color="#d6b25e"
              />
              <Text
                className={`${textClass} font-medium ml-2`}
                style={{ fontSize: isTablet ? wp(1.6) : wp(4) }}
              >
                Scan Your ID
              </Text>
            </View>
            {!!ktpUri && (
              <Animated.View entering={FadeIn} exiting={FadeOut}>
                <Ionicons
                  name="checkmark-circle"
                  size={wp(isTablet ? 2 : 6)}
                  color="#22c55e"
                />
              </Animated.View>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => router.push(scanFaceTo)}
            className="flex-1 border rounded-2xl px-5 py-4 flex-row justify-between items-center"
            style={{
              paddingVertical: isTablet ? hp(2.2) : hp(1.5),
              paddingHorizontal: isTablet ? wp(2) : wp(4),
              backgroundColor: colors.surface,
              borderColor: colors.border,
            }}
          >
            <View className="flex-row items-center space-x-3">
              <Ionicons
                name="camera"
                size={wp(isTablet ? 1.8 : 5)}
                color="#d6b25e"
              />
              <Text
                className={`${textClass} font-medium ml-2`}
                style={{ fontSize: isTablet ? wp(1.6) : wp(4) }}
              >
                Scan Face
              </Text>
            </View>
            {!!faceUri && (
              <Animated.View entering={FadeIn} exiting={FadeOut}>
                <Ionicons
                  name="checkmark-circle"
                  size={wp(isTablet ? 2 : 6)}
                  color="#22c55e"
                />
              </Animated.View>
            )}
          </TouchableOpacity>
        </Animated.View>

        {/* Preview */}
        {(ktpUri || faceUri) && (
          <Animated.View
            entering={FadeInDown.delay(450).springify()}
            className="mt-8"
          >
            <Text
              className="text-[#e4c46c] font-semibold mb-3"
              style={{ fontSize: isTablet ? wp(1.8) : wp(4) }}
            >
              Preview
            </Text>
            <View
              style={{
                flexDirection: isTablet ? "row" : "column",
                gap: 12,
              }}
            >
              {ktpUri && (
                <TouchableOpacity
                  activeOpacity={0.9}
                  onPress={() => router.push(scanIdTo)}
                  style={{
                    flex: 1,
                    backgroundColor: colors.surface,
                    borderWidth: 1,
                    borderColor: colors.border,
                    borderRadius: 16,
                    overflow: "hidden",
                  }}
                >
                  <Image
                    source={{ uri: ktpUri }}
                    style={{
                      width: "100%",
                      height: isTablet ? wp(20) : wp(55),
                    }}
                    resizeMode="cover"
                  />
                  <View style={{ padding: 10 }}>
                    <Text className="text-[#c9a84a] font-medium">KTP</Text>
                    <Text className={`${subtextClass} text-xs`}>
                      Tap to retake
                    </Text>
                  </View>
                </TouchableOpacity>
              )}
              {faceUri && (
                <TouchableOpacity
                  activeOpacity={0.9}
                  onPress={() => router.push(scanFaceTo)}
                  style={{
                    flex: 1,
                    backgroundColor: colors.surface,
                    borderWidth: 1,
                    borderColor: colors.border,
                    borderRadius: 16,
                    overflow: "hidden",
                  }}
                >
                  <Image
                    source={{ uri: faceUri }}
                    style={{
                      width: "100%",
                      height: isTablet ? wp(20) : wp(55),
                    }}
                    resizeMode="cover"
                  />
                  <View style={{ padding: 10 }}>
                    <Text className="text-[#c9a84a] font-medium">Face</Text>
                    <Text className={`${subtextClass} text-xs`}>
                      Tap to retake
                    </Text>
                  </View>
                </TouchableOpacity>
              )}
            </View>
          </Animated.View>
        )}

        {/* Info & Submit */}
        <Animated.View
          entering={FadeInDown.delay(500).springify()}
          className="mt-10"
        >
          <View className="border rounded-2xl p-5" style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
            <Text
              className="text-[#e4c46c] font-semibold mb-1"
              style={{ fontSize: isTablet ? wp(1.8) : wp(4) }}
            >
              ⚠️ Important Information
            </Text>
            <Text
              className={`${isLight ? "text-gray-700" : "text-gray-300"} text-sm leading-6`}
              style={{
                fontSize: isTablet ? wp(1.6) : wp(3.6),
              }}
            >
              Your data is encrypted and used solely for verification purposes.
            </Text>
          </View>
        </Animated.View>

        {submitting && (
          <View
            style={{
              ...StyleSheet.absoluteFillObject,
              backgroundColor: "rgba(0,0,0,0.35)",
              justifyContent: "center",
              alignItems: "center",
              zIndex: 50,
            }}
          >
            <ActivityIndicator size="large" color="#fff" />
            <Text style={{ color: "#fff", marginTop: 8 }}>
              Uploading & encrypting…
            </Text>
          </View>
        )}

        <View
          pointerEvents="box-none"
          style={{ width: wp(isTablet ? "40%" : "80%") }}
          className="py-6 rounded-full mt-12 ml-5"
        >
          <AnimatedContainer style={btn}>
            <GradientButton
              title="Submit Verification"
              onPress={submitVerification}
              disabled={submitting}
            />
          </AnimatedContainer>
        </View>
      </ScrollView>

      {/* iOS inline modal untuk picker */}
      {Platform.OS === "ios" && showDobPicker && (
        <Modal
          transparent
          animationType="fade"
          onRequestClose={() => setShowDobPicker(false)}
        >
          <View
            style={{
              flex: 1,
              backgroundColor: "rgba(0,0,0,0.5)",
              justifyContent: "flex-end",
            }}
          >
            <View
              style={{
                backgroundColor: colors.surface,
                padding: 12,
                borderTopLeftRadius: 16,
                borderTopRightRadius: 16,
              }}
            >
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 8,
                }}
              >
                <Text
                  style={{
                    color: "#e4c46c",
                    fontWeight: "600",
                    fontSize: 16,
                  }}
                >
                  Select Date
                </Text>
                <TouchableOpacity
                  onPress={() => setShowDobPicker(false)}
                >
                  <Text
                    style={{
                      color: "#C79B44",
                      fontWeight: "700",
                    }}
                  >
                    Done
                  </Text>
                </TouchableOpacity>
              </View>
              <DateTimePicker
                value={dob ?? new Date(2000, 0, 1)}
                mode="date"
                display="spinner"
                onChange={onChangeDob}
                minimumDate={minDate}
                maximumDate={maxDate}
                themeVariant={isLight ? "light" : "dark"}
                textColor={colors.text as any}
              />
            </View>
          </View>
        </Modal>
      )}

      {/* Android dialog picker */}
      {Platform.OS === "android" && showDobPicker && (
        <DateTimePicker
          value={dob ?? new Date(2000, 0, 1)}
          mode="date"
          display="default"
          onChange={onChangeDob}
          minimumDate={minDate}
          maximumDate={maxDate}
        />
      )}
    </SafeAreaView>
  );
}
