// components/verify/VerifyDataBase.tsx
import React, { useEffect, useMemo, useState } from "react";
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  Dimensions, Platform, StyleSheet, Alert, ActivityIndicator,
  Image, Modal
} from "react-native";
import type { KeyboardTypeOptions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { FadeInDown, FadeIn, FadeOut } from "react-native-reanimated";
import { ArrowLeftIcon } from "react-native-heroicons/solid";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import DateTimePicker, { DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { AnimatedContainer, useFadeSlide } from "@ui/Ani";
import { GradientButton } from "@ui/GradientButton";
import { supabase } from "@lib/supabase";
import { useServerDraft } from "@lib/verify/useServerDraft";

type Draft = { nik: string; name: string; age: string; birthDate: string; address: string; };

type Props = {
  // routing
  backTo: string;                                  // e.g. "/customer/profile/verifyData"
  scanIdTo: string;                                // e.g. "/customer/profile/verifyData/dataId/scanId"
  scanFaceTo: string;                              // e.g. "/customer/profile/verifyData/dataId/scanFace"
  afterSubmitReplaceTo: string;                    // after submit success

  // store
  getUris: () => { ktpUri?: string | null; faceUri?: string | null };
  resetStore: () => void;

  // server draft scope
  purpose?: "customer" | "trainer";

  // submit ke DB (beda tabel untuk trainer boleh diganti)
  onSubmit: (payload: {
    draft: Draft;
    ktpPath: string; // storage path hasil edge-function upload
    facePath: string;
  }) => Promise<void>;

  // fungsi upload terenkripsi (dipakai user)
  uploadEncryptedAsset: (localUri: string, kind: "ktp" | "face") => Promise<{ objectPath: string }>;

  // router instance (expo-router)
  router: any;
};

const FIELDS: Array<{ label: string; field: keyof Draft; placeholder: string; keyboardType?: KeyboardTypeOptions }> = [
  { label: "NIK",       field: "nik",  placeholder: "Enter your NIK",  keyboardType: "number-pad" },
  { label: "Full Name", field: "name", placeholder: "Your full name",  keyboardType: "default" },
];

function pad2(n: number) { return n < 10 ? `0${n}` : `${n}`; }
function toYMD(d: Date) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

const INITIAL: Draft = { nik: "", name: "", age: "", birthDate: "", address: "" };

export default function VerifyDataBase({
  backTo, scanIdTo, scanFaceTo, afterSubmitReplaceTo,
  getUris, resetStore, purpose = "customer",
  onSubmit, uploadEncryptedAsset, router,
}: Props) {
  const [form, setForm] = useState<Draft>(INITIAL);

  // ----- sinkronisasi server draft per-akun & per-purpose -----
  const readLocal = async (): Promise<Draft> => {
    // kalau kamu punya zustand per-akun: (useVerifyStore.getState() as any).getSliceForUid()
    // untuk contoh, balikkan form saat ini saja:
    return form;
  };
  const writeLocal = async (draft: Draft) => {
    setForm(draft);
    // kalau ada zustand: (useVerifyStore.getState() as any).setDraft(draft);
  };

  const { upsertServerDraft } = useServerDraft({
    purpose,
    initial: INITIAL,
    onLocalLoad: (d) => setForm(d),
    readLocal,
    writeLocal,
  });

  useEffect(() => {
    upsertServerDraft(form);
  }, [form.nik, form.name, form.age, form.birthDate, form.address]);

  // ---------- DatePicker State ----------
  const [showDobPicker, setShowDobPicker] = useState(false);
  const [dob, setDob] = useState<Date | null>(null);
  // -------------------------------------

  const [submitting, setSubmitting] = useState(false);
  const btn = useFadeSlide(120, 22, 420);
  const screenWidth = Dimensions.get("window").width;
  const isTablet = screenWidth > 768;

  const handleInput = (field: keyof Draft, value: string) => setForm((p) => ({ ...p, [field]: value }));

  function openDobPicker() {
    if (form.birthDate) {
      const parts = form.birthDate.split("-");
      if (parts.length === 3) {
        const y = Number(parts[0]); const m = Number(parts[1]) - 1; const dd = Number(parts[2]);
        const preset = new Date(y, m, dd);
        if (!isNaN(preset.getTime())) setDob(preset);
      }
    }
    setShowDobPicker(true);
  }
  function onChangeDob(_e: DateTimePickerEvent, selected?: Date) {
    if (Platform.OS === "android") setShowDobPicker(false);
    if (selected) {
      setDob(selected);
      setForm((prev) => ({ ...prev, birthDate: toYMD(selected) }));
    }
  }

  async function validate() {
    const { ktpUri, faceUri } = getUris();
    if (!form.nik.trim() || !form.name.trim() || !form.age.trim() || !form.birthDate.trim() || !form.address.trim()) {
      throw new Error("Lengkapi semua data (NIK, Nama, Umur, Tanggal Lahir, Alamat).");
    }
    if (!ktpUri) throw new Error("Foto KTP belum diambil.");
    if (!faceUri) throw new Error("Foto wajah belum diambil.");
  }

  async function submitVerification() {
    try {
      await validate();
      setSubmitting(true);

      const { ktpUri, faceUri } = getUris();
      const [ktpRes, faceRes] = await Promise.all([
        uploadEncryptedAsset(ktpUri!, "ktp"),
        uploadEncryptedAsset(faceUri!, "face"),
      ]);

      await onSubmit({
        draft: {
          nik: form.nik.trim(),
          name: form.name.trim(),
          age: form.age.trim(),
          birthDate: form.birthDate.trim(),
          address: form.address.trim(),
        },
        ktpPath: ktpRes.objectPath,
        facePath: faceRes.objectPath,
      });

      resetStore?.();
      Alert.alert("Berhasil", "Data verifikasi terkirim. Status: PENDING.");
      router.replace(afterSubmitReplaceTo);
    } catch (e: any) {
      Alert.alert("Gagal", e?.message ?? "Gagal mengirim verifikasi.");
    } finally {
      setSubmitting(false);
    }
  }

  const minDate = new Date(1900, 0, 1);
  const maxDate = new Date();

  return (
    <SafeAreaView className="flex-1 bg-[#0a0a0a]" style={{ paddingTop: Platform.OS === "android" ? hp(2) : 0 }}>
      <LinearGradient colors={["#000000", "#1A1A1A", "#0D0D0D"]} style={{ ...StyleSheet.absoluteFillObject }} />

      {/* Header */}
      <View className="absolute top-2 left-0 right-0 flex-row justify-between items-center" style={{ paddingHorizontal: wp(6), paddingTop: hp(6), zIndex: 10 }}>
        <TouchableOpacity activeOpacity={0.8} className="bg-[#1b1b1b]/80 rounded-full border border-[#D6B24E]/30" style={{ padding: wp(2.5) }} onPress={() => router.replace(backTo)}>
          <ArrowLeftIcon size={wp(5)} color="#D6B24E" />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: hp(10), paddingHorizontal: wp(isTablet ? 10 : 5), marginTop: hp(6) }}>
        {/* Title */}
        <Animated.View entering={FadeInDown.delay(200).springify()} className="mt-8">
          <Text className="text-[#f2d58a] font-bold tracking-wide" style={{ fontSize: isTablet ? wp(2.5) : wp(6) }}>
            Verify Your Identity
          </Text>
          <Text className="text-[#c9a84a]/90 mt-3 leading-6" style={{ fontSize: isTablet ? wp(1.8) : wp(4) }}>
            Complete your data as stated on your ID card. Accuracy ensures smooth verification.
          </Text>
        </Animated.View>

        {/* Form */}
        <Animated.View entering={FadeInDown.delay(300).springify()} className="mt-10 space-y-5">
          {FIELDS.map((item) => (
            <View key={item.field}>
              <Text className="text-[#c9a84a] mb-2 ml-1" style={{ fontSize: isTablet ? wp(1.6) : wp(4) }}>
                {item.label}
              </Text>
              <View className="bg-[#1a1a1a]/60 border border-[#a07c2d]/60 rounded-2xl px-4 py-3 mb-2">
                <TextInput
                  value={(form as any)[item.field]}
                  onChangeText={(v) => handleInput(item.field, v)}
                  placeholder={item.placeholder}
                  placeholderTextColor="#777"
                  className="text-white"
                  style={{ fontSize: isTablet ? wp(1.8) : wp(4) }}
                  keyboardType={item.keyboardType}
                />
              </View>
            </View>
          ))}

          {/* Age + Birth Date */}
          <View className="flex-row space-x-4 mb-4 gap-2 mt-2">
            <View className="flex-1">
              <Text className="text-[#c9a84a] mb-2 ml-1" style={{ fontSize: isTablet ? wp(1.6) : wp(4) }}>Age</Text>
              <View className="bg-[#1a1a1a]/60 border border-[#a07c2d]/60 rounded-2xl px-4 py-3">
                <TextInput
                  value={form.age}
                  onChangeText={(v) => handleInput("age", v)}
                  placeholder="Age"
                  placeholderTextColor="#777"
                  className="text-white"
                  style={{ fontSize: isTablet ? wp(1.8) : wp(4) }}
                  keyboardType="numeric"
                />
              </View>
            </View>

            <View className="flex-1">
              <Text className="text-[#c9a84a] mb-2 ml-1" style={{ fontSize: isTablet ? wp(1.6) : wp(4) }}>Date of Birth</Text>
              <TouchableOpacity
                activeOpacity={0.9}
                onPress={openDobPicker}
                className="flex-row items-center justify-between bg-[#1a1a1a]/60 border border-[#a07c2d]/60 rounded-2xl px-4 py-3"
              >
                <Text className="text-white" style={{ fontSize: isTablet ? wp(1.8) : wp(4) }}>
                  {form.birthDate || "YYYY-MM-DD"}
                </Text>
                <Ionicons name="calendar-outline" size={20} color="#c9a84a" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Address */}
          <View>
            <Text className="text-[#c9a84a] mb-3 ml-1" style={{ fontSize: isTablet ? wp(1.6) : wp(4) }}>Address</Text>
            <View className="bg-[#1a1a1a]/60 border border-[#a07c2d]/60 rounded-2xl px-4 py-3">
              <TextInput
                value={form.address}
                onChangeText={(v) => handleInput("address", v)}
                placeholder="Your address"
                placeholderTextColor="#777"
                className="text-white"
                style={{ fontSize: isTablet ? wp(1.8) : wp(4) }}
                multiline
              />
            </View>
          </View>
        </Animated.View>

        {/* Scan buttons */}
        <Animated.View entering={FadeInDown.delay(400).springify()} className="flex-row justify-between mt-8 space-x-3 gap-2">
          <TouchableOpacity
            onPress={() => router.push(scanIdTo)}
            className="flex-1 bg-[#131313] border border-[#a07c2d]/70 rounded-2xl px-5 py-4 flex-row justify-between items-center"
            style={{ paddingVertical: isTablet ? hp(2.2) : hp(1.5), paddingHorizontal: isTablet ? wp(2) : wp(4) }}
          >
            <View className="flex-row items-center space-x-3">
              <Ionicons name="scan" size={wp(isTablet ? 1.8 : 5)} color="#d6b25e" />
              <Text className="text-white font-medium ml-2" style={{ fontSize: isTablet ? wp(1.6) : wp(4) }}>
                Scan Your ID
              </Text>
            </View>
            {!!getUris().ktpUri && (
              <Animated.View entering={FadeIn} exiting={FadeOut}>
                <Ionicons name="checkmark-circle" size={wp(isTablet ? 2 : 6)} color="#22c55e" />
              </Animated.View>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => router.push(scanFaceTo)}
            className="flex-1 bg-[#131313] border border-[#a07c2d]/70 rounded-2xl px-5 py-4 flex-row justify-between items-center"
            style={{ paddingVertical: isTablet ? hp(2.2) : hp(1.5), paddingHorizontal: isTablet ? wp(2) : wp(4) }}
          >
            <View className="flex-row items-center space-x-3">
              <Ionicons name="camera" size={wp(isTablet ? 1.8 : 5)} color="#d6b25e" />
              <Text className="text-white font-medium ml-2" style={{ fontSize: isTablet ? wp(1.6) : wp(4) }}>
                Scan Face
              </Text>
            </View>
            {!!getUris().faceUri && (
              <Animated.View entering={FadeIn} exiting={FadeOut}>
                <Ionicons name="checkmark-circle" size={wp(isTablet ? 2 : 6)} color="#22c55e" />
              </Animated.View>
            )}
          </TouchableOpacity>
        </Animated.View>

        {/* Info & Submit */}
        <Animated.View entering={FadeInDown.delay(500).springify()} className="mt-10">
          <View className="border border-[#a07c2d]/50 rounded-2xl p-5 bg-[#141414]/70">
            <Text className="text-[#e4c46c] font-semibold mb-1" style={{ fontSize: isTablet ? wp(1.8) : wp(4) }}>
              ⚠️ Important Information
            </Text>
            <Text className="text-gray-300 text-sm leading-6" style={{ fontSize: isTablet ? wp(1.6) : wp(3.6) }}>
              Your data is encrypted and used solely for verification purposes.
            </Text>
          </View>
        </Animated.View>

        {submitting && (
          <View style={{
            ...StyleSheet.absoluteFillObject,
            backgroundColor: "rgba(0,0,0,0.35)",
            justifyContent: "center",
            alignItems: "center",
            zIndex: 50,
          }}>
            <ActivityIndicator size="large" color="#fff" />
            <Text style={{ color: "#fff", marginTop: 8 }}>Uploading & encrypting…</Text>
          </View>
        )}

        <View pointerEvents="box-none" style={{ width: wp(isTablet ? "40%" : "80%") }} className="py-6 rounded-full mt-12 ml-5">
          <AnimatedContainer style={btn}>
            <GradientButton title="Submit Verification" onPress={submitVerification} disabled={submitting}/>
          </AnimatedContainer>
        </View>
      </ScrollView>

      {/* iOS inline modal untuk picker */}
      {Platform.OS === "ios" && showDobPicker && (
        <Modal transparent animationType="fade" onRequestClose={() => setShowDobPicker(false)}>
          <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" }}>
            <View style={{ backgroundColor: "#111", padding: 12, borderTopLeftRadius: 16, borderTopRightRadius: 16 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <Text style={{ color: "#e4c46c", fontWeight: "600", fontSize: 16 }}>Select Date</Text>
                <TouchableOpacity onPress={() => setShowDobPicker(false)}>
                  <Text style={{ color: "#C79B44", fontWeight: "700" }}>Done</Text>
                </TouchableOpacity>
              </View>
              <DateTimePicker
                value={dob ?? new Date(2000, 0, 1)}
                mode="date"
                display="spinner"
                onChange={onChangeDob}
                minimumDate={minDate}
                maximumDate={maxDate}
                themeVariant="dark"
                textColor={"#fff" as any}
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
