import React, { useMemo, useState } from "react";
import { View, Text, TouchableOpacity, ScrollView, Alert } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import HeaderActions from "@components/ui/BackChatHeader";
import { ArrowLeftIcon, LockClosedIcon } from "react-native-heroicons/solid";
import { router } from "expo-router";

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


const bookingTypes = ["Single", "Couple", "Group", "Corporate"];

const TrainerAvailabilityScreen: React.FC = () => {
  const { theme, colors } = useTheme();
  const isLight = theme === "light";
  const {userId, loading} = useAuthUserId();
  const { status: verifStatus, loading: verifLoading } = useVerificationStatus();

  const { items: specs, loading: specsLoading } = useSpecializationsRealtime(userId ?? undefined);

  const { items: availabilityItems, loading: availLoading, upsert, remove } =
    useTrainerAvailabilityRealtime(userId ?? undefined);

  const { options: categoryOptions, labelMap: categoryLabelMap } = useMemo(
    () => buildCategoryOptions(specs as any[]),
    [specs]
  );

  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);

  const perSessionPrice = useMemo(
    () => getPerSessionPrice(specs as any[], selectedCategoryId),
    [specs, selectedCategoryId]
  );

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

  const sessionPackages = useSessionPackages({ selectedCategoryId, perSessionPrice });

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
    sessionPackages.reset();
  };

  const handleSave = async () => {
    if (!userId) return Alert.alert("Error", "Silakan login ulang.");
    if (!selectedCategoryId) return Alert.alert("Peringatan", "Pilih kategori layanan terlebih dahulu.");
    if (selectedDays.length === 0) return Alert.alert("Peringatan", "Pilih minimal 1 hari.");
    if (selectedBookings.length === 0) return Alert.alert("Peringatan", "Pilih minimal 1 tipe booking.");

    const built = sessionPackages.validateAndBuild();
    if (!built.ok) return Alert.alert(built.title || "Error", built.message || "Terjadi kesalahan.");

    const start = toHHMM(startTime) + ":00";
    const end = toHHMM(endTime) + ":00";

    const toMin = (d: Date) => d.getHours() * 60 + d.getMinutes();
    const dur = toMin(endTime) - toMin(startTime);

    if (dur <= 0) return Alert.alert("Waktu tidak valid", "Jam selesai harus lebih besar dari jam mulai.");
    if (dur < 30) return Alert.alert("Terlalu pendek", "Durasi minimal 30 menit.");

    try {
      await upsert({
        id: editingId ?? undefined,
        trainer_id: userId,
        service_category_id: selectedCategoryId,
        days: selectedDays.map(dayLabelToInt),
        start_time: start,
        end_time: end,
        booking_types: selectedBookings,
        session_packages: sessionPackages.enabled ? built.payload || [] : [],
      } as any);

      resetForm();
      Alert.alert("Berhasil", `Jadwal ${editingId ? "diperbarui" : "disimpan"}!`);
    } catch (e: any) {
      logErrorToServer({ error: e, tag: "TrainerAvailabilityScreen:handleSave" });
      Alert.alert("Error", "Gagal menyimpan jadwal.");
    }
  };

  const handleEdit = (item: OpenWork) => {
  setSelectedCategoryId(item.serviceCategoryId);
  setSelectedDays(item.days);
  setEditingId(item.id);
  setSelectedBookings(item.bookingTypes || []);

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

  const handleDelete = (id: string) => {
    Alert.alert("Hapus Jadwal", "Yakin ingin menghapus?", [
      { text: "Batal", style: "cancel" },
      {
        text: "Hapus",
        style: "destructive",
        onPress: async () => {
          try {
            await remove(id);
          } catch (e) {
            logErrorToServer({ error: e, tag: "TrainerAvailabilityScreen:handleDelete" });
            Alert.alert("Error", "Gagal menghapus jadwal.");
          }
        },
      },
    ]);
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

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 60 }} scrollEnabled={!timePickerOpen}>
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

          <PackageSessionsSection
            selectedCategoryId={selectedCategoryId}
            perSessionPrice={perSessionPrice}
            enabled={sessionPackages.enabled}
            onToggleEnabled={() => {
              if (!sessionPackages.canEnable) return Alert.alert("Pilih kategori dulu", "Paket sesi baru bisa diaktifkan setelah kategori layanan dipilih.");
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
