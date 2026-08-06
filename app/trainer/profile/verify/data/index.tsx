// app/trainer/profile/verify/data/index.tsx
// Figma "Verify Your ID" step 2/3 — "Verify Your Details" form. Scan KTP/wajah sudah dipisah
// jadi langkah tersendiri (upload-id -> scanId -> [sini] -> selfie-intro -> scanFace -> submit).
import React, { useEffect, useRef, useState } from "react";
import { View, Text, TextInput, TouchableOpacity, ScrollView, Platform, Modal } from "react-native";
import { router } from "expo-router";
import { ArrowLeftIcon } from "react-native-heroicons/solid";
import DateTimePicker, { DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { C, F } from "@components/auth/AuthTokens";
import VerifyProgressBar from "@components/verify/VerifyProgressBar";
import { useVerifyStore, type VerifyDraft } from "@lib/verify/verify-store";
import { useServerDraft } from "@lib/verify/useServerDraft";
import { validateAll, sanitizeNik, toYMD, toDMY, type VerifyErrors } from "@lib/verify/verifyValidation";
import { showAppAlert } from "@components/ui/AppAlert";

const INITIAL: VerifyDraft = {
  nik: "", name: "", age: "", birthDate: "", address: "",
  placeOfBirth: "", gender: "", rt: "", rw: "", village: "", city: "", province: "", postalCode: "",
};

function Field({ label, value, onChangeText, placeholder, keyboardType, error }: {
  label: string; value: string; onChangeText: (v: string) => void; placeholder?: string; keyboardType?: any; error?: string;
}) {
  return (
    <View style={{ marginBottom: hp(1.8) }}>
      <Text style={{ color: C.textSecondary, fontSize: wp(3.3), marginBottom: 6 }}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={C.placeholder}
        keyboardType={keyboardType}
        style={{ backgroundColor: C.surfaceAlt, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, color: C.textPrimary, fontSize: wp(3.6) }}
      />
      {!!error && <Text style={{ color: C.error, fontSize: 11, marginTop: 4 }}>{error}</Text>}
    </View>
  );
}

export default function VerifyDetailsForm() {
  const insets = useSafeAreaInsets();
  const draftFromStore = useVerifyStore((s) => s.draft);
  const loadForCurrentUser = useVerifyStore((s) => s.loadForCurrentUser);
  const setDraft = useVerifyStore((s) => s.setDraft);
  const ktpUri = useVerifyStore((s) => s.ktpUri);

  const [form, setForm] = useState<VerifyDraft>(INITIAL);
  const [errors, setErrors] = useState<VerifyErrors>({});
  const [showDobPicker, setShowDobPicker] = useState(false);
  const [dob, setDob] = useState<Date | null>(null);
  const hasUserEditedRef = useRef(false);

  useEffect(() => { loadForCurrentUser(); }, [loadForCurrentUser]);
  useEffect(() => {
    if (!hasUserEditedRef.current) setForm(draftFromStore || INITIAL);
  }, [draftFromStore]);

  const readLocal = async (): Promise<VerifyDraft> => draftFromStore || INITIAL;
  const writeLocal = async (d: VerifyDraft) => {
    await setDraft(d);
    if (!hasUserEditedRef.current) setForm(d);
  };
  const { save, saveNow } = useServerDraft({
    purpose: "trainer",
    initial: INITIAL,
    onLocalLoad: (d) => { if (!hasUserEditedRef.current) setForm(d); },
    readLocal,
    writeLocal,
  });

  const handleInput = (field: keyof VerifyDraft, raw: string) => {
    hasUserEditedRef.current = true;
    const value = field === "nik" ? sanitizeNik(raw) : raw;
    const next = { ...form, [field]: value };
    setForm(next);
    setDraft({ [field]: value });
    save(next);
  };

  const openDobPicker = () => {
    if (form.birthDate) {
      const [y, m, d] = form.birthDate.split("-").map(Number);
      const preset = new Date(y, (m || 1) - 1, d || 1);
      if (!isNaN(preset.getTime())) setDob(preset);
    }
    setShowDobPicker(true);
  };
  const onChangeDob = (_e: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === "android") setShowDobPicker(false);
    if (!selected) return;
    setDob(selected);
    handleInput("birthDate", toYMD(selected));
  };

  const handleBack = async () => {
    await saveNow();
    router.replace("/trainer/profile/verify/data/scanId");
  };

  const handleContinue = async () => {
    if (!ktpUri) {
      showAppAlert({ type: "warning", title: "Foto KTP belum ada", message: "Ulangi dari langkah Upload e-KTP." });
      router.replace("/trainer/profile/verify/data/upload-id");
      return;
    }
    const finalErrors = validateAll(form, "trainer");
    setErrors(finalErrors);
    if (Object.values(finalErrors).some(Boolean)) {
      showAppAlert({ type: "warning", title: "Lengkapi Data", message: "Periksa kembali data yang wajib diisi." });
      return;
    }
    await saveNow();
    router.push("/trainer/profile/verify/data/selfie-intro");
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: wp(6), paddingTop: insets.top + 12 }}>
        <TouchableOpacity activeOpacity={0.8} onPress={handleBack} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <ArrowLeftIcon size={wp(5)} color={C.textPrimary} />
        </TouchableOpacity>
        <Text style={{ color: C.textPrimary, fontSize: wp(4.6), marginLeft: wp(3) }}>Verify Your ID</Text>
      </View>

      <VerifyProgressBar step={2} />

      <ScrollView contentContainerStyle={{ paddingHorizontal: wp(6), paddingTop: hp(2), paddingBottom: hp(4) }} showsVerticalScrollIndicator={false}>
        <Text style={{ color: C.textPrimary, fontFamily: F.heading, fontSize: wp(6.4) }}>VERIFY YOUR DETAILS</Text>
        <Text style={{ color: C.textSecondary, fontSize: wp(3.5), marginTop: 8, marginBottom: hp(2.5), lineHeight: wp(5) }}>
          Your information has been pre-filled from your e-KTP. Please review the details and update any incorrect information before continuing.
        </Text>

        <Field label="Full Name" value={form.name} onChangeText={(v) => handleInput("name", v)} placeholder="Full name" error={errors.name} />
        <Field label="NIK" value={form.nik} onChangeText={(v) => handleInput("nik", v)} placeholder="16-digit NIK" keyboardType="number-pad" error={errors.nik} />
        <Field label="Place of Birth" value={form.placeOfBirth} onChangeText={(v) => handleInput("placeOfBirth", v)} placeholder="City of birth" error={errors.placeOfBirth} />

        <View style={{ marginBottom: hp(1.8) }}>
          <Text style={{ color: C.textSecondary, fontSize: wp(3.3), marginBottom: 6 }}>Date of Birth</Text>
          <TouchableOpacity onPress={openDobPicker} style={{ backgroundColor: C.surfaceAlt, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12 }}>
            <Text style={{ color: form.birthDate ? C.textPrimary : C.placeholder, fontSize: wp(3.6) }}>{form.birthDate ? toDMY(form.birthDate) : "DD-MM-YYYY"}</Text>
          </TouchableOpacity>
          {!!errors.birthDate && <Text style={{ color: C.error, fontSize: 11, marginTop: 4 }}>{errors.birthDate}</Text>}
        </View>

        <View style={{ marginBottom: hp(1.8) }}>
          <Text style={{ color: C.textSecondary, fontSize: wp(3.3), marginBottom: 6 }}>Gender</Text>
          <View style={{ flexDirection: "row", gap: 10 }}>
            {(["Male", "Female"] as const).map((g) => {
              const selected = form.gender === g;
              return (
                <TouchableOpacity
                  key={g}
                  onPress={() => handleInput("gender", g)}
                  style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 12, borderRadius: 14, backgroundColor: C.surfaceAlt, borderWidth: selected ? 1.3 : 0, borderColor: C.primary }}
                >
                  <Text style={{ color: selected ? C.primary : C.textSecondary }}>{g === "Male" ? "♂" : "♀"}</Text>
                  <Text style={{ color: selected ? C.primary : C.textSecondary, fontWeight: "600" }}>{g.toUpperCase()}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
          {!!errors.gender && <Text style={{ color: C.error, fontSize: 11, marginTop: 4 }}>{errors.gender}</Text>}
        </View>

        <Field label="Street Address" value={form.address} onChangeText={(v) => handleInput("address", v)} placeholder="Street address" error={errors.address} />

        <View style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Field label="RT" value={form.rt} onChangeText={(v) => handleInput("rt", v)} placeholder="005" keyboardType="number-pad" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="RW" value={form.rw} onChangeText={(v) => handleInput("rw", v)} placeholder="003" keyboardType="number-pad" />
          </View>
        </View>

        <Field label="Village" value={form.village} onChangeText={(v) => handleInput("village", v)} placeholder="Kelurahan/Desa" error={errors.village} />
        <Field label="City" value={form.city} onChangeText={(v) => handleInput("city", v)} placeholder="City/Regency" error={errors.city} />
        <Field label="Province" value={form.province} onChangeText={(v) => handleInput("province", v)} placeholder="Province" error={errors.province} />
        <Field label="Postal Code" value={form.postalCode} onChangeText={(v) => handleInput("postalCode", v)} placeholder="Postal code" keyboardType="number-pad" error={errors.postalCode} />

        <TouchableOpacity onPress={handleContinue} activeOpacity={0.9} style={{ marginTop: hp(1.5), backgroundColor: C.primary, borderRadius: 999, paddingVertical: hp(1.8), alignItems: "center" }}>
          <Text style={{ color: "#1C1C1C", fontWeight: "700" }}>Continue</Text>
        </TouchableOpacity>
      </ScrollView>

      {Platform.OS === "ios" && showDobPicker && (
        <Modal transparent animationType="fade" onRequestClose={() => setShowDobPicker(false)}>
          <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" }}>
            <View style={{ backgroundColor: C.surface, padding: 12, borderTopLeftRadius: 16, borderTopRightRadius: 16 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <Text style={{ color: C.primary, fontWeight: "700", fontSize: 16 }}>Select Date</Text>
                <TouchableOpacity onPress={() => setShowDobPicker(false)}>
                  <Text style={{ color: C.primary, fontWeight: "700" }}>Done</Text>
                </TouchableOpacity>
              </View>
              <DateTimePicker value={dob ?? new Date(2000, 0, 1)} mode="date" display="spinner" onChange={onChangeDob} maximumDate={new Date()} themeVariant="dark" textColor={C.textPrimary} />
            </View>
          </View>
        </Modal>
      )}
      {Platform.OS === "android" && showDobPicker && (
        <DateTimePicker value={dob ?? new Date(2000, 0, 1)} mode="date" display="default" onChange={onChangeDob} maximumDate={new Date()} />
      )}
    </View>
  );
}
