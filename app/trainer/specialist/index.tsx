// trainer/specialist/index.tsx
import React, { useState, useEffect, useMemo } from "react";
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  ScrollView,
  Modal,
  Alert,
  Platform,
  TextInput,
  ActivityIndicator,
  Linking,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, {
  ZoomIn,
  ZoomOut,
  FadeInUp,
  FadeOutDown,
} from "react-native-reanimated";
import {
  CheckCircleIcon,
  ClockIcon,
  PlusCircleIcon,
  ArrowUpTrayIcon,
  TrashIcon,
} from "react-native-heroicons/solid";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import { supabase } from "@lib/supabase";
import { router } from "expo-router";
import GradientPage from "@ui/GradientPage";
import BackHeader from "@ui/BackHeader";
import { WebView } from "react-native-webview";

import {
  useCategoriesRealtime,
  type CategoryGroup,
} from "@hooks/useCategoriesRealtime";
import {
  useSpecializationsRealtime,
  type TrainerCertificate,
  type ServiceStatus,
} from "@hooks/useSpecializationsRealtime";

// ❗️Sesuaikan path ini dengan util kamu
import { getSignedUrl } from "@lib/getSignedUrl";

/* ==========================
   Local type for merged view
   ========================== */

type TrainerServiceView = {
  id: string;
  groupId: string;
  groupName: string;
  categoryId: string;
  category: string;
  title?: string;
  certificate?: TrainerCertificate;
  status: ServiceStatus;
  price?: number | null;
};

/* ==========================
   Helpers
   ========================== */

const formatRupiah = (value?: number | null) => {
  if (!value || isNaN(Number(value))) return "-";
  const str = String(value);
  const parts = str.split(".");
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `Rp ${parts[0]}${parts[1] ? `,${parts[1]}` : ""}`;
};

const formatRupiahInput = (text: string) => {
  const numeric = text.replace(/[^0-9]/g, "");
  if (!numeric) return "";
  const withDots = numeric.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `Rp ${withDots}`;
};

const findCategoryById = (
  groups: CategoryGroup[],
  categoryId: string | null
) => {
  if (!categoryId) return undefined;
  for (const g of groups) {
    const found = g.categories.find((c) => c.id === categoryId);
    if (found) return found;
  }
  return undefined;
};

/* ==========================
   Component
   ========================== */

const SpecializationScreen: React.FC = () => {
  const [trainerId, setTrainerId] = useState<string | null>(null);
  const [certificates, setCertificates] = useState<TrainerCertificate[]>([]);
  const [loadingCert, setLoadingCert] = useState(true);

  const { groups, loading: loadingCategories } = useCategoriesRealtime();
  const {
    items: specItems,
    loading: loadingSpecs,
    reload: reloadSpecs,
  } = useSpecializationsRealtime(trainerId || undefined);

  // Modal tambah jasa
  const [modalVisible, setModalVisible] = useState(false);
  const [step, setStep] = useState(1);

  const [chosenGroupId, setChosenGroupId] = useState<string | null>(null);
  const [chosenCategoryId, setChosenCategoryId] = useState<string | null>(null);
  const [chosenCategoryName, setChosenCategoryName] =
    useState<string | null>(null);

  const [selectedCertificateIndex, setSelectedCertificateIndex] = useState<
    number | null
  >(null);
  const [priceInput, setPriceInput] = useState("");
  const [saving, setSaving] = useState(false);

  // Modal preview sertifikat
  const [previewVisible, setPreviewVisible] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewType, setPreviewType] = useState<
    "image" | "pdf" | "file" | null
  >(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const loading = loadingCategories || loadingSpecs || loadingCert;

  /* ==========================
     Load trainer + certificates
     ========================== */

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const {
          data: { user },
          error,
        } = await supabase.auth.getUser();

        if (error || !user) {
          logErrorToServer({
            error: error,
            tag: "SpecializationScreen:load data"
          })
          Alert.alert("Error", "Tidak dapat memuat data trainer.");
          return;
        }

        if (!active) return;

        setTrainerId(user.id);

        setLoadingCert(true);
        const { data: trainerRow, error: tErr } = await supabase
          .from("trainer")
          .select("certificates")
          .eq("id", user.id)
          .maybeSingle();

        if (tErr) {
          logErrorToServer({
            error: tErr,
            tag: "SpecializationScreen:select certificate"
          })
        }

        const trainerCerts = Array.isArray(trainerRow?.certificates)
          ? (trainerRow!.certificates as TrainerCertificate[])
          : [];

        if (active) setCertificates(trainerCerts);
      } catch (err) {
        logErrorToServer({
          error: err,
          tag: "spesialist:load data 2"
        })
        if (active) {
          Alert.alert("Error", "Gagal memuat sertifikat trainer.");
        }
      } finally {
        if (active) setLoadingCert(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  /* ==========================
     Merge spesialisasi + kategori
     ========================== */

  const services: TrainerServiceView[] = useMemo(() => {
    if (!groups.length) return [];

    // anggap status Pending Delete = tidak aktif, jangan ditampilkan
    // const activeSpecs = specItems.filter(
    //   (item) => item.status !== "Pending Delete"
    // );

    const activeSpecs = specItems;

    if (!activeSpecs.length) return [];

    return activeSpecs.map((item) => {
      let group: CategoryGroup | undefined;
      let cat:
        | { id: string; name: string; image_url: string | null; group_id: string }
        | undefined;

      for (const g of groups) {
        const found = g.categories.find((c) => c.id === item.category_id);
        if (found) {
          group = g;
          cat = found;
          break;
        }
      }

      return {
        id: item.id,
        groupId: group?.id ?? "",
        groupName: group?.name ?? "-",
        categoryId: item.category_id,
        category: cat?.name ?? "-",
        title: cat?.name,
        certificate: item.certificate,
        status: item.status,
        price: item.price ?? null,
      };
    });
  }, [specItems, groups]);


  /* ==========================
     Helpers
     ========================== */

  const internalResetModal = () => {
    setStep(1);
    setChosenGroupId(null);
    setChosenCategoryId(null);
    setChosenCategoryName(null);
    setSelectedCertificateIndex(null);
    setPriceInput("");
  };

  const getServiceImage = (s: TrainerServiceView) => {
    const group = groups.find((g) => g.id === s.groupId);
    const cat = group?.categories.find((c) => c.id === s.categoryId);

    const catSigned = cat ? cat.image_url : undefined;
    const fallbackCatSigned =
      group && group.categories[0]
        ? group.categories[0].image_url
        : undefined;

    return (
      catSigned ||
      fallbackCatSigned ||
      "https://via.placeholder.com/150"
    );
  };

  const chosenCategory = useMemo(
    () => findCategoryById(groups, chosenCategoryId),
    [groups, chosenCategoryId]
  );



  const renderStatusBadge = (status: ServiceStatus) => {
    if (status === "Verified") {
      return (
        <View className="flex-row items-center px-2 py-1 rounded-full bg-emerald-900/40">
          <CheckCircleIcon size={14} color="#4ade80" />
          <Text className="ml-1 text-[10px] text-emerald-300 font-medium">
            Verified
          </Text>
        </View>
      );
    }
    if (status === "Pending Delete") {
      return (
        <View className="flex-row items-center px-2 py-1 rounded-full bg-yellow-900/30">
          <ClockIcon size={14} color="#facc15" />
          <Text className="ml-1 text-[10px] text-yellow-300 font-medium">
            Pending Delete
          </Text>
        </View>
      );
    }
    return (
      <View className="flex-row items-center px-2 py-1 rounded-full bg-zinc-900 border border-[#E7CA66]/40">
        <ClockIcon size={14} color="#E7CA66" />
        <Text className="ml-1 text-[10px] text-[#E7CA66] font-medium">
          Pending Verify
        </Text>
      </View>
    );
  };

  /* ==========================
     Preview Sertifikat (Modal)
     ========================== */

  const handlePreviewCertificate = async (cert?: TrainerCertificate) => {
    if (!cert?.url) {
      Alert.alert("Tidak ada sertifikat", "Sertifikat tidak tersedia.");
      return;
    }

    try {
      setPreviewLoading(true);
      setPreviewVisible(true);

      const signedUrl = await getSignedUrl(cert.url, 'certificate');

      let type: "image" | "pdf" | "file" = "file";
      const lowerType = (cert.type || "").toLowerCase();

      if (lowerType === "image") {
        type = "image";
      } else if (lowerType === "pdf" || cert.url.toLowerCase().endsWith(".pdf")) {
        type = "pdf";
      }

      setPreviewUrl(signedUrl);
      setPreviewType(type);
    } catch (err) {
      logErrorToServer({
        error: err,
        tag: "spesialist:previewCertificate(error load certificate)"
      })

      setPreviewVisible(false);
      Alert.alert("Error", "Gagal memuat sertifikat.");
    } finally {
      setPreviewLoading(false);
    }
  };

  const closePreview = () => {
    setPreviewVisible(false);
    setPreviewUrl(null);
    setPreviewType(null);
    setPreviewLoading(false);
  };

  /* ==========================
     Save Service -> trainer_specializations
     ========================== */

  const handleSaveService = async () => {
    if (!trainerId) {
      Alert.alert("Error", "Akun trainer tidak ditemukan.");
      return;
    }
    if (!chosenGroupId || !chosenCategoryId || !chosenCategoryName) {
      Alert.alert("Lengkapi data", "Pilih jenis dan kategori terlebih dahulu.");
      return;
    }
    if (certificates.length === 0) {
      Alert.alert(
        "Sertifikat dibutuhkan",
        "Silakan upload sertifikat terlebih dahulu di halaman sertifikat."
      );
      return;
    }
    if (selectedCertificateIndex === null) {
      Alert.alert("Pilih sertifikat", "Silakan pilih satu sertifikat.");
      return;
    }

    const numericPrice = priceInput.replace(/[^0-9]/g, "");
    const price = Number(numericPrice);

    if (!price || isNaN(price) || price <= 0) {
      Alert.alert(
        "Harga tidak valid",
        "Masukkan harga per sesi yang valid (lebih dari 0)."
      );
      return;
    }

    // 🔥 VALIDASI: tidak boleh lebih dari price_per_session category
    const category = findCategoryById(groups, chosenCategoryId);
    if (
      category &&
      typeof category.price_per_session === "number" &&
      category.price_per_session > 0 &&
      price > category.price_per_session
    ) {
      Alert.alert(
        "Harga terlalu tinggi",
        `Maksimal harga per sesi untuk kategori ini adalah ${formatRupiah(
          category.price_per_session
        )}.`
      );
      return;
    }

    try {
      setSaving(true);

      const selectedCertificate = certificates[selectedCertificateIndex];

      const { error } = await supabase.from("trainer_specializations").insert({
        trainer_id: trainerId,
        category_id: chosenCategoryId,
        certificate: selectedCertificate,
        status: "pending",
        price,
      });

      if (error) {
        logErrorToServer({
          error: error,
          tag: "spesialist:saveService(error save jasa)",
        });
        Alert.alert("Gagal", "Gagal menyimpan jasa. Coba lagi.");
        return;
      }

      internalResetModal();
      setModalVisible(false);
      reloadSpecs();
    } catch (err) {
      logErrorToServer({
        error: err,
        tag: "spesialist:saveService(error save)",
      });
      Alert.alert("Error", "Terjadi kesalahan saat menyimpan.");
    } finally {
      setSaving(false);
    }
  };


  /* ==========================
     Ajukan Hapus -> status pending_delete
     ========================== */

  const requestDeleteService = async (id: string) => {
    try {
      const { error } = await supabase
        .from("trainer_specializations")
        .update({ status: "pending_delete" })
        .eq("id", id);

      if (error) {
        logErrorToServer({
          error: error,
          tag: "spesialist:deleteService(error delete)"
        })
        Alert.alert("Gagal", "Tidak dapat mengajukan hapus jasa.");
        return;
      }

      // 🔥 refresh lokal (di luar realtime)
      reloadSpecs();

      Alert.alert(
        "Permintaan hapus dikirim",
        "Jasa pelatihan akan dihapus setelah diverifikasi admin."
      );
    } catch (err) {
      logErrorToServer({
        error: err,
        tag: "spesialist:deleteService(error request delete)"
      })
      Alert.alert("Error", "Terjadi kesalahan saat mengajukan hapus.");
    }
  };


  /* ==========================
     Render
     ========================== */

  if (loading) {
    return (
      <LinearGradient
        colors={["#020202", "#0b0b0b", "#020202"]}
        style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
      >
        <Text className="text-[#E7CA66] text-sm">
          Memuat kategori, spesialisasi & sertifikat...
        </Text>
      </LinearGradient>
    );
  }

  return (
    <GradientPage>
      <BackHeader title="Category Trainer" backTo="/trainer/profile" />

      <View
        className="px-5"
        style={{
          flex: 1,
          paddingTop: Platform.OS === "ios" ? hp(1) : hp(3),
        }}
      >
        {/* HEADER */}
        <View
          style={{
            marginBottom: hp(2.5),
            marginTop: hp(1),
            paddingHorizontal: wp(2),
          }}
        >
          <View className="flex-row items-center mb-2">
            <View
              style={{
                width: wp(1.5),
                height: hp(2.3),
                borderRadius: 50,
                backgroundColor: "#E7CA66",
                marginRight: wp(2),
              }}
            />
            <Text
              style={{
                fontSize: wp(2.8),
                color: "#D1D1D1",
                letterSpacing: 1.2,
                textTransform: "uppercase",
              }}
            >
              Trainer Services
            </Text>
          </View>

          <Text
            style={{
              fontSize: wp(5),
              color: "#f5f5f5",
              fontWeight: "700",
              letterSpacing: 0.6,
            }}
          >
            Daftar Layananmu
          </Text>
        </View>

        {/* LIST */}
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingBottom: hp(12),
            paddingHorizontal: wp(2),
          }}
        >
          {services.length === 0 ? (
            <Animated.View
              entering={FadeInUp.duration(600)}
              className="items-center mt-14"
            >
              <LinearGradient
                colors={["#1c1c1c", "#101010"]}
                style={{
                  padding: wp(5),
                  borderRadius: 25,
                  borderWidth: 1,
                  borderColor: "#2a2a2a",
                }}
              >
                <Text className="text-gray-300 text-[14px] text-center leading-6">
                  Belum ada jasa terdaftar.{"\n"}
                  Tekan{" "}
                  <Text className="text-[#E7CA66] font-semibold">
                    Tambah Jasa
                  </Text>{" "}
                  untuk menambahkan layanan pertamamu.
                </Text>
              </LinearGradient>
            </Animated.View>
          ) : (
            services.map((s, idx) => (
              <Animated.View
                key={s.id}
                entering={ZoomIn.delay(idx * 80)}
                exiting={ZoomOut}
                style={{ marginBottom: hp(2.8) }}
              >
                <LinearGradient
                  colors={["#1b1b1b", "#0b0b0b"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={{
                    borderRadius: 26,
                    padding: 2,
                  }}
                >
                  <View
                    style={{
                      backgroundColor: "#111",
                      borderRadius: 26,
                      paddingVertical: hp(2.5),
                      paddingHorizontal: wp(3),
                      flexDirection: "row",
                      alignItems: "center",
                    }}
                  >
                    {/* Thumbnail */}
                    <View
                      style={{
                        width: wp(22),
                        height: wp(22),
                        borderRadius: 18,
                        overflow: "hidden",
                        backgroundColor: "#1b1b1b",
                      }}
                    >
                      <Image
                        source={{ uri: getServiceImage(s) }}
                        style={{ width: "100%", height: "100%" }}
                        resizeMode="cover"
                      />
                    </View>

                    {/* Content */}
                    <View style={{ flex: 1, marginLeft: wp(4) }}>
                      <View className="flex-row justify-between items-start">
                        <View style={{ flex: 1, paddingRight: wp(2) }}>
                          <Text
                            className="text-gray-100 font-semibold"
                            style={{
                              fontSize: wp(4.3),
                              marginBottom: 3,
                            }}
                            numberOfLines={2}
                          >
                            {s.title || s.category}
                          </Text>
                          <Text
                            className="text-[11px] text-zinc-400"
                            numberOfLines={1}
                          >
                            {s.groupName}
                          </Text>
                          {s.price != null && (
                            <Text className="text-[11px] text-[#E7CA66] mt-1">
                              {formatRupiah(s.price)} / Sesi
                            </Text>
                          )}
                        </View>
                        {renderStatusBadge(s.status)}
                      </View>

                      {/* Buttons */}
                      <View
                        className="flex-row items-center justify-between"
                        style={{ marginTop: hp(2) }}
                      >
                        <TouchableOpacity
                          onPress={() => handlePreviewCertificate(s.certificate)}
                          activeOpacity={0.8}
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            backgroundColor: "rgba(231,202,102,0.12)",
                            paddingVertical: hp(0.8),
                            paddingHorizontal: wp(3),
                            borderRadius: 12,
                          }}
                        >
                          <ArrowUpTrayIcon size={18} color="#E7CA66" />
                          <Text
                            style={{
                              marginLeft: wp(1),
                              fontSize: wp(3),
                              color: "#E7CA66",
                              fontWeight: "500",
                            }}
                          >
                            Lihat Sertifikat
                          </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          onPress={() => requestDeleteService(s.id)}
                          activeOpacity={0.8}
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            backgroundColor: "rgba(255,90,90,0.1)",
                            paddingVertical: hp(0.8),
                            paddingHorizontal: wp(3),
                            borderRadius: 12,
                          }}
                        >
                          <TrashIcon size={17} color="#f87171" />
                          <Text
                            style={{
                              marginLeft: wp(1),
                              fontSize: wp(3),
                              color: "#fca5a5",
                              fontWeight: "500",
                            }}
                          >
                            Hapus
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                </LinearGradient>
              </Animated.View>
            ))
          )}
        </ScrollView>

        {/* FLOATING BUTTON */}
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => {
            internalResetModal();
            setModalVisible(true);
          }}
          style={{
            position: "absolute",
            bottom: hp(3.5),
            alignSelf: "center",
            borderRadius: 50,
            overflow: "hidden",
          }}
        >
          <LinearGradient
            colors={["#E7CA66", "#D4A846"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              paddingHorizontal: wp(6),
              paddingVertical: hp(1.8),
              borderRadius: 50,
            }}
          >
            <PlusCircleIcon size={wp(5.5)} color="#111" />
            <Text
              style={{
                marginLeft: wp(1.2),
                fontSize: wp(3.7),
                fontWeight: "700",
                color: "#111",
              }}
            >
              Tambah Jasa
            </Text>
          </LinearGradient>
        </TouchableOpacity>
      </View>

      {/* MODAL TAMBAH JASA */}
      <Modal visible={modalVisible} transparent animationType="fade">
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
            {/* Step indicator */}
            <View className="mb-5">
              <Text className="text-[11px] text-zinc-500 tracking-wider mb-1">
                Langkah {step} dari 4
              </Text>
              <View className="h-1.5 w-full bg-zinc-900 rounded-full overflow-hidden">
                <View
                  style={{ width: `${(step / 4) * 100}%` }}
                  className="h-1.5 bg-[#E7CA66] rounded-full"
                />
              </View>
            </View>

            {/* STEP 1: Pilih Group */}
            {step === 1 && (
              <View>
                <Text className="text-gray-300 mb-3 text-xs">
                  Pilih jenis kategori utama.
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ paddingVertical: hp(0.8) }}
                >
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
                          colors={
                            active
                              ? ["#E7CA66", "#C79B44"]
                              : ["#1A1A1A", "#0E0E0E"]
                          }
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 1 }}
                          style={{
                            padding: 1,
                            borderRadius: 22,
                          }}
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
                            <Text
                              style={{
                                fontSize: wp(2.4),
                                marginTop: hp(0.5),
                                color: "#7A7A7A",
                              }}
                            >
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

            {/* STEP 2: Pilih Category */}
            {step === 2 && (
              <View>
                <Text className="text-gray-300 mb-3 text-xs">
                  Pilih subkategori yang ingin kamu tawarkan.
                </Text>
                <ScrollView
                  showsVerticalScrollIndicator={false}
                  style={{ maxHeight: hp(42) }}
                >
                  {groups
                    .find((g) => g.id === chosenGroupId)
                    ?.categories.map((c) => {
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
                            backgroundColor: active
                              ? "rgba(231,202,102,0.1)"
                              : "#0B0B0B",
                            borderWidth: 1.2,
                            borderColor: active ? "#E7CA66" : "#1C1C1C",
                          }}
                        >
                          <View className="flex-row items-center">
                            <Image
                              source={{ uri: thumb }}
                              style={{
                                width: wp(11),
                                height: wp(11),
                                borderRadius: 12,
                              }}
                            />
                            <View className="ml-3">
                              <Text className="text-gray-200 text-xs font-medium">
                                {c.name}
                              </Text>
                              <Text className="text-[9px] text-zinc-500">
                                Tekan untuk memilih
                              </Text>
                            </View>
                          </View>
                          {active && (
                            <CheckCircleIcon size={18} color="#E7CA66" />
                          )}
                        </TouchableOpacity>
                      );
                    })}
                </ScrollView>
              </View>
            )}

            {/* STEP 3: Pilih Sertifikat */}
            {step === 3 && (
              <View>
                {certificates.length === 0 ? (
                  <>
                    <Text className="text-gray-300 mb-3 text-xs">
                      Kamu belum mengunggah sertifikat apapun.
                    </Text>
                    <TouchableOpacity
                      onPress={() => {
                        internalResetModal();
                        setModalVisible(false);
                        router.push("/trainer/profile/verify/certificate");
                      }}
                      className="px-4 py-3 rounded-2xl bg-[#E7CA66]"
                    >
                      <Text className="text-xs font-semibold text-black text-center">
                        Upload Sertifikat Sekarang
                      </Text>
                    </TouchableOpacity>
                  </>
                ) : (
                  <>
                    <Text className="text-gray-300 mb-3 text-xs">
                      Pilih satu sertifikat yang akan dikaitkan dengan jasa ini.
                    </Text>
                    <ScrollView
                      style={{ maxHeight: hp(32) }}
                      showsVerticalScrollIndicator={false}
                    >
                      {certificates.map((c, idx) => {
                        const active = selectedCertificateIndex === idx;
                        return (
                          <TouchableOpacity
                            key={`${c.url}-${idx}`}
                            onPress={() => setSelectedCertificateIndex(idx)}
                            activeOpacity={0.9}
                            className="mb-2 p-3 rounded-2xl flex-row items-center justify-between"
                            style={{
                              backgroundColor: active
                                ? "rgba(231,202,102,0.1)"
                                : "#050505",
                              borderWidth: 1.2,
                              borderColor: active ? "#E7CA66" : "#1C1C1C",
                            }}
                          >
                            <View style={{ flex: 1, marginRight: 8 }}>
                              <Text className="text-[11px] text-[#E7CA66] font-semibold">
                                {c.title || "Sertifikat"}
                              </Text>
                              <Text
                                className="text-[9px] text-zinc-500"
                                numberOfLines={1}
                              >
                                {c.url}
                              </Text>
                              <Text className="text-[8px] text-zinc-500 mt-0.5">
                                {(c.type || "file").toUpperCase()}
                              </Text>
                            </View>
                            {active && (
                              <CheckCircleIcon size={18} color="#E7CA66" />
                            )}
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </>
                )}
              </View>
            )}

            {/* STEP 4: Harga + Review */}
            {step === 4 && (
              <View>
                <Text className="text-gray-300 mb-3 text-xs">
                  Atur harga per sesi & cek kembali sebelum dikirim.
                </Text>

                {/* Input Harga */}
                <View className="mb-3">
                  <Text className="text-[10px] text-zinc-400 mb-1">
                    Harga per sesi (dalam Rupiah)
                  </Text>
                  <TextInput
                    value={priceInput}
                    onChangeText={(text) =>
                      setPriceInput(formatRupiahInput(text))
                    }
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
                  {chosenCategory?.price_per_session && (
                    <Text className="text-[9px] text-zinc-500 mt-1">
                      Maksimal harga per sesi untuk kategori ini:{" "}
                      <Text className="text-[#E7CA66] font-semibold">
                        {formatRupiah(chosenCategory.price_per_session)}
                      </Text>
                    </Text>
                  )}
                </View>

                {/* Review */}
                <View className="bg-[#0B0B0B] rounded-2xl p-4 mb-2 border border-zinc-800">
                  <Text className="text-[10px] text-zinc-500">Jenis</Text>
                  <Text className="text-[12px] text-gray-200 font-medium">
                    {groups.find((g) => g.id === chosenGroupId)?.name}
                  </Text>

                  <Text className="text-[10px] text-zinc-500 mt-2">
                    Kategori
                  </Text>
                  <Text className="text-[12px] text-gray-200 font-medium">
                    {chosenCategoryName}
                  </Text>

                  <Text className="text-[10px] text-zinc-500 mt-2">
                    Sertifikat
                  </Text>
                  <Text className="text-[11px] text-[#E7CA66]">
                    {selectedCertificateIndex !== null
                      ? certificates[selectedCertificateIndex]?.title ||
                      certificates[selectedCertificateIndex]?.url
                      : "-"}
                  </Text>

                  <Text className="text-[10px] text-zinc-500 mt-2">
                    Harga per sesi
                  </Text>
                  <Text className="text-[12px] text-[#E7CA66] font-semibold">
                    {priceInput || "Belum diisi"}
                  </Text>
                </View>

                <Text className="text-[9px] text-zinc-500">
                  Setelah disimpan, status jasa akan{" "}
                  <Text className="text-[#E7CA66]">Pending Verify</Text> hingga
                  diverifikasi admin.
                </Text>
              </View>
            )}

            {/* Navigation Buttons */}
            <View className="mt-6 flex-row justify-between items-center">
              <TouchableOpacity
                onPress={() => {
                  if (step === 1) {
                    internalResetModal();
                    setModalVisible(false);
                  } else {
                    setStep((s) => Math.max(1, s - 1));
                  }
                }}
                className="px-5 py-2.5 rounded-2xl border border-zinc-700 bg-[#111]"
              >
                <Text className="text-[11px] text-gray-300">
                  {step === 1 ? "Batal" : "Kembali"}
                </Text>
              </TouchableOpacity>

              <View className="flex-row items-center">
                {step < 4 && (
                  <TouchableOpacity
                    onPress={() => {
                      if (step === 1 && !chosenGroupId) {
                        return Alert.alert(
                          "Pilih jenis kategori terlebih dahulu"
                        );
                      }
                      if (step === 2 && !chosenCategoryId) {
                        return Alert.alert("Pilih subkategori terlebih dahulu");
                      }
                      if (step === 3) {
                        if (certificates.length === 0) {
                          return Alert.alert(
                            "Sertifikat belum ada",
                            "Silakan upload sertifikat terlebih dahulu."
                          );
                        }
                        if (selectedCertificateIndex === null) {
                          return Alert.alert(
                            "Pilih sertifikat",
                            "Silakan pilih salah satu sertifikat."
                          );
                        }
                      }
                      setStep((s) => s + 1);
                    }}
                    className="px-6 py-2.5 rounded-2xl ml-2 bg-[#E7CA66]"
                    activeOpacity={0.9}
                    disabled={saving}
                  >
                    <Text className="text-[11px] font-semibold text-[#111]">
                      {saving ? "Memproses..." : "Lanjut"}
                    </Text>
                  </TouchableOpacity>
                )}

                {step === 4 && (
                  <TouchableOpacity
                    onPress={handleSaveService}
                    className="px-7 py-2.5 rounded-2xl ml-2 bg-[#C79B44]"
                    activeOpacity={0.9}
                    disabled={saving}
                  >
                    <Text className="text-[11px] font-semibold text-[#111]">
                      {saving ? "Menyimpan..." : "Simpan"}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          </Animated.View>
        </View>
      </Modal>

      {/* MODAL PREVIEW SERTIFIKAT */}
      <Modal
        visible={previewVisible}
        transparent
        animationType="fade"
        onRequestClose={closePreview}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.8)",
            justifyContent: "center",
            alignItems: "center",
            paddingHorizontal: 16,
          }}
        >
          <View
            style={{
              width: "100%",
              maxWidth: 900,
              maxHeight: "80%", // biar gak nempel bawah
              backgroundColor: "#050505",
              borderRadius: 20,
              padding: 10,
              borderWidth: 1,
              borderColor: "#27272a",
            }}
          >
            {/* Header */}
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 8,
                paddingHorizontal: 4,
              }}
            >
              <Text
                style={{
                  color: "#E7CA66",
                  fontSize: 12,
                  fontWeight: "600",
                }}
              >
                Pratinjau Sertifikat
              </Text>
              <TouchableOpacity
                onPress={closePreview}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text style={{ color: "#9ca3af", fontSize: 18 }}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* Preview Area (tengah) */}
            <View
              style={{
                flexGrow: 1,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {previewLoading && (
                <View
                  style={{
                    alignItems: "center",
                    justifyContent: "center",
                    paddingVertical: 24,
                  }}
                >
                  <ActivityIndicator size="small" color="#E7CA66" />
                  <Text
                    style={{
                      color: "#9ca3af",
                      fontSize: 11,
                      marginTop: 6,
                    }}
                  >
                    Memuat sertifikat...
                  </Text>
                </View>
              )}

              {!previewLoading && previewUrl && previewType === "image" && (
                <Image
                  source={{ uri: previewUrl }}
                  style={{
                    width: "100%",
                    maxHeight: 400,
                    borderRadius: 12,
                  }}
                  resizeMode="contain"
                />
              )}

              {!previewLoading && previewUrl && previewType === "pdf" && (
                <View
                  style={{
                    width: "100%",
                    height: 400, // tinggi fix, tetap center di card
                    borderRadius: 12,
                    overflow: "hidden",
                  }}
                >
                  <WebView
                    source={{ uri: previewUrl }}
                    style={{ flex: 1 }}
                  />
                </View>
              )}

              {!previewLoading && previewUrl && previewType === "file" && (
                <View
                  style={{
                    alignItems: "center",
                    justifyContent: "center",
                    paddingVertical: 24,
                  }}
                >
                  <Text
                    style={{
                      color: "#e5e7eb",
                      fontSize: 11,
                      textAlign: "center",
                      marginBottom: 10,
                    }}
                  >
                    Pratinjau langsung tidak tersedia untuk tipe file ini.
                  </Text>
                  <TouchableOpacity
                    onPress={() => Linking.openURL(previewUrl)}
                    style={{
                      paddingHorizontal: 16,
                      paddingVertical: 8,
                      borderRadius: 12,
                      backgroundColor: "#E7CA66",
                    }}
                  >
                    <Text
                      style={{
                        color: "#111",
                        fontSize: 11,
                        fontWeight: "600",
                      }}
                    >
                      Buka Sertifikat
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </View>
        </View>
      </Modal>

    </GradientPage>
  );
};

export default SpecializationScreen;
