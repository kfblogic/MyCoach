import React, { useMemo, useState } from "react";
import { View, Text, TextInput, TouchableOpacity, ScrollView, RefreshControl } from "react-native";
import { supabase } from "@lib/supabase";
import { LinearGradient } from "expo-linear-gradient";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import HeaderActions from "@components/ui/BackChatHeader";
import { showAppAlert } from "@components/ui/AppAlert";
import { ArrowLeftIcon, LockClosedIcon } from "react-native-heroicons/solid";
import { router, useLocalSearchParams } from "expo-router";

import { useAuthUserId } from "@hooks/useAuthUserId";
import { useVerificationStatus } from "@hooks/useVerificationStatus";
import { useSpecializationsRealtime } from "@hooks/useSpecializationsRealtime";
import { useTrainerAvailabilityRealtime, type AvailabilityRow } from "@hooks/trainer/useTrainerAvailabilityRealtime";

import PackageSessionsSection from "@components/trainer/availability/PackageSessionSection";
import CategorySelect from "@components/trainer/availability/CategorySelect";
import ChipsMultiSelect from "@components/trainer/availability/ChipsMultiSelect";
import TimeRangePicker from "@components/trainer/availability/TimeRangePicker";
import AvailabilityCard from "@components/trainer/availability/AvailabilityCard";

import { useSessionPackages } from "@hooks/useSessionPackages";
import {
  daysList,
  dayLabelToInt,
  mapAvailabilityToOpenWorks,
  buildCategoryOptions,
  getPerSessionPrice,
  toHHMM,
  type OpenWork,
} from "@lib/trainerAvailabilityUtils";
import { useTheme } from "@hooks/useTheme";
import { formatRupiahInput, rupiahInputToNumber } from "@utils/formatRupiah";


const bookingTypes = ["Single", "Couple", "Group", "Corporate"];
const durationOptions = [30, 60, 90];

const TrainerAvailabilityScreen: React.FC = () => {
  const { theme, colors } = useTheme();
  const isLight = theme === "light";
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

  const perSessionPrice = useMemo(
    () => getPerSessionPrice(specs as any[], selectedCategoryId),
    [specs, selectedCategoryId]
  );

  // Harga per-sesi sebelumnya cuma bisa diisi sekali waktu "Add Service" — tidak ada cara edit
  // lagi sesudahnya (gap vs Figma "Edit Service.png" yang punya field "Price per session").
  // Diisi ulang tiap kali kategori berganti supaya selalu mencerminkan harga tersimpan saat ini.
  const [priceText, setPriceText] = useState("");
  React.useEffect(() => {
    setPriceText(perSessionPrice != null ? formatRupiahInput(String(perSessionPrice)) : "");
  }, [selectedCategoryId, perSessionPrice]);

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

  const sessionPackages = useSessionPackages({ selectedCategoryId, perSessionPrice });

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
    setPriceText("");
    sessionPackages.reset();
  };

  const handleSave = async () => {
    if (!userId) return showAppAlert({ type: "error", title: "Error", message: "Silakan login ulang." });
    if (!selectedCategoryId) return showAppAlert({ type: "warning", title: "Peringatan", message: "Pilih kategori layanan terlebih dahulu." });
    if (selectedDays.length === 0) return showAppAlert({ type: "warning", title: "Peringatan", message: "Pilih minimal 1 hari." });
    if (selectedBookings.length === 0) return showAppAlert({ type: "warning", title: "Peringatan", message: "Pilih minimal 1 tipe booking." });

    const built = sessionPackages.validateAndBuild();
    if (!built.ok) return showAppAlert({ type: "error", title: built.title || "Error", message: built.message || "Terjadi kesalahan." });

    const start = toHHMM(startTime) + ":00";
    const end = toHHMM(endTime) + ":00";

    const toMin = (d: Date) => d.getHours() * 60 + d.getMinutes();
    const dur = toMin(endTime) - toMin(startTime);

    if (dur <= 0) return showAppAlert({ type: "error", title: "Waktu tidak valid", message: "Jam selesai harus lebih besar dari jam mulai." });
    if (dur < 30) return showAppAlert({ type: "error", title: "Terlalu pendek", message: "Durasi minimal 30 menit." });

    const priceNum = rupiahInputToNumber(priceText);
    if (!priceNum || priceNum <= 0) {
      return showAppAlert({ type: "error", title: "Harga tidak valid", message: "Isi harga per sesi terlebih dahulu." });
    }

    try {
      if (priceNum !== perSessionPrice) {
        const spec = specs.find((s) => s.category_id === selectedCategoryId);
        if (spec) {
          const { error: priceErr } = await supabase.from("trainer_specializations").update({ price: priceNum }).eq("id", spec.id);
          if (priceErr) throw priceErr;
          await reloadSpecs?.();
        }
      }

      await upsert({
        id: editingId ?? undefined,
        trainer_id: userId,
        service_category_id: selectedCategoryId,
        days: selectedDays.map(dayLabelToInt),
        start_time: start,
        end_time: end,
        booking_types: selectedBookings,
        session_packages: sessionPackages.enabled ? built.payload || [] : [],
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

  sessionPackages.applyEditToSessionPackages(item.serviceCategoryId, item.sessionPackages);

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
      <LinearGradient colors={colors.gradient} style={{ flex: 1, paddingTop: hp(5), paddingHorizontal: wp(5) }}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => router.push("/trainer")}
            style={{ width: wp(11), height: wp(11), borderRadius: wp(5.5), alignItems: "center", justifyContent: "center", backgroundColor: colors.iconSurface, borderWidth: 1, borderColor: colors.border }}
          >
            <ArrowLeftIcon size={wp(5.5)} color="#D6B24E" />
          </TouchableOpacity>
          <Text style={{ color: "#E7CA66", fontWeight: "800", fontSize: wp(5.5), marginLeft: 12 }}>Availability</Text>
        </View>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 24 }}>
          <View style={{ width: 72, height: 72, borderRadius: 36, alignItems: "center", justifyContent: "center", backgroundColor: "#F59E0B18", borderWidth: 1, borderColor: "#F59E0B40", marginBottom: 16 }}>
            <LockClosedIcon size={32} color="#F59E0B" />
          </View>
          <Text style={{ color: colors.text, fontWeight: "800", fontSize: 16, textAlign: "center" }}>Butuh Verifikasi</Text>
          <Text style={{ color: colors.subtext, fontSize: 13, textAlign: "center", marginTop: 8, lineHeight: 19 }}>
            Selesaikan verifikasi akun trainer untuk mengatur ketersediaan jadwal.
          </Text>
          <TouchableOpacity
            onPress={() => router.push("/trainer/profile/verify")}
            style={{ marginTop: 20, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 30, backgroundColor: "#E7CA66" }}
          >
            <Text style={{ color: "#111", fontWeight: "800", fontSize: 13 }}>Verifikasi Sekarang</Text>
          </TouchableOpacity>
        </View>
      </LinearGradient>
    );
  }

  return (
    <LinearGradient colors={colors.gradient} style={{ flex: 1, paddingTop: hp(5), paddingHorizontal: wp(5) }}>
      <HeaderActions backTo="/trainer" showChatDot={true} onPressChat={() => router.push("/trainer/message/TrainerChatList")} />

      <Text className="text-center text-[#E7CA66] font-bold text-3xl mb-6 pt-[28px] tracking-wide">
        Trainer Availability
      </Text>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 60 }}
        scrollEnabled={!timePickerOpen}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor="#E7CA66" colors={["#E7CA66"]} />}
      >
        <View
          className="p-5 rounded-2xl mb-6 border shadow-2xl"
          style={{
            backgroundColor: colors.surface,
            borderColor: colors.border,
            shadowColor: colors.shadow,
            shadowOpacity: isLight ? 0.15 : 0.35,
          }}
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
            <Text className={`${isLight ? "text-gray-700" : "text-gray-300"} font-semibold mb-2`}>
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
                      backgroundColor: selected ? "rgba(231,202,102,0.12)" : colors.surfaceMuted,
                      borderColor: selected ? "#E7CA66" : colors.border,
                    }}
                  >
                    <Text style={{ color: selected ? "#E7CA66" : colors.text, fontWeight: "600" }}>{d} min</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={{ marginBottom: hp(2.5) }}>
            <Text className={`${isLight ? "text-gray-700" : "text-gray-300"} font-semibold mb-2`}>
              Harga per Sesi
            </Text>
            <View
              style={{
                flexDirection: "row", alignItems: "center",
                borderWidth: 1.2, borderRadius: 14, paddingHorizontal: wp(4), paddingVertical: hp(0.2),
                backgroundColor: colors.surfaceMuted, borderColor: colors.border,
              }}
            >
              <TextInput
                value={priceText}
                onChangeText={(t) => setPriceText(formatRupiahInput(t))}
                placeholder="Rp 200.000"
                placeholderTextColor={colors.placeholder}
                keyboardType="number-pad"
                style={{ flex: 1, color: colors.text, paddingVertical: hp(1.4), fontSize: wp(4) }}
              />
            </View>
          </View>

          <PackageSessionsSection
            selectedCategoryId={selectedCategoryId}
            perSessionPrice={perSessionPrice}
            enabled={sessionPackages.enabled}
            onToggleEnabled={() => {
              if (!sessionPackages.canEnable) return showAppAlert({ type: "warning", title: "Pilih kategori dulu", message: "Paket sesi baru bisa diaktifkan setelah kategori layanan dipilih." });
              sessionPackages.setEnabled(!sessionPackages.enabled);
            }}
            selectedCounts={sessionPackages.selectedCounts}
            onToggleCount={(sessions: number) => sessionPackages.toggleCount(sessions)}
            priceInputs={sessionPackages.priceInputs}
            onChangePrice={(sessions: number, text: string) => sessionPackages.setPrice(sessions, text)}
          />

          <ChipsMultiSelect title="Pilih Hari" items={daysList} value={selectedDays} onChange={setSelectedDays} />

          <TimeRangePicker
            startTime={startTime}
            endTime={endTime}
            onChangeStart={setStartTime}
            onChangeEnd={setEndTime}
            onOpenChange={setTimePickerOpen}
          />

          <TouchableOpacity onPress={handleSave} className="mt-7" activeOpacity={0.9}>
            <LinearGradient
              colors={["#E7CA66", "#C3923A", "#B8860B"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{ borderRadius: 9999, paddingVertical: 14, alignItems: "center", justifyContent: "center" }}
            >
              <Text className="text-black font-bold text-lg tracking-wide">{editingId ? "Perbarui Jadwal" : "Simpan Jadwal"}</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        <Text className="text-[#E7CA66] font-semibold text-xl mb-3">Jadwal Anda</Text>

        {availLoading ? (
          <Text className="text-center mt-4" style={{ color: colors.subtext }}>Memuat jadwal…</Text>
        ) : openWorks.length === 0 ? (
          <Text className="text-center mt-4" style={{ color: colors.subtext }}>Belum ada jadwal.</Text>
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
    </LinearGradient>
  );
};

export default TrainerAvailabilityScreen;
