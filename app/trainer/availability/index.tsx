import React, { useMemo, useState } from "react";
import { View, Text, TouchableOpacity, ScrollView, RefreshControl } from "react-native";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import HeaderActions, { useHeaderContentTop } from "@components/ui/BackChatHeader";
import { showAppAlert } from "@components/ui/AppAlert";
import { LockClosedIcon } from "react-native-heroicons/solid";
import { router, useLocalSearchParams } from "expo-router";

import { useAuthUserId } from "@hooks/useAuthUserId";
import { useVerificationStatus } from "@hooks/useVerificationStatus";
import { useSpecializationsRealtime } from "@hooks/useSpecializationsRealtime";
import { useTrainerAvailabilityRealtime, type AvailabilityRow } from "@hooks/trainer/useTrainerAvailabilityRealtime";
import { logErrorToServer } from "@lib/errorLogger";

import CategorySelect from "@components/trainer/availability/CategorySelect";
import ChipsMultiSelect from "@components/trainer/availability/ChipsMultiSelect";
import TimeRangePicker from "@components/trainer/availability/TimeRangePicker";
import AvailabilityCard from "@components/trainer/availability/AvailabilityCard";

import {
  daysList,
  dayLabelToInt,
  mapAvailabilityToOpenWorks,
  buildCategoryOptions,
  toHHMM,
  type OpenWork,
} from "@lib/trainerAvailabilityUtils";
import { C } from "@components/auth/AuthTokens";


const bookingTypes = ["Single", "Couple", "Group", "Corporate"];
const durationOptions = [30, 60, 90];

const TrainerAvailabilityScreen: React.FC = () => {
  const headerTop = useHeaderContentTop();
  const { categoryId: categoryIdParam } = useLocalSearchParams<{ categoryId?: string }>();
  const {userId, loading} = useAuthUserId();
  const { status: verifStatus, loading: verifLoading } = useVerificationStatus();

  const { items: specs, loading: specsLoading, reload: reloadSpecs } = useSpecializationsRealtime(userId ?? undefined);

  const { items: availabilityItems, loading: availLoading, upsert, remove, reload: reloadAvailability } =
    useTrainerAvailabilityRealtime(userId ?? undefined);

  const [refreshing, setRefreshing] = useState(false);
  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([reloadSpecs?.(), reloadAvailability?.()]);
    } finally {
      setRefreshing(false);
    }
  };

  const { options: categoryOptions, labelMap: categoryLabelMap } = useMemo(
    () => buildCategoryOptions(specs as any[]),
    [specs]
  );

  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);

  const openWorks: OpenWork[] = useMemo(
    () => mapAvailabilityToOpenWorks((availabilityItems || []) as AvailabilityRow[], categoryLabelMap),
    [availabilityItems, categoryLabelMap]
  );

  const [selectedBookings, setSelectedBookings] = useState<string[]>([]);
  const [selectedDays, setSelectedDays] = useState<string[]>([]);

  const [startTime, setStartTime] = useState(() => {
    const d = new Date();
    d.setHours(8, 0, 0, 0);
    return d;
  });

  const [endTime, setEndTime] = useState(() => {
    const d = new Date();
    d.setHours(17, 0, 0, 0);
    return d;
  });

  const [editingId, setEditingId] = useState<string | null>(null);
  const [timePickerOpen, setTimePickerOpen] = useState(false);
  const [durationMinutes, setDurationMinutes] = useState(60);

  // deep-link dari Service Setting ("Edit") — flag saja di sini, diterapkan setelah handleEdit didefinisikan di bawah
  const appliedCategoryParamRef = React.useRef(false);

  const resetForm = () => {
    setSelectedCategoryId(null);
    setSelectedBookings([]);
    setSelectedDays([]);
    const s = new Date();
    s.setHours(8, 0, 0, 0);
    const e = new Date();
    e.setHours(17, 0, 0, 0);
    setStartTime(s);
    setEndTime(e);
    setEditingId(null);
    setDurationMinutes(60);
  };

  const handleSave = async () => {
    if (!userId) return showAppAlert({ type: "error", title: "Error", message: "Silakan login ulang." });
    if (!selectedCategoryId) return showAppAlert({ type: "warning", title: "Peringatan", message: "Pilih kategori layanan terlebih dahulu." });
    if (selectedDays.length === 0) return showAppAlert({ type: "warning", title: "Peringatan", message: "Pilih minimal 1 hari." });
    if (selectedBookings.length === 0) return showAppAlert({ type: "warning", title: "Peringatan", message: "Pilih minimal 1 tipe booking." });

    const start = toHHMM(startTime) + ":00";
    const end = toHHMM(endTime) + ":00";

    const toMin = (d: Date) => d.getHours() * 60 + d.getMinutes();
    const dur = toMin(endTime) - toMin(startTime);

    if (dur <= 0) return showAppAlert({ type: "error", title: "Waktu tidak valid", message: "Jam selesai harus lebih besar dari jam mulai." });
    if (dur < 30) return showAppAlert({ type: "error", title: "Terlalu pendek", message: "Durasi minimal 30 menit." });

    // Harga per sesi & Package Sessions sekarang diatur per tipe booking di Service
    // Setting (AddEditServiceModal) — layar ini cuma jadwal hari/jam, jadi nilai
    // yang sudah tersimpan (kalau ada baris existing) dipertahankan apa adanya.
    const existingRow = editingId ? availabilityItems.find((r) => r.id === editingId) : undefined;

    try {
      await upsert({
        id: editingId ?? undefined,
        trainer_id: userId,
        service_category_id: selectedCategoryId,
        days: selectedDays.map(dayLabelToInt),
        start_time: start,
        end_time: end,
        booking_types: selectedBookings,
        session_packages: (existingRow?.session_packages as any) ?? [],
        prices_by_type: existingRow?.prices_by_type ?? {},
        session_duration_minutes: durationMinutes,
      } as any);

      resetForm();
      showAppAlert({ type: "success", title: "Berhasil", message: `Jadwal ${editingId ? "diperbarui" : "disimpan"}!` });
    } catch (e: any) {
      logErrorToServer({ error: e, tag: "TrainerAvailabilityScreen:handleSave" });
      showAppAlert({ type: "error", title: "Error", message: "Gagal menyimpan jadwal." });
    }
  };

  const handleEdit = (item: OpenWork) => {
  setSelectedCategoryId(item.serviceCategoryId);
  setSelectedDays(item.days);
  setEditingId(item.id);
  setSelectedBookings(item.bookingTypes || []);
  setDurationMinutes(item.durationMinutes || 60);

  const [sh, sm] = item.start.split(":").map(Number);
  const [eh, em] = item.end.split(":").map(Number);

  const s = new Date();
  s.setHours(sh, sm, 0, 0);
  const e = new Date();
  e.setHours(eh, em, 0, 0);

  setStartTime(s);
  setEndTime(e);
};

  // deep-link dari Service Setting ("Edit") — prefill kategori + jadwal existing sekali saat data sudah termuat
  React.useEffect(() => {
    if (appliedCategoryParamRef.current) return;
    if (!categoryIdParam || !categoryOptions.length) return;
    if (!categoryOptions.some((c) => c.id === categoryIdParam)) return;

    appliedCategoryParamRef.current = true;
    const existing = openWorks.find((w) => w.serviceCategoryId === categoryIdParam);
    if (existing) {
      handleEdit(existing);
    } else {
      setSelectedCategoryId(categoryIdParam);
    }
  }, [categoryIdParam, categoryOptions, openWorks]);

  const handleDelete = (id: string) => {
    showAppAlert({
      type: "warning",
      title: "Hapus Jadwal",
      message: "Yakin ingin menghapus?",
      actions: [
        { label: "Batal", style: "cancel" },
        {
          label: "Hapus",
          style: "destructive",
          onPress: async () => {
            try {
              await remove(id);
            } catch (e) {
              logErrorToServer({ error: e, tag: "TrainerAvailabilityScreen:handleDelete" });
              showAppAlert({ type: "error", title: "Error", message: "Gagal menghapus jadwal." });
            }
          },
        },
      ],
    });
  };

  if (!verifLoading && verifStatus !== "approved") {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <HeaderActions backTo="/trainer" title="Availability" hideChat forceDark />
        <View style={{ flex: 1, paddingTop: headerTop, alignItems: "center", justifyContent: "center", paddingHorizontal: 24 }}>
          <View style={{ width: 72, height: 72, borderRadius: 36, alignItems: "center", justifyContent: "center", backgroundColor: "#2F2821", borderWidth: 1, borderColor: "#E0974D40", marginBottom: 16 }}>
            <LockClosedIcon size={32} color="#E0974D" />
          </View>
          <Text style={{ color: C.textPrimary, fontWeight: "800", fontSize: 16, textAlign: "center" }}>Butuh Verifikasi</Text>
          <Text style={{ color: C.textSecondary, fontSize: 13, textAlign: "center", marginTop: 8, lineHeight: 19 }}>
            Selesaikan verifikasi akun trainer untuk mengatur ketersediaan jadwal.
          </Text>
          <TouchableOpacity
            onPress={() => router.push("/trainer/profile/verify")}
            style={{ marginTop: 20, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 30, backgroundColor: C.primary }}
          >
            <Text style={{ color: C.bg, fontWeight: "800", fontSize: 13 }}>Verifikasi Sekarang</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <HeaderActions backTo="/trainer" title="Availability" hideChat forceDark />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: headerTop, paddingHorizontal: wp(5), paddingBottom: 60 }}
        scrollEnabled={!timePickerOpen}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={C.primary} colors={[C.primary]} />}
      >
        <View
          className="p-5 rounded-2xl mb-6 border"
          style={{ backgroundColor: C.surface, borderColor: C.border }}
        >
          <CategorySelect
            label="Pilih Kategori Layanan"
            loading={specsLoading}
            options={categoryOptions}
            valueId={selectedCategoryId}
            onChange={(id) => setSelectedCategoryId(id)}
            placeholder="Pilih kategori pelatihan"
          />

          <ChipsMultiSelect
            title="Tipe Booking yang Dibuka"
            items={bookingTypes}
            value={selectedBookings}
            onChange={setSelectedBookings}
          />

          <View style={{ marginTop: hp(2) }}>
            <Text style={{ color: C.textSecondary, fontWeight: "600", marginBottom: 8 }}>
              Durasi per Sesi
            </Text>
            <View style={{ flexDirection: "row", gap: 10 }}>
              {durationOptions.map((d) => {
                const selected = durationMinutes === d;
                return (
                  <TouchableOpacity
                    key={d}
                    activeOpacity={0.85}
                    onPress={() => setDurationMinutes(d)}
                    style={{
                      flex: 1,
                      paddingVertical: hp(1.4),
                      borderRadius: 14,
                      alignItems: "center",
                      borderWidth: 1.2,
                      backgroundColor: selected ? C.primarySurface : C.surfaceAlt,
                      borderColor: selected ? C.primary : C.border,
                    }}
                  >
                    <Text style={{ color: selected ? C.primary : C.textPrimary, fontWeight: "600" }}>{d} min</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={{ marginTop: hp(2.5), marginBottom: hp(2.5), padding: 12, borderRadius: 14, backgroundColor: C.surfaceAlt, borderWidth: 1, borderColor: C.border }}>
            <Text style={{ color: C.textSecondary, fontSize: 13, lineHeight: 19 }}>
              Harga per sesi & Package Sessions sekarang diatur per tipe booking di menu{" "}
              <Text style={{ color: C.primary, fontWeight: "700" }}>Service Setting</Text>.
            </Text>
          </View>

          <ChipsMultiSelect title="Pilih Hari" items={daysList} value={selectedDays} onChange={setSelectedDays} />

          <TimeRangePicker
            startTime={startTime}
            endTime={endTime}
            onChangeStart={setStartTime}
            onChangeEnd={setEndTime}
            onOpenChange={setTimePickerOpen}
          />

          <TouchableOpacity
            onPress={handleSave}
            activeOpacity={0.9}
            style={{ marginTop: 28, borderRadius: 999, paddingVertical: 14, alignItems: "center", justifyContent: "center", backgroundColor: C.primary }}
          >
            <Text style={{ color: C.bg, fontWeight: "700", fontSize: 17 }}>{editingId ? "Perbarui Jadwal" : "Simpan Jadwal"}</Text>
          </TouchableOpacity>
        </View>

        <Text style={{ color: C.primary, fontWeight: "600", fontSize: 20, marginBottom: 12 }}>Jadwal Anda</Text>

        {availLoading ? (
          <Text style={{ textAlign: "center", marginTop: 16, color: C.textSecondary }}>Memuat jadwal…</Text>
        ) : openWorks.length === 0 ? (
          <Text style={{ textAlign: "center", marginTop: 16, color: C.textSecondary }}>Belum ada jadwal.</Text>
        ) : (
          openWorks.map((item) => (
            <AvailabilityCard
              key={item.id}
              item={item}
              onEdit={() => handleEdit(item)}
              onDelete={() => handleDelete(item.id)}
            />
          ))
        )}
      </ScrollView>
    </View>
  );
};

export default TrainerAvailabilityScreen;
