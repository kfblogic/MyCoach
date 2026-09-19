import React, { useMemo, useState } from "react";
import { View, Text, ScrollView, TextInput, TouchableOpacity, RefreshControl } from "react-native";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { supabase } from "@lib/supabase";
import { C, F } from "@components/auth/AuthTokens";
import HeaderActions, { useHeaderContentTop } from "@ui/BackChatHeader";
import { showAppAlert } from "@components/ui/AppAlert";
import { logErrorToServer } from "@lib/errorLogger";
import { SearchIcon, AddIcon } from "@lib/icons";

import { useCategoriesRealtime, type CategoryGroup } from "@hooks/useCategoriesRealtime";
import { useSpecializationsRealtime } from "@hooks/useSpecializationsRealtime";
import { useTrainerAvailabilityRealtime } from "@hooks/trainer/useTrainerAvailabilityRealtime";
import { useAuthUserId } from "@hooks/useAuthUserId";
import { useTrainerCertificates } from "@hooks/trainer/useTrainerCertificates";

import type { TrainerServiceView } from "@components/trainer/specialist/types";

import TrainerServiceCard from "@components/trainer/specialist/TrainerServiceCard";
import TrainerServiceEmptyState from "@components/trainer/specialist/TrainerServiceEmptyState";
import AddEditServiceModal from "@components/trainer/specialist/AddEditServiceModal";
import { insertTrainerSpecialization, DuplicateCategoryError } from "@lib/trainer/specializationActions";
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
  const headerTop = useHeaderContentTop();
  const { t } = useTranslation();

  const { userId: trainerId, loading: loadingAuth } = useAuthUserId();
  const { groups, loading: loadingCategories } = useCategoriesRealtime();
  const { certificates, loading: loadingCert, reload: reloadCerts } = useTrainerCertificates(trainerId);

  const { items: specItems, loading: loadingSpecs, reload: reloadSpecs, setActive } = useSpecializationsRealtime(trainerId || undefined);
  const { items: availabilityItems, reload: reloadAvailability, upsert: upsertAvailability } = useTrainerAvailabilityRealtime(trainerId || undefined);

  const [editingService, setEditingService] = useState<TrainerServiceView | null>(null);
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

  // Satu kategori cuma boleh punya 1 layanan — dipakai AddEditServiceModal utk
  // mengunci kategori yang sudah ada dari daftar Add (harus lewat Edit).
  const usedCategoryIds = useMemo(() => new Set(services.map((s) => s.categoryId)), [services]);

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
        message: `Hapus jasa "${target?.category ?? "ini"}"? Tindakan ini tidak bisa dibatalkan.`,
        actions: [
          { label: "Batal", style: "cancel", onPress: () => res(false) },
          { label: "Hapus", style: "destructive", onPress: () => res(true) },
        ],
      })
    );
    if (!ok) return;
    try {
      // Langsung dihapus — tidak lagi lewat status "pending_delete" + antrean
      // persetujuan admin (sama seperti pembuatan layanan, sudah tidak butuh
      // admin sejak perubahan status insert jadi "approved").
      const { error } = await supabase.from("trainer_specializations").delete().eq("id", id);
      if (error) {
        logErrorToServer({ error, tag: "spesialist:deleteService(error delete)" });
        showAppAlert({ type: "error", title: "Gagal", message: "Tidak dapat menghapus jasa." });
        return;
      }
      // Hapus juga baris availability kategori itu — tanpa ini barisnya yatim, tetap
      // dibaca customer, dan menambah kategori yang sama lagi melanggar unique constraint.
      if (trainerId && target?.categoryId) {
        await supabase
          .from("trainer_availability")
          .delete()
          .eq("trainer_id", trainerId)
          .eq("service_category_id", target.categoryId);
        reloadAvailability();
      }
      reloadSpecs();
      showAppAlert({ type: "success", title: "Berhasil", message: "Jasa pelatihan berhasil dihapus." });
    } catch (err) {
      logErrorToServer({ error: err, tag: "spesialist:deleteService(error request delete)" });
      showAppAlert({ type: "error", title: "Error", message: "Terjadi kesalahan saat menghapus jasa." });
    }
  };

  const closeServiceModal = () => {
    setModalVisible(false);
    setEditingService(null);
  };

  const submitAdd = async (payload: {
    categoryId: string;
    certificate: any;
    price: number;
    pricesByType: Record<string, number>;
    bookingTypes: string[];
    durationMinutes: number;
    sessionPackages: any[];
    days: number[];
    startTime: string;
    endTime: string;
  }) => {
    if (!trainerId) {
      showAppAlert({ type: "error", title: "Error", message: "Akun trainer tidak ditemukan." });
      return;
    }
    try {
      setSaving(true);
      await insertTrainerSpecialization({
        trainerId,
        categoryId: payload.categoryId,
        certificate: payload.certificate,
        price: payload.price,
      });
      // Baris availability kategori ini bisa saja masih ada (sisa lama) — update, bukan insert
      // (unique trainer+kategori), supaya menambah ulang kategori tidak gagal.
      const orphanRow = availabilityItems.find((r) => String(r.service_category_id) === String(payload.categoryId));
      await upsertAvailability({
        id: orphanRow?.id,
        trainer_id: trainerId,
        service_category_id: payload.categoryId,
        days: payload.days,
        start_time: payload.startTime,
        end_time: payload.endTime,
        booking_types: payload.bookingTypes,
        session_packages: payload.sessionPackages,
        prices_by_type: payload.pricesByType,
        session_duration_minutes: payload.durationMinutes,
      } as any);
      closeServiceModal();
      reloadSpecs();
      reloadCerts();
      reloadAvailability();
    } catch (err) {
      if (err instanceof DuplicateCategoryError) {
        closeServiceModal();
        showAppAlert({
          type: "warning",
          title: "Kategori Sudah Terdaftar",
          message:
            "Layanan untuk kategori ini sudah kamu buat sebelumnya. Untuk menambah tipe sesi atau mengubah paket, silakan buka Edit pada layanan yang sudah ada — bukan membuat entri baru.",
          actions: [{ label: "Mengerti" }],
        });
        return;
      }
      logErrorToServer({ error: err, tag: "spesialist:submitAdd" });
      showAppAlert({ type: "error", title: "Gagal", message: "Gagal menyimpan jasa. Coba lagi." });
    } finally {
      setSaving(false);
    }
  };

  const submitEdit = async (payload: {
    specializationId: string;
    availabilityId: string | null;
    categoryId: string;
    price: number;
    pricesByType: Record<string, number>;
    bookingTypes: string[];
    durationMinutes: number;
    sessionPackages: any[];
    days: number[];
    startTime: string;
    endTime: string;
  }) => {
    if (!trainerId) return;
    try {
      setSaving(true);
      const { error } = await supabase.from("trainer_specializations").update({ price: payload.price }).eq("id", payload.specializationId);
      if (error) throw error;

      await upsertAvailability({
        id: payload.availabilityId ?? undefined,
        trainer_id: trainerId,
        service_category_id: payload.categoryId,
        days: payload.days,
        start_time: payload.startTime,
        end_time: payload.endTime,
        booking_types: payload.bookingTypes,
        session_packages: payload.sessionPackages,
        prices_by_type: payload.pricesByType,
        session_duration_minutes: payload.durationMinutes,
      } as any);

      closeServiceModal();
      reloadSpecs();
      reloadAvailability();
      showAppAlert({ type: "success", title: "Berhasil", message: "Layanan diperbarui." });
    } catch (err) {
      logErrorToServer({ error: err, tag: "spesialist:submitEdit" });
      showAppAlert({ type: "error", title: "Gagal", message: "Gagal menyimpan perubahan. Coba lagi." });
    } finally {
      setSaving(false);
    }
  };

  // AddEditServiceModal dirender sekali di root (Fragment stabil), BUKAN di dalam cabang
  // `loading` vs cabang normal — kalau modal ikut jadi bagian dari salah satu cabang, React
  // meng-unmount & membuat instance baru tiap kali root element berpindah antar cabang (mis.
  // `loadingCert` berkedip true sebentar setelah reload sertifikat), yang mereset state modal.
  const editingAvailabilityRow = editingService
    ? availabilityItems.find((r) => String(r.service_category_id) === String(editingService.categoryId)) ?? null
    : null;

  return (
    <>
      {loading ? (
        <View style={{ flex: 1, backgroundColor: C.bg, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ color: C.primary, fontSize: wp(3.5) }}>Memuat kategori, spesialisasi & sertifikat...</Text>
        </View>
      ) : (
        <View style={{ flex: 1, backgroundColor: C.bg }}>
          <HeaderActions backTo="/trainer/profile" hideChat forceDark />

          <View style={{ flex: 1, paddingHorizontal: wp(5), paddingTop: headerTop }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: hp(2) }}>
              <Text style={{ color: C.textPrimary, fontFamily: F.heading, fontSize: wp(5.5) }}>{t("serviceSetting", "title").toUpperCase()}</Text>
              <TouchableOpacity
                onPress={() => { setEditingService(null); setModalVisible(true); }}
                activeOpacity={0.85}
                style={{ flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: C.primary, borderRadius: 999, paddingHorizontal: wp(3.2), paddingVertical: hp(0.9) }}
              >
                <AddIcon size={14} color={C.bg} />
                <Text style={{ color: C.bg, fontWeight: "700", fontSize: wp(3.2) }}>{t("serviceSetting", "addService")}</Text>
              </TouchableOpacity>
            </View>

            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                marginBottom: hp(2),
                paddingHorizontal: wp(4),
                paddingVertical: hp(1.2),
                borderRadius: 16,
                backgroundColor: C.surface,
                borderWidth: 1,
                borderColor: C.border,
              }}
            >
              {/* Figma: ikon kaca pembesar di kanan input, bukan kiri */}
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder={t("serviceSetting", "searchService")}
                placeholderTextColor={C.placeholder}
                style={{ flex: 1, marginRight: wp(2), color: C.textPrimary, fontSize: wp(3.5) }}
              />
              <SearchIcon size={18} color={C.textSecondary} />
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: hp(12) }}
              refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={C.primary} colors={[C.primary]} />}
            >
              {filteredServices.length === 0 ? (
                <TrainerServiceEmptyState />
              ) : (
                filteredServices.map((s, idx) => (
                  <TrainerServiceCard
                    key={s.id}
                    item={s}
                    index={idx}
                    onPressDelete={(id) => requestDeleteService(id)}
                    onPressEdit={() => { setEditingService(s); setModalVisible(true); }}
                    onToggleActive={(id, next) => toggleActive(id, next)}
                  />
                ))
              )}
            </ScrollView>
          </View>
        </View>
      )}

      <AddEditServiceModal
        visible={modalVisible}
        onClose={closeServiceModal}
        groups={groups}
        certificates={certificates as any}
        trainerId={trainerId}
        editing={editingService}
        existingAvailability={editingAvailabilityRow}
        saving={saving}
        usedCategoryIds={usedCategoryIds}
        onEditExisting={(categoryId) => {
          const target = services.find((s) => s.categoryId === categoryId);
          if (target) {
            setEditingService(target);
            setModalVisible(true);
          }
        }}
        onSubmitAdd={submitAdd}
        onSubmitEdit={submitEdit}
        onDelete={(id) => { closeServiceModal(); requestDeleteService(id); }}
        onToggleActive={(id, next) => toggleActive(id, next)}
      />
    </>
  );
};

export default SpecializationScreen;
