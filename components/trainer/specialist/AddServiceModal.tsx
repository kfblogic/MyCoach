import React, { useEffect, useMemo, useState } from "react";
import { View, Text, Modal, ScrollView, TouchableOpacity, Image, TextInput, Alert } from "react-native";
import Animated, { ZoomIn, FadeOutDown } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { CheckCircleIcon } from "react-native-heroicons/solid";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import type { CategoryGroup } from "@hooks/useCategoriesRealtime";
import type { TrainerCertificate } from "@hooks/useSpecializationsRealtime";
import { findCategoryById } from "@utils/categories";
import { formatRupiah, formatRupiahInput, rupiahInputToNumber } from "@utils/formatRupiah";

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
  saving?: boolean;
  onSubmit: (payload: SubmitPayload) => Promise<void>;
};

export default function AddServiceModal({
  visible,
  onClose,
  groups,
  certificates,
  saving,
  onSubmit,
}: Props) {
  const [step, setStep] = useState(1);
  const [chosenGroupId, setChosenGroupId] = useState<string | null>(null);
  const [chosenCategoryId, setChosenCategoryId] = useState<string | null>(null);
  const [chosenCategoryName, setChosenCategoryName] = useState<string | null>(null);
  const [selectedCertificateIndex, setSelectedCertificateIndex] = useState<number | null>(null);
  const [priceInput, setPriceInput] = useState("");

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
      if (step === 1) return Alert.alert("Pilih jenis kategori terlebih dahulu");
      if (step === 2) return Alert.alert("Pilih subkategori terlebih dahulu");
      if (step === 3) {
        if (certificates.length === 0) return Alert.alert("Sertifikat belum ada", "Silakan upload sertifikat terlebih dahulu.");
        return Alert.alert("Pilih sertifikat", "Silakan pilih salah satu sertifikat.");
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
      Alert.alert("Lengkapi data", "Pilih jenis dan kategori terlebih dahulu.");
      return;
    }

    if (certificates.length === 0 || selectedCertificateIndex == null) {
      Alert.alert("Pilih sertifikat", "Silakan pilih satu sertifikat.");
      return;
    }

    const price = rupiahInputToNumber(priceInput);
    if (!price || price <= 0) {
      Alert.alert("Harga tidak valid", "Masukkan harga per sesi yang valid (lebih dari 0).");
      return;
    }

    const max = typeof (chosenCategory as any)?.price_per_session === "number" ? (chosenCategory as any).price_per_session : null;
    if (max && max > 0 && price > max) {
      Alert.alert("Harga terlalu tinggi", `Maksimal harga per sesi untuk kategori ini adalah ${formatRupiah(max)}.`);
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
            backgroundColor: "#0A0A0A",
            borderWidth: 1,
            borderColor: "#1C1C1C",
          }}
        >
          <View className="mb-5">
            <Text className="text-[11px] text-zinc-500 tracking-wider mb-1">Langkah {step} dari 4</Text>
            <View className="h-1.5 w-full bg-zinc-900 rounded-full overflow-hidden">
              <View style={{ width: `${(step / 4) * 100}%` }} className="h-1.5 bg-[#E7CA66] rounded-full" />
            </View>
          </View>

          {step === 1 && (
            <View>
              <Text className="text-gray-300 mb-3 text-xs">Pilih jenis kategori utama.</Text>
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
                        colors={active ? ["#E7CA66", "#C79B44"] : ["#1A1A1A", "#0E0E0E"]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={{ padding: 1, borderRadius: 22 }}
                      >
                        <View
                          style={{
                            backgroundColor: active ? "#121212" : "#080808",
                            borderRadius: 20,
                            paddingVertical: hp(2),
                            paddingHorizontal: wp(4),
                            borderWidth: active ? 1.3 : 1,
                            borderColor: active ? "#E7CA66" : "#1C1C1C",
                          }}
                        >
                          <Text
                            numberOfLines={2}
                            style={{
                              fontSize: wp(3),
                              fontWeight: "600",
                              color: active ? "#E7CA66" : "#C9C9C9",
                            }}
                          >
                            {g.name}
                          </Text>
                          <Text style={{ fontSize: wp(2.4), marginTop: hp(0.5), color: "#7A7A7A" }}>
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
              <Text className="text-gray-300 mb-3 text-xs">Pilih subkategori yang ingin kamu tawarkan.</Text>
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
                          backgroundColor: active ? "rgba(231,202,102,0.1)" : "#0B0B0B",
                          borderWidth: 1.2,
                          borderColor: active ? "#E7CA66" : "#1C1C1C",
                        }}
                      >
                        <View className="flex-row items-center">
                          <Image source={{ uri: thumb }} style={{ width: wp(11), height: wp(11), borderRadius: 12 }} />
                          <View className="ml-3">
                            <Text className="text-gray-200 text-xs font-medium">{c.name}</Text>
                            <Text className="text-[9px] text-zinc-500">Tekan untuk memilih</Text>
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
              {certificates.length === 0 ? (
                <>
                  <Text className="text-gray-300 mb-3 text-xs">Kamu belum mengunggah sertifikat apapun.</Text>
                  <TouchableOpacity onPress={onClose} className="px-4 py-3 rounded-2xl bg-[#E7CA66]">
                    <Text className="text-xs font-semibold text-black text-center">Tutup</Text>
                  </TouchableOpacity>
                </>
              ) : (
                <>
                  <Text className="text-gray-300 mb-3 text-xs">Pilih satu sertifikat yang akan dikaitkan dengan jasa ini.</Text>
                  <ScrollView style={{ maxHeight: hp(32) }} showsVerticalScrollIndicator={false}>
                    {certificates.map((c, idx) => {
                      const active = selectedCertificateIndex === idx;
                      return (
                        <TouchableOpacity
                          key={`${c.url}-${idx}`}
                          onPress={() => setSelectedCertificateIndex(idx)}
                          activeOpacity={0.9}
                          className="mb-2 p-3 rounded-2xl flex-row items-center justify-between"
                          style={{
                            backgroundColor: active ? "rgba(231,202,102,0.1)" : "#050505",
                            borderWidth: 1.2,
                            borderColor: active ? "#E7CA66" : "#1C1C1C",
                          }}
                        >
                          <View style={{ flex: 1, marginRight: 8 }}>
                            <Text className="text-[11px] text-[#E7CA66] font-semibold">{c.title || "Sertifikat"}</Text>
                            <Text className="text-[9px] text-zinc-500" numberOfLines={1}>
                              {c.url}
                            </Text>
                            <Text className="text-[8px] text-zinc-500 mt-0.5">{String((c as any).type || "file").toUpperCase()}</Text>
                          </View>
                          {active && <CheckCircleIcon size={18} color="#E7CA66" />}
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </>
              )}
            </View>
          )}

          {step === 4 && (
            <View>
              <Text className="text-gray-300 mb-3 text-xs">Atur harga per sesi & cek kembali sebelum dikirim.</Text>

              <View className="mb-3">
                <Text className="text-[10px] text-zinc-400 mb-1">Harga per sesi (dalam Rupiah)</Text>
                <TextInput
                  value={priceInput}
                  onChangeText={(text) => setPriceInput(formatRupiahInput(text))}
                  keyboardType="numeric"
                  placeholder="Contoh: Rp 150.000"
                  placeholderTextColor="#555"
                  returnKeyType="done"
                  style={{
                    paddingVertical: 10,
                    paddingHorizontal: 12,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: "#27272a",
                    backgroundColor: "#050505",
                    color: "#E7CA66",
                    fontSize: 12,
                  }}
                />
                {(chosenCategory as any)?.price_per_session ? (
                  <Text className="text-[9px] text-zinc-500 mt-1">
                    Maksimal harga per sesi untuk kategori ini:{" "}
                    <Text className="text-[#E7CA66] font-semibold">{formatRupiah((chosenCategory as any).price_per_session)}</Text>
                  </Text>
                ) : null}
              </View>

              <View className="bg-[#0B0B0B] rounded-2xl p-4 mb-2 border border-zinc-800">
                <Text className="text-[10px] text-zinc-500">Jenis</Text>
                <Text className="text-[12px] text-gray-200 font-medium">{groups.find((g) => g.id === chosenGroupId)?.name}</Text>

                <Text className="text-[10px] text-zinc-500 mt-2">Kategori</Text>
                <Text className="text-[12px] text-gray-200 font-medium">{chosenCategoryName}</Text>

                <Text className="text-[10px] text-zinc-500 mt-2">Sertifikat</Text>
                <Text className="text-[11px] text-[#E7CA66]">
                  {selectedCertificateIndex != null
                    ? certificates[selectedCertificateIndex]?.title || certificates[selectedCertificateIndex]?.url
                    : "-"}
                </Text>

                <Text className="text-[10px] text-zinc-500 mt-2">Harga per sesi</Text>
                <Text className="text-[12px] text-[#E7CA66] font-semibold">{priceInput || "Belum diisi"}</Text>
              </View>

              <Text className="text-[9px] text-zinc-500">
                Setelah disimpan, status jasa akan <Text className="text-[#E7CA66]">Pending Verify</Text> hingga diverifikasi admin.
              </Text>
            </View>
          )}

          <View className="mt-6 flex-row justify-between items-center">
            <TouchableOpacity onPress={back} className="px-5 py-2.5 rounded-2xl border border-zinc-700 bg-[#111]">
              <Text className="text-[11px] text-gray-300">{step === 1 ? "Batal" : "Kembali"}</Text>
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
