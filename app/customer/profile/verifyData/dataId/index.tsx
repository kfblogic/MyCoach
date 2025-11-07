import React, { useState, useEffect } from "react";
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
import { router } from "expo-router";
import { AnimatedContainer, useFadeSlide } from "@ui/Ani";
import { GradientButton } from "@ui/GradientButton";
import { useVerifyStore } from "@lib/verify/verify-store";
import { supabase } from "@lib/supabase";
import { uploadEncryptedAsset } from "@lib/verify/verify-upload";
import DateTimePicker, { DateTimePickerEvent } from "@react-native-community/datetimepicker";

function debounce<F extends (...args:any[])=>void>(fn:F, ms=600){
  let t: any; 
  return (...args:any[]) => { clearTimeout(t); t = setTimeout(()=>fn(...args), ms); };
}

type FieldKey = "nik" | "name";
const FIELDS = [
  { label: "NIK",       field: "nik",  placeholder: "Enter your NIK",  keyboardType: "number-pad" },
  { label: "Full Name", field: "name", placeholder: "Your full name",  keyboardType: "default" },
] satisfies Array<{
  label: string;
  field: FieldKey;
  placeholder: string;
  keyboardType?: KeyboardTypeOptions;
}>;


export default function VerifyDataScreen() {
  const [form, setForm] = useState({ nik: "", name: "", age: "", birthDate: "", address: "" });
  const { ktpUri, faceUri, reset } = useVerifyStore();

  useEffect(() => {
    (async () => {
      // ambil lokal per-uid
      const slice = await (useVerifyStore.getState() as any).getSliceForUid();
      setForm(slice.draft);

      // fetch server draft
      const { data: u } = await supabase.auth.getUser();
      const uid = u.user?.id;
      if (!uid) return;

      const { data: row } = await supabase
        .from("verification_drafts")
        .select("data")
        .eq("user_id", uid)
        .maybeSingle();

      if (row?.data) {
        // merge: server sebagai sumber utama
        const merged = { ...slice.draft, ...row.data };
        setForm(merged);
        await (useVerifyStore.getState() as any).setDraft(merged);
      }
    })();
  }, []);

  const upsertServerDraft = React.useRef(
    debounce(async (payload) => {
      const { data: u } = await supabase.auth.getUser();
      const uid = u.user?.id; if (!uid) return;
      await supabase.from("verification_drafts").upsert({
        user_id: uid,
        data: payload,
        updated_at: new Date().toISOString(),
      });
    }, 600)
  ).current;

  useEffect(() => {
    upsertServerDraft({
      nik: form.nik, name: form.name, age: form.age,
      birthDate: form.birthDate, address: form.address,
    });
  }, [form.nik, form.name, form.age, form.birthDate, form.address]);

  // ---------- DatePicker State ----------
  const [showDobPicker, setShowDobPicker] = useState(false);
  const [dob, setDob] = useState<Date | null>(null);
  // -------------------------------------

  const [submitting, setSubmitting] = useState(false);
  const btn = useFadeSlide(120, 22, 420);
  const screenWidth = Dimensions.get("window").width;
  const isTablet = screenWidth > 768;

  const handleInput = (field: keyof typeof form, value: string) => {
    const next = { ...form, [field]: value };
    setForm(next);
    (useVerifyStore.getState() as any).setDraftField(field as any, value as any);
  };


  function pad2(n: number) { return n < 10 ? `0${n}` : `${n}`; }
  function toYMD(d: Date) {
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }

  function openDobPicker() {
    // prefilling nilai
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

  function onChangeDob(event: DateTimePickerEvent, selected?: Date) {
    if (Platform.OS === "android") {
      // Android menutup dialog otomatis saat pilih
      // event.type bisa "set" (pilih) atau "dismissed"
      setShowDobPicker(false);
    }
    if (selected) {
      setDob(selected);
      setForm((prev) => ({ ...prev, birthDate: toYMD(selected) }));
    }
  }

  async function validate() {
    if (!form.nik.trim() || !form.name.trim() || !form.age.trim() || !form.birthDate.trim() || !form.address.trim()) {
      throw new Error("Lengkapi semua data (NIK, Nama, Umur, Tanggal Lahir, Alamat).");
    }
    if (!ktpUri) throw new Error("Foto KTP belum diambil.");
    if (!faceUri) throw new Error("Foto wajah belum diambil.");
  }

  async function submitVerification() {
    console.log("submitVerification: start");
    try {
      await validate();
      setSubmitting(true);

      const [ktpRes, faceRes] = await Promise.all([
        uploadEncryptedAsset(ktpUri!, "ktp"),
        uploadEncryptedAsset(faceUri!, "face"),
      ]);

      const { data: userRes } = await supabase.auth.getUser();
      const uid = userRes.user?.id;
      if (!uid) throw new Error("Tidak menemukan user.");

      const { error } = await supabase.from("verifications").upsert({
        user_id: uid,
        nik: form.nik.trim(),
        full_name: form.name.trim(),
        age: Number(form.age),
        birth_date: form.birthDate.trim(),
        address: form.address.trim(),
        ktp_path: ktpRes.objectPath,
        face_path: faceRes.objectPath,
        status: "pending",
        updated_at: new Date().toISOString(),
      }, { onConflict: "user_id" });
      if (error) throw error;

      reset();
      Alert.alert("Berhasil", "Data verifikasi terkirim. Status: PENDING.");
      router.replace("/customer/profile/verifyData");
    } catch (e: any) {
      console.log(e);
      Alert.alert("Gagal", e?.message ?? "Gagal mengirim verifikasi.");
    } finally {
      setSubmitting(false);
    }
  }

  const minDate = new Date(1900, 0, 1);
  const maxDate = new Date(); // tidak boleh lebih dari hari ini

  return (
    <SafeAreaView className="flex-1 bg-[#0a0a0a]" style={{ paddingTop: Platform.OS === "android" ? hp(2) : 0 }}>
      <LinearGradient colors={["#000000", "#1A1A1A", "#0D0D0D"]} style={{ ...StyleSheet.absoluteFillObject }} />

      {/* Header */}
      <View className="absolute top-2 left-0 right-0 flex-row justify-between items-center" style={{ paddingHorizontal: wp(6), paddingTop: hp(6), zIndex: 10 }}>
        <TouchableOpacity activeOpacity={0.8} className="bg-[#1b1b1b]/80 rounded-full border border-[#D6B24E]/30" style={{ padding: wp(2.5) }} onPress={() => router.back()}>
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
          {FIELDS.map((item, i) => (
            <View key={i}>
              <Text className="text-[#c9a84a] mb-2 ml-1" style={{ fontSize: isTablet ? wp(1.6) : wp(4) }}>
                {item.label}
              </Text>
              <View className="bg-[#1a1a1a]/60 border border-[#a07c2d]/60 rounded-2xl px-4 py-3 mb-2">
                <TextInput
                  value={(form as any)[item.field]}
                  onChangeText={(v) => handleInput(item.field as any, v)}
                  placeholder={item.placeholder}
                  placeholderTextColor="#777"
                  className="text-white"
                  style={{ fontSize: isTablet ? wp(1.8) : wp(4) }}
                  keyboardType={item.keyboardType}   // ✅ sekarang typed
                />
              </View>
            </View>
          ))}


          {/* Age + Birth Date (Date picker) */}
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

            {/* DOB Picker trigger */}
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
            onPress={() => router.push("/customer/profile/verifyData/dataId/scanId")}
            className="flex-1 bg-[#131313] border border-[#a07c2d]/70 rounded-2xl px-5 py-4 flex-row justify-between items-center"
            style={{ paddingVertical: isTablet ? hp(2.2) : hp(1.5), paddingHorizontal: isTablet ? wp(2) : wp(4) }}
          >
            <View className="flex-row items-center space-x-3">
              <Ionicons name="scan" size={wp(isTablet ? 1.8 : 5)} color="#d6b25e" />
              <Text className="text-white font-medium ml-2" style={{ fontSize: isTablet ? wp(1.6) : wp(4) }}>
                Scan Your ID
              </Text>
            </View>
            {!!ktpUri && (
              <Animated.View entering={FadeIn} exiting={FadeOut}>
                <Ionicons name="checkmark-circle" size={wp(isTablet ? 2 : 6)} color="#22c55e" />
              </Animated.View>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => router.push("/customer/profile/verifyData/dataId/scanFace")}
            className="flex-1 bg-[#131313] border border-[#a07c2d]/70 rounded-2xl px-5 py-4 flex-row justify-between items-center"
            style={{ paddingVertical: isTablet ? hp(2.2) : hp(1.5), paddingHorizontal: isTablet ? wp(2) : wp(4) }}
          >
            <View className="flex-row items-center space-x-3">
              <Ionicons name="camera" size={wp(isTablet ? 1.8 : 5)} color="#d6b25e" />
              <Text className="text-white font-medium ml-2" style={{ fontSize: isTablet ? wp(1.6) : wp(4) }}>
                Scan Face
              </Text>
            </View>
            {!!faceUri && (
              <Animated.View entering={FadeIn} exiting={FadeOut}>
                <Ionicons name="checkmark-circle" size={wp(isTablet ? 2 : 6)} color="#22c55e" />
              </Animated.View>
            )}
          </TouchableOpacity>
        </Animated.View>

        {(ktpUri || faceUri) && (
          <Animated.View entering={FadeInDown.delay(450).springify()} className="mt-8">
            <Text className="text-[#e4c46c] font-semibold mb-3" style={{ fontSize: isTablet ? wp(1.8) : wp(4) }}>
              Preview
            </Text>

            <View style={{ flexDirection: isTablet ? "row" : "column", gap: 12 }}>
              {ktpUri && (
                <TouchableOpacity
                  activeOpacity={0.9}
                  onPress={() => router.push("/customer/profile/verifyData/dataId/scanId")}
                  style={{
                    flex: 1,
                    backgroundColor: "#141414",
                    borderWidth: 1,
                    borderColor: "#a07c2d66",
                    borderRadius: 16,
                    overflow: "hidden",
                  }}
                >
                  <Image source={{ uri: ktpUri }} style={{ width: "100%", height: isTablet ? wp(20) : wp(55) }} resizeMode="cover" />
                  <View style={{ padding: 10 }}>
                    <Text className="text-[#c9a84a] font-medium">KTP</Text>
                    <Text className="text-gray-400 text-xs">Tap to retake</Text>
                  </View>
                </TouchableOpacity>
              )}
              {faceUri && (
                <TouchableOpacity
                  activeOpacity={0.9}
                  onPress={() => router.push("/customer/profile/verifyData/dataId/scanFace")}
                  style={{
                    flex: 1,
                    backgroundColor: "#141414",
                    borderWidth: 1,
                    borderColor: "#a07c2d66",
                    borderRadius: 16,
                    overflow: "hidden",
                  }}
                >
                  <Image source={{ uri: faceUri }} style={{ width: "100%", height: isTablet ? wp(20) : wp(55) }} resizeMode="cover" />
                  <View style={{ padding: 10 }}>
                    <Text className="text-[#c9a84a] font-medium">Face</Text>
                    <Text className="text-gray-400 text-xs">Tap to retake</Text>
                  </View>
                </TouchableOpacity>
              )}
            </View>
          </Animated.View>
        )}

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
            backgroundColor: "rgba(0,0,0,0.35)", // Transparan hitam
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
            {submitting ? (
              <View className="bg-[#C79B44] px-6 py-3 rounded-full">
                <ActivityIndicator color="#fff" size="small" /> 
              </View>
            ) : (
              <GradientButton title="Submit Verification" onPress={submitVerification} disabled={submitting}/>
            )}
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
