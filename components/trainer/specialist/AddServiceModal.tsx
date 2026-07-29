import React, { useEffect, useMemo, useRef, useState } from "react";
import { View, Text, Modal, ScrollView, TouchableOpacity, Image, TextInput, ActivityIndicator } from "react-native";
import Animated, { ZoomIn, FadeOutDown } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { CheckCircleIcon, ArrowUpTrayIcon } from "react-native-heroicons/solid";
import * as DocumentPicker from "expo-document-picker";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import type { CategoryGroup } from "@hooks/useCategoriesRealtime";
import type { TrainerCertificate } from "@hooks/useSpecializationsRealtime";
import { findCategoryById } from "@utils/categories";
import { formatRupiah, formatRupiahInput, rupiahInputToNumber } from "@utils/formatRupiah";
import { guessMime, uploadLocalToBucket, saveCertificates } from "@lib/trainer/certificateActions";
import { useTheme } from "@hooks/useTheme";
import { showAppAlert } from "@components/ui/AppAlert";

type SubmitPayload = {
  groupId: string;
  categoryId: string;
  categoryName: string;
  certificate: TrainerCertificate;
  price: number;
};

type Props = {
  visible: boolean;
  onClose: () => void;
  groups: CategoryGroup[];
  certificates: TrainerCertificate[];
  trainerId?: string | null;
  onCertificatesChanged?: () => Promise<void> | void;
  saving?: boolean;
  onSubmit: (payload: SubmitPayload) => Promise<void>;
};

export default function AddServiceModal({
  visible,
  onClose,
  groups,
  certificates,
  trainerId,
  onCertificatesChanged,
  saving,
  onSubmit,
}: Props) {
  const { theme, colors } = useTheme();
  const textClass = theme === "light" ? "text-[#0a0a0a]" : "text-gray-200";
  const mutedClass = theme === "light" ? "text-gray-600" : "text-zinc-500";

  const [step, setStep] = useState(1);
  const [chosenGroupId, setChosenGroupId] = useState<string | null>(null);
  const [chosenCategoryId, setChosenCategoryId] = useState<string | null>(null);
  const [chosenCategoryName, setChosenCategoryName] = useState<string | null>(null);
  const [selectedCertificateIndex, setSelectedCertificateIndex] = useState<number | null>(null);
  const [priceInput, setPriceInput] = useState("");
  const [uploadingCert, setUploadingCert] = useState(false);

  // Sertifikat baru diupload lewat tombol "Upload Sertifikat Baru" (di bawah), lalu otomatis
  // terpilih begitu list `certificates` (dari parent) bertambah panjang.
  const prevCertLenRef = useRef(certificates.length);
  useEffect(() => {
    if (certificates.length > prevCertLenRef.current) {
      setSelectedCertificateIndex(certificates.length - 1);
    }
    prevCertLenRef.current = certificates.length;
  }, [certificates.length]);

  const uploadNewCertificate = async () => {
    if (!trainerId) return;
    try {
      const pick = await DocumentPicker.getDocumentAsync({ type: ["application/pdf", "image/*"] });
      if (pick.canceled || !pick.assets?.[0]) return;
      const asset = pick.assets[0];
      setUploadingCert(true);
      const name = asset.name ?? asset.uri.split("/").pop() ?? "file";
      const mime = asset.mimeType ?? guessMime(name);
      const meta = await uploadLocalToBucket(trainerId, asset.uri, name, mime);
      const merged: import("@lib/trainer/certificateActions").CertItem[] = [
        ...certificates.map((c) => ({ title: c.title || "Sertifikat", url: c.url, type: (c as any).type === "pdf" ? "pdf" as const : "image" as const })),
        meta,
      ];
      await saveCertificates(trainerId, merged);
      await onCertificatesChanged?.();
    } catch (e: any) {
      showAppAlert({ type: "error", title: "Gagal", message: e?.message ?? "Tidak dapat mengunggah sertifikat." });
    } finally {
      setUploadingCert(false);
    }
  };

  useEffect(() => {
    if (visible) return;
    setStep(1);
    setChosenGroupId(null);
    setChosenCategoryId(null);
    setChosenCategoryName(null);
    setSelectedCertificateIndex(null);
    setPriceInput("");
  }, [visible]);

  const chosenCategory = useMemo(
    () => findCategoryById(groups, chosenCategoryId),
    [groups, chosenCategoryId]
  );

  const canNext = () => {
    if (step === 1) return !!chosenGroupId;
    if (step === 2) return !!chosenCategoryId;
    if (step === 3) return certificates.length > 0 && selectedCertificateIndex != null;
    return true;
  };

  const next = () => {
    if (!canNext()) {
      if (step === 1) return showAppAlert({ type: "info", title: "Pilih jenis kategori terlebih dahulu" });
      if (step === 2) return showAppAlert({ type: "info", title: "Pilih subkategori terlebih dahulu" });
      if (step === 3) {
        if (certificates.length === 0) return showAppAlert({ type: "info", title: "Sertifikat belum ada", message: "Silakan upload sertifikat terlebih dahulu." });
        return showAppAlert({ type: "info", title: "Pilih sertifikat", message: "Silakan pilih salah satu sertifikat." });
      }
      return;
    }
    setStep((s) => Math.min(4, s + 1));
  };

  const back = () => {
    if (step === 1) return onClose();
    setStep((s) => Math.max(1, s - 1));
  };

  const submit = async () => {
    if (!chosenGroupId || !chosenCategoryId || !chosenCategoryName) {
      showAppAlert({ type: "info", title: "Lengkapi data", message: "Pilih jenis dan kategori terlebih dahulu." });
      return;
    }

    if (certificates.length === 0 || selectedCertificateIndex == null) {
      showAppAlert({ type: "info", title: "Pilih sertifikat", message: "Silakan pilih satu sertifikat." });
      return;
    }

    const price = rupiahInputToNumber(priceInput);
    if (!price || price <= 0) {
      showAppAlert({ type: "error", title: "Harga tidak valid", message: "Masukkan harga per sesi yang valid (lebih dari 0)." });
      return;
    }

    const max = typeof (chosenCategory as any)?.price_per_session === "number" ? (chosenCategory as any).price_per_session : null;
    if (max && max > 0 && price > max) {
      showAppAlert({ type: "error", title: "Harga terlalu tinggi", message: `Maksimal harga per sesi untuk kategori ini adalah ${formatRupiah(max)}.` });
      return;
    }

    const certificate = certificates[selectedCertificateIndex];

    await onSubmit({
      groupId: chosenGroupId,
      categoryId: chosenCategoryId,
      categoryName: chosenCategoryName,
      certificate,
      price,
    });
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View className="flex-1 bg-black/70 items-center justify-center px-4">
        <Animated.View
          entering={ZoomIn.duration(260)}
          exiting={FadeOutDown.duration(180)}
          style={{
            width: "100%",
            maxWidth: 780,
            borderRadius: 28,
            padding: wp(5),
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.border,
          }}
        >
          <View className="mb-5">
            <Text className={`text-[11px] ${mutedClass} tracking-wider mb-1`}>Langkah {step} dari 4</Text>
            <View className="h-1.5 w-full rounded-full overflow-hidden" style={{ backgroundColor: colors.surfaceAlt }}>
              <View style={{ width: `${(step / 4) * 100}%` }} className="h-1.5 bg-[#E7CA66] rounded-full" />
            </View>
          </View>

          {step === 1 && (
            <View>
              <Text className={`${textClass} mb-3 text-xs`}>Pilih jenis kategori utama.</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingVertical: hp(0.8) }}>
                {groups.map((g) => {
                  const active = chosenGroupId === g.id;
                  return (
                    <TouchableOpacity
                      key={g.id}
                      onPress={() => {
                        setChosenGroupId(g.id);
                        setChosenCategoryId(null);
                        setChosenCategoryName(null);
                      }}
                      activeOpacity={0.9}
                      style={{
                        width: wp(45),
                        paddingLeft: 4,
                        marginRight: wp(3),
                        transform: [{ scale: active ? 1.05 : 1 }],
                      }}
                    >
                      <LinearGradient
                        colors={active ? ["#E7CA66", "#C79B44"] : theme === "light" ? ["#FFFFFF", "#E5E7EB"] : ["#1A1A1A", "#0E0E0E"]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={{ padding: 1, borderRadius: 22 }}
                      >
                        <View
                          style={{
                            backgroundColor: active ? (theme === "light" ? "#FFFBEB" : "#121212") : colors.surfaceMuted,
                            borderRadius: 20,
                            paddingVertical: hp(2),
                            paddingHorizontal: wp(4),
                            borderWidth: active ? 1.3 : 1,
                            borderColor: active ? "#E7CA66" : colors.border,
                          }}
                        >
                          <Text
                            numberOfLines={2}
                            style={{
                              fontSize: wp(3),
                              fontWeight: "600",
                              color: active ? "#C79B44" : colors.text,
                            }}
                          >
                            {g.name}
                          </Text>
                          <Text style={{ fontSize: wp(2.4), marginTop: hp(0.5), color: colors.subtext }}>
                            {g.categories.length} subkategori
                          </Text>
                        </View>
                      </LinearGradient>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          )}

          {step === 2 && (
            <View>
              <Text className={`${textClass} mb-3 text-xs`}>Pilih subkategori yang ingin kamu tawarkan.</Text>
              <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: hp(42) }}>
                {groups
                  .find((g) => g.id === chosenGroupId)
                  ?.categories.map((c: any) => {
                    const active = chosenCategoryId === c.id;
                    const thumb = c.image_url || "https://via.placeholder.com/80";
                    return (
                      <TouchableOpacity
                        key={c.id}
                        onPress={() => {
                          setChosenCategoryId(c.id);
                          setChosenCategoryName(c.name);
                        }}
                        activeOpacity={0.9}
                        className="flex-row items-center justify-between mb-3 rounded-2xl"
                        style={{
                          paddingVertical: hp(1.5),
                          paddingHorizontal: wp(3),
                          backgroundColor: active ? "rgba(231,202,102,0.1)" : colors.surfaceMuted,
                          borderWidth: 1.2,
                          borderColor: active ? "#E7CA66" : colors.border,
                        }}
                      >
                        <View className="flex-row items-center">
                          <Image source={{ uri: thumb }} style={{ width: wp(11), height: wp(11), borderRadius: 12 }} />
                          <View className="ml-3">
                            <Text className={`${textClass} text-xs font-medium`}>{c.name}</Text>
                            <Text className={`text-[9px] ${mutedClass}`}>Tekan untuk memilih</Text>
                          </View>
                        </View>
                        {active && <CheckCircleIcon size={18} color="#E7CA66" />}
                      </TouchableOpacity>
                    );
                  })}
              </ScrollView>
            </View>
          )}

          {step === 3 && (
            <View>
              <Text className={`${textClass} mb-3 text-xs`}>
                {certificates.length === 0
                  ? "Kamu belum punya sertifikat tersimpan — upload satu untuk dikaitkan dengan jasa ini."
                  : "Pilih sertifikat yang sudah tersimpan, atau upload yang baru."}
              </Text>

              {certificates.length > 0 && (
                <ScrollView style={{ maxHeight: hp(28) }} showsVerticalScrollIndicator={false} className="mb-3">
                  {certificates.map((c, idx) => {
                    const active = selectedCertificateIndex === idx;
                    return (
                      <TouchableOpacity
                        key={`${c.url}-${idx}`}
                        onPress={() => setSelectedCertificateIndex(idx)}
                        activeOpacity={0.9}
                        className="mb-2 p-3 rounded-2xl flex-row items-center justify-between"
                        style={{
                          backgroundColor: active ? "rgba(231,202,102,0.1)" : colors.surfaceMuted,
                          borderWidth: 1.2,
                          borderColor: active ? "#E7CA66" : colors.border,
                        }}
                      >
                        <View style={{ flex: 1, marginRight: 8 }}>
                          <Text className="text-[11px] text-[#E7CA66] font-semibold">{c.title || "Sertifikat"}</Text>
                          <Text className={`text-[9px] ${mutedClass}`} numberOfLines={1}>
                            {c.url}
                          </Text>
                          <Text className={`text-[8px] ${mutedClass} mt-0.5`}>{String((c as any).type || "file").toUpperCase()}</Text>
                        </View>
                        {active && <CheckCircleIcon size={18} color="#E7CA66" />}
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              )}

              <TouchableOpacity
                onPress={uploadNewCertificate}
                disabled={uploadingCert || !trainerId}
                activeOpacity={0.9}
                className="p-3 rounded-2xl flex-row items-center justify-center"
                style={{ borderWidth: 1.2, borderColor: "#E7CA66", borderStyle: "dashed", opacity: uploadingCert ? 0.6 : 1 }}
              >
                {uploadingCert ? (
                  <ActivityIndicator size="small" color="#E7CA66" />
                ) : (
                  <>
                    <ArrowUpTrayIcon size={14} color="#E7CA66" />
                    <Text className="text-[11px] text-[#E7CA66] font-semibold ml-2">Upload Sertifikat Baru</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          )}

          {step === 4 && (
            <View>
              <Text className={`${textClass} mb-3 text-xs`}>Atur harga per sesi & cek kembali sebelum dikirim.</Text>

              <View className="mb-3">
                <Text className={`text-[10px] ${mutedClass} mb-1`}>Harga per sesi (dalam Rupiah)</Text>
                <TextInput
                  value={priceInput}
                  onChangeText={(text) => setPriceInput(formatRupiahInput(text))}
                  keyboardType="numeric"
                  placeholder="Contoh: Rp 150.000"
                  placeholderTextColor={colors.placeholder}
                  returnKeyType="done"
                  style={{
                    paddingVertical: 10,
                    paddingHorizontal: 12,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: colors.border,
                    backgroundColor: colors.input,
                    color: "#E7CA66",
                    fontSize: 12,
                  }}
                />
                {(chosenCategory as any)?.price_per_session ? (
                  <Text className={`text-[9px] ${mutedClass} mt-1`}>
                    Maksimal harga per sesi untuk kategori ini:{" "}
                    <Text className="text-[#E7CA66] font-semibold">{formatRupiah((chosenCategory as any).price_per_session)}</Text>
                  </Text>
                ) : null}
              </View>

              <View className="rounded-2xl p-4 mb-2 border" style={{ backgroundColor: colors.surfaceMuted, borderColor: colors.border }}>
                <Text className={`text-[10px] ${mutedClass}`}>Jenis</Text>
                <Text className={`${textClass} text-[12px] font-medium`}>{groups.find((g) => g.id === chosenGroupId)?.name}</Text>

                <Text className={`text-[10px] ${mutedClass} mt-2`}>Kategori</Text>
                <Text className={`${textClass} text-[12px] font-medium`}>{chosenCategoryName}</Text>

                <Text className={`text-[10px] ${mutedClass} mt-2`}>Sertifikat</Text>
                <Text className="text-[11px] text-[#E7CA66]">
                  {selectedCertificateIndex != null
                    ? certificates[selectedCertificateIndex]?.title || certificates[selectedCertificateIndex]?.url
                    : "-"}
                </Text>

                <Text className={`text-[10px] ${mutedClass} mt-2`}>Harga per sesi</Text>
                <Text className="text-[12px] text-[#E7CA66] font-semibold">{priceInput || "Belum diisi"}</Text>
              </View>

              <Text className={`text-[9px] ${mutedClass}`}>
                Setelah disimpan, status jasa akan <Text className="text-[#E7CA66]">Pending Verify</Text> hingga diverifikasi admin.
              </Text>
            </View>
          )}

          <View className="mt-6 flex-row justify-between items-center">
            <TouchableOpacity
              onPress={back}
              className="px-5 py-2.5 rounded-2xl border"
              style={{ backgroundColor: colors.surfaceMuted, borderColor: colors.border }}
            >
              <Text className={`text-[11px] ${textClass}`}>{step === 1 ? "Batal" : "Kembali"}</Text>
            </TouchableOpacity>

            <View className="flex-row items-center">
              {step < 4 ? (
                <TouchableOpacity
                  onPress={next}
                  className="px-6 py-2.5 rounded-2xl ml-2 bg-[#E7CA66]"
                  activeOpacity={0.9}
                  disabled={!!saving}
                >
                  <Text className="text-[11px] font-semibold text-[#111]">{saving ? "Memproses..." : "Lanjut"}</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  onPress={submit}
                  className="px-7 py-2.5 rounded-2xl ml-2 bg-[#C79B44]"
                  activeOpacity={0.9}
                  disabled={!!saving}
                >
                  <Text className="text-[11px] font-semibold text-[#111]">{saving ? "Menyimpan..." : "Simpan"}</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}
