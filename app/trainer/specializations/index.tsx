import React, { useMemo, useState } from "react";
import { View, Text, ScrollView, Platform, TextInput, TouchableOpacity, RefreshControl } from "react-native";
import { MagnifyingGlassIcon, PlusIcon } from "react-native-heroicons/solid";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { supabase } from "@lib/supabase";
import GradientPage from "@ui/GradientPage";
import BackHeader from "@ui/BackHeader";
import { showAppAlert } from "@components/ui/AppAlert";

import { useCategoriesRealtime, type CategoryGroup } from "@hooks/useCategoriesRealtime";
import { useSpecializationsRealtime } from "@hooks/useSpecializationsRealtime";
import { useTrainerAvailabilityRealtime } from "@hooks/trainer/useTrainerAvailabilityRealtime";
import { useCertificatePreview } from "@hooks/useCertificatePreview";
import { useAuthUserId } from "@hooks/useAuthUserId";
import { useTrainerCertificates } from "@hooks/trainer/useTrainerCertificates";

import type { TrainerServiceView } from "@components/trainer/specialist/types";

import { getSignedUrl } from "@lib/getBucketUrl";

import TrainerServiceCard from "@components/trainer/specialist/TrainerServiceCard";
import TrainerServiceEmptyState from "@components/trainer/specialist/TrainerServiceEmptyState";
import AddServiceModal from "@components/trainer/specialist/AddServiceModal";
import CertificatePreviewModal from "@components/trainer/specialist/CertificatePreviewModal";
import { useTheme } from "@hooks/useTheme";
import { insertTrainerSpecialization } from "@lib/trainer/specializationActions";
import { useTranslation } from "@lib/i18n/useTranslation";

const buildServices = (
  specItems: any[],
  groups: CategoryGroup[],
  availabilityByCategory: Map<string, { durationMinutes: number; bookingTypes: string[] }>
): TrainerServiceView[] => {
  if (!groups.length) return [];
  if (!specItems?.length) return [];

  return specItems.map((item) => {
    let group: CategoryGroup | undefined;
    let cat: any | undefined;

    for (const g of groups) {
      const found = g.categories.find((c: any) => c.id === item.category_id);
      if (found) {
        group = g;
        cat = found;
        break;
      }
    }

    const avail = availabilityByCategory.get(String(item.category_id));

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
      isActive: item.is_active !== false,
      durationMinutes: avail?.durationMinutes ?? item.session_minutes ?? null,
      bookingTypes: avail?.bookingTypes ?? [],
    };
  });
};

const SpecializationScreen: React.FC = () => {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const certPreview = useCertificatePreview(getSignedUrl, "certificate");

  const { userId: trainerId, loading: loadingAuth } = useAuthUserId();
  const { groups, loading: loadingCategories } = useCategoriesRealtime();
  const { certificates, loading: loadingCert, reload: reloadCerts } = useTrainerCertificates(trainerId);

  const { items: specItems, loading: loadingSpecs, reload: reloadSpecs, setActive } = useSpecializationsRealtime(trainerId || undefined);
  const { items: availabilityItems, reload: reloadAvailability } = useTrainerAvailabilityRealtime(trainerId || undefined);

  const [modalVisible, setModalVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([reloadSpecs?.(), reloadAvailability?.(), reloadCerts?.()]);
    } finally {
      setRefreshing(false);
    }
  };

  const loading = loadingAuth || loadingCategories || loadingSpecs || loadingCert;

  const availabilityByCategory = useMemo(() => {
    const map = new Map<string, { durationMinutes: number; bookingTypes: string[] }>();
    (availabilityItems || []).forEach((row: any) => {
      const catId = row.service_category_id ? String(row.service_category_id) : null;
      if (!catId || map.has(catId)) return;
      map.set(catId, {
        durationMinutes: Number(row.session_duration_minutes) || 60,
        bookingTypes: Array.isArray(row.booking_types) ? row.booking_types : [],
      });
    });
    return map;
  }, [availabilityItems]);

  const services: TrainerServiceView[] = useMemo(
    () => buildServices(specItems as any[], groups, availabilityByCategory),
    [specItems, groups, availabilityByCategory]
  );

  const filteredServices = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return services;
    return services.filter(
      (s) => s.category.toLowerCase().includes(q) || s.groupName.toLowerCase().includes(q)
    );
  }, [services, search]);

  const toggleActive = async (id: string, next: boolean) => {
    try {
      await setActive(id, next);
    } catch (err) {
      logErrorToServer({ error: err, tag: "spesialist:toggleActive" });
      showAppAlert({ type: "error", title: "Error", message: "Gagal mengubah status aktif jasa." });
    }
  };

  const requestDeleteService = async (id: string) => {
    const target = services.find((s) => s.id === id);
    const ok = await new Promise<boolean>((res) =>
      showAppAlert({
        type: "warning",
        title: "Hapus Jasa",
        message: `Ajukan hapus jasa "${target?.category ?? "ini"}"? Permintaan akan diproses admin dan tidak bisa dibatalkan setelah dikirim.`,
        actions: [
          { label: "Batal", style: "cancel", onPress: () => res(false) },
          { label: "Hapus", style: "destructive", onPress: () => res(true) },
        ],
      })
    );
    if (!ok) return;
    try {
      const { error } = await supabase.from("trainer_specializations").update({ status: "pending_delete" }).eq("id", id);
      if (error) {
        logErrorToServer({ error, tag: "spesialist:deleteService(error delete)" });
        showAppAlert({ type: "error", title: "Gagal", message: "Tidak dapat mengajukan hapus jasa." });
        return;
      }
      reloadSpecs();
      showAppAlert({ type: "success", title: "Permintaan hapus dikirim", message: "Jasa pelatihan akan dihapus setelah diverifikasi admin." });
    } catch (err) {
      logErrorToServer({ error: err, tag: "spesialist:deleteService(error request delete)" });
      showAppAlert({ type: "error", title: "Error", message: "Terjadi kesalahan saat mengajukan hapus." });
    }
  };

  const saveService = async (payload: {
    groupId: string;
    categoryId: string;
    categoryName: string;
    certificate: any;
    price: number;
  }) => {
    if (!trainerId) {
      showAppAlert({ type: "error", title: "Error", message: "Akun trainer tidak ditemukan." });
      return;
    }

    try {
      setSaving(true);

      try {
        await insertTrainerSpecialization({
          trainerId,
          categoryId: payload.categoryId,
          certificate: payload.certificate,
          price: payload.price,
        });
      } catch (error) {
        logErrorToServer({ error, tag: "spesialist:saveService(error save jasa)" });
        showAppAlert({ type: "error", title: "Gagal", message: "Gagal menyimpan jasa. Coba lagi." });
        return;
      }

      setModalVisible(false);
      reloadSpecs();
      reloadCerts();
    } catch (err) {
      logErrorToServer({ error: err, tag: "spesialist:saveService(error save)" });
      showAppAlert({ type: "error", title: "Error", message: "Terjadi kesalahan saat menyimpan." });
    } finally {
      setSaving(false);
    }
  };

  // AddServiceModal dirender sekali di root (Fragment stabil), BUKAN di dalam cabang `loading`
  // vs cabang normal — kalau modal ikut jadi bagian dari salah satu cabang, React meng-unmount
  // & membuat instance baru tiap kali root element berpindah antar cabang (mis. `loadingCert`
  // berkedip true sebentar setelah upload sertifikat baru memanggil reloadCerts), yang mereset
  // seluruh state wizard-nya (step, kategori terpilih, dst) ke awal.
  return (
    <>
      {loading ? (
        <LinearGradient
          colors={colors.gradient}
          style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
        >
          <Text className="text-[#E7CA66] text-sm">Memuat kategori, spesialisasi & sertifikat...</Text>
        </LinearGradient>
      ) : (
        <GradientPage>
          <BackHeader
            title={t("serviceSetting", "title")}
            backTo="/trainer/profile"
            rightElement={
              <TouchableOpacity
                onPress={() => setModalVisible(true)}
                activeOpacity={0.85}
                style={{ flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "#E7CA66", borderRadius: 999, paddingHorizontal: wp(3.2), paddingVertical: hp(0.9) }}
              >
                <PlusIcon size={14} color="#1C1C1C" />
                <Text style={{ color: "#1C1C1C", fontWeight: "700", fontSize: wp(3.2) }}>{t("serviceSetting", "addService")}</Text>
              </TouchableOpacity>
            }
          />

          <View className="px-5" style={{ flex: 1, paddingTop: Platform.OS === "ios" ? hp(1) : hp(3) }}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                marginHorizontal: wp(2),
                marginTop: hp(1),
                marginBottom: hp(2),
                paddingHorizontal: wp(4),
                paddingVertical: hp(1.2),
                borderRadius: 16,
                backgroundColor: colors.surfaceMuted,
                borderWidth: 1,
                borderColor: colors.border,
              }}
            >
              {/* Figma: ikon kaca pembesar di kanan input, bukan kiri */}
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder={t("serviceSetting", "searchService")}
                placeholderTextColor={colors.placeholder}
                style={{ flex: 1, marginRight: wp(2), color: colors.text, fontSize: wp(3.5) }}
              />
              <MagnifyingGlassIcon size={18} color={colors.subtext} />
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: hp(12), paddingHorizontal: wp(2) }}
              refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor="#E7CA66" colors={["#E7CA66"]} />}
            >
              {filteredServices.length === 0 ? (
                <TrainerServiceEmptyState />
              ) : (
                filteredServices.map((s, idx) => (
                  <TrainerServiceCard
                    key={s.id}
                    item={s}
                    index={idx}
                    onPressPreview={(cert) => certPreview.open(cert)}
                    onPressDelete={(id) => requestDeleteService(id)}
                    onPressEdit={(categoryId) => router.push(`/trainer/availability?categoryId=${categoryId}` as any)}
                    onToggleActive={(id, next) => toggleActive(id, next)}
                  />
                ))
              )}
            </ScrollView>
          </View>

          <CertificatePreviewModal {...certPreview.modalProps} />
        </GradientPage>
      )}

      <AddServiceModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        groups={groups}
        certificates={certificates}
        trainerId={trainerId}
        onCertificatesChanged={reloadCerts}
        saving={saving}
        onSubmit={saveService}
      />
    </>
  );
};

export default SpecializationScreen;
