// components/trainer/specialist/AddEditServiceModal.tsx
// Layar Add/Edit Service Figma-exact ("Add Service.png" / "Edit Service.png") — menggantikan
// AddServiceModal (4-step lama) dan pemakaian layar Availability sebagai "Edit Service".
// Hari & jam tersedia SEKARANG diatur di sini juga (section Availability, komponen
// `AvailabilityFields`) — layar Set Availability terpisah sudah dipensiunkan.
//
// Harga per tipe sesi (Single/Couple/Group/Corporate): tiap tipe yang dicentang di SESSION
// TYPES punya field harga sendiri (`trainer_availability.prices_by_type`), begitu juga Package
// Sessions (`session_packages[].type`). `trainer_specializations.price` (kolom lama) tetap
// ditulis sebagai MIN antar tipe — dipakai sebagai harga "mulai dari" di kartu list trainer &
// checkout (lihat useTrainerRealtime.ts, app/customer/booking/index.tsx).
import React, { useEffect, useMemo, useState } from "react";
import { View, Text, Modal, ScrollView, TouchableOpacity, TextInput, ActivityIndicator, Switch, KeyboardAvoidingView, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { C, F } from "@components/auth/AuthTokens";
import { useAppLockActivity } from "@components/security/AppLockGate";
import { BackIconFigma as ArrowLeftIcon, ChevronDownIcon, TrashIconFigma as TrashIcon } from "@lib/icons";
import { getGroupStyle } from "@components/auth/categoryGroupStyle";
import { formatRupiah, formatRupiahInput, rupiahInputToNumber } from "@utils/formatRupiah";
import { showAppAlert } from "@components/ui/AppAlert";
import type { CategoryGroup } from "@hooks/useCategoriesRealtime";
import type { CertItem } from "@lib/trainer/certificateActions";
import type { AvailabilityRow, SessionPackage, BookingTypeKey, PricesByType } from "@hooks/trainer/useTrainerAvailabilityRealtime";
import type { TrainerServiceView } from "@components/trainer/specialist/types";
import { useSessionPackagesByType } from "@hooks/useSessionPackagesByType";
import AvailabilityFields, { ALL_DAYS, timeStringToDate, validateAvailability } from "@components/trainer/AvailabilityFields";
import TimeWheelPickerModal from "@components/trainer/availability/TimeWheelPickerModal";
import { toHHMM } from "@lib/trainerAvailabilityUtils";

const BOOKING_TYPES = [
  { key: "Single", label: "Single", subtitle: "For 1 people" },
  { key: "Couple", label: "Couple", subtitle: "For 2 people" },
  { key: "Group", label: "Group", subtitle: "For 3-5 people" },
  { key: "Corporate", label: "Corporate", subtitle: "For 6-10 people" },
] as const;

const DURATIONS = [30, 60, 90];
const PACKAGE_OPTIONS = [5, 10, 15, 20, 30] as const;

const toTypeKey = (bookingType: string): BookingTypeKey => bookingType.toLowerCase() as BookingTypeKey;

type Props = {
  visible: boolean;
  onClose: () => void;
  groups: CategoryGroup[];
  certificates: CertItem[];
  trainerId: string | null | undefined;
  editing: TrainerServiceView | null; // null = mode Add
  existingAvailability: AvailabilityRow | null; // baris availability kategori ini kalau ada
  saving: boolean;
  onSubmitAdd: (payload: {
    categoryId: string;
    certificate: CertItem | null;
    price: number;
    pricesByType: PricesByType;
    bookingTypes: string[];
    durationMinutes: number;
    sessionPackages: SessionPackage[];
    /** Hari tersedia (Senin=1 … Minggu=7) + jam mulai/selesai "HH:MM:00". */
    days: number[];
    startTime: string;
    endTime: string;
  }) => Promise<void>;
  onSubmitEdit: (payload: {
    specializationId: string;
    availabilityId: string | null;
    categoryId: string;
    price: number;
    pricesByType: PricesByType;
    bookingTypes: string[];
    durationMinutes: number;
    sessionPackages: SessionPackage[];
    /** Hari tersedia (Senin=1 … Minggu=7) + jam mulai/selesai "HH:MM:00". */
    days: number[];
    startTime: string;
    endTime: string;
  }) => Promise<void>;
  onDelete?: (id: string) => void;
  onToggleActive?: (id: string, next: boolean) => void;
  /** Kategori yang sudah punya layanan — dikunci dari daftar Add (harus lewat Edit). */
  usedCategoryIds?: Set<string>;
  /** Dipanggil saat trainer memilih "Edit Layanan Ini" dari disclaimer kategori dobel. */
  onEditExisting?: (categoryId: string) => void;
};

export default function AddEditServiceModal({
  visible,
  onClose,
  groups,
  certificates,
  trainerId,
  editing,
  existingAvailability,
  saving,
  onSubmitAdd,
  onSubmitEdit,
  onDelete,
  onToggleActive,
  usedCategoryIds,
  onEditExisting,
}: Props) {
  const insets = useSafeAreaInsets();
  const touchLock = useAppLockActivity();
  const isEdit = !!editing;

  // Kategori: mode Add hanya boleh pilih kategori dari grup yang trainer sudah punya
  // sertifikatnya (CertItem.category = nama grup, lihat trainer-quiz.tsx). Mode Edit kategori
  // terkunci (identitas jasa, tidak bisa diganti dari sini).
  const certifiedGroupNames = useMemo(() => new Set(certificates.map((c) => c.category).filter(Boolean) as string[]), [certificates]);
  const eligibleGroups = useMemo(() => groups.filter((g) => certifiedGroupNames.has(g.name)), [groups, certifiedGroupNames]);

  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [bookingTypes, setBookingTypes] = useState<string[]>([]);
  const [duration, setDuration] = useState<number>(60);
  const [regularEnabled, setRegularEnabled] = useState(true);
  const [priceInputsByType, setPriceInputsByType] = useState<Partial<Record<BookingTypeKey, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [days, setDays] = useState<number[]>(ALL_DAYS);
  const [startTime, setStartTime] = useState<Date>(() => timeStringToDate("06:00", 6));
  const [endTime, setEndTime] = useState<Date>(() => timeStringToDate("21:00", 21));
  const [timePicker, setTimePicker] = useState<null | "start" | "end">(null);

  const activeTypeKeys = useMemo(() => bookingTypes.map(toTypeKey), [bookingTypes]);

  const pricesNumByType = useMemo(() => {
    const out: Partial<Record<BookingTypeKey, number>> = {};
    activeTypeKeys.forEach((key) => {
      const n = rupiahInputToNumber(priceInputsByType[key] || "");
      if (n > 0) out[key] = n;
    });
    return out;
  }, [priceInputsByType, activeTypeKeys]);

  const packages = useSessionPackagesByType({
    selectedCategoryId: categoryId,
    activeTypes: activeTypeKeys,
    perSessionPriceByType: regularEnabled ? pricesNumByType : {},
  });

  useEffect(() => {
    if (!visible) return;
    setFormError(null);
    if (editing) {
      setCategoryId(editing.categoryId);
      const types = existingAvailability?.booking_types ?? editing.bookingTypes ?? [];
      setBookingTypes(types);
      setDuration(existingAvailability?.session_duration_minutes ?? editing.durationMinutes ?? 60);
      setRegularEnabled((editing.price ?? 0) > 0);

      const seeded: Partial<Record<BookingTypeKey, string>> = {};
      const stored = existingAvailability?.prices_by_type ?? {};
      types.forEach((t) => {
        const key = toTypeKey(t);
        const p = stored[key];
        if (typeof p === "number" && p > 0) seeded[key] = formatRupiahInput(String(p));
      });
      // Baris lama (sebelum fitur ini) belum punya prices_by_type — pakai harga flat
      // lama sebagai seed tiap tipe supaya trainer tidak mulai dari kosong.
      if (Object.keys(seeded).length === 0 && editing.price) {
        types.forEach((t) => { seeded[toTypeKey(t)] = formatRupiahInput(String(editing.price)); });
      }
      setPriceInputsByType(seeded);

      packages.applyEditToSessionPackages(editing.categoryId, existingAvailability?.session_packages as SessionPackage[] | undefined);

      setDays(existingAvailability?.days?.length ? [...existingAvailability.days].sort((a, b) => a - b) : ALL_DAYS);
      setStartTime(timeStringToDate(existingAvailability?.start_time, 6));
      setEndTime(timeStringToDate(existingAvailability?.end_time, 21));
    } else {
      setCategoryId(null);
      setBookingTypes([]);
      setDuration(60);
      setRegularEnabled(true);
      setPriceInputsByType({});
      packages.reset();
      setDays(ALL_DAYS);
      setStartTime(timeStringToDate("06:00", 6));
      setEndTime(timeStringToDate("21:00", 21));
    }
    setTimePicker(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, editing?.id]);

  const allCategoriesFlat = isEdit ? groups : eligibleGroups;
  const selectedCategory = useMemo(() => {
    for (const g of allCategoriesFlat) {
      const found = g.categories.find((c: any) => c.id === categoryId);
      if (found) return { ...found, groupName: g.name };
    }
    return null;
  }, [allCategoriesFlat, categoryId]);

  const toggleBookingType = (key: string) => {
    setBookingTypes((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const setTypePrice = (key: BookingTypeKey, text: string) => {
    setPriceInputsByType((prev) => ({ ...prev, [key]: text }));
  };

  const handleSave = async () => {
    // Validasi ditampilkan inline (bukan showAppAlert) — modal ini masih terbuka
    // selama validasi (user perlu memperbaiki isian di sini), dan showAppAlert
    // = <Modal> terpisah yang di iOS gak akan muncul kalau ditumpuk di atas
    // <Modal> ini yang masih visible (RN iOS tidak mendukung 2 Modal nunjuk bersamaan).
    setFormError(null);

    if (!categoryId) {
      setFormError("Pilih kategori layanan terlebih dahulu.");
      return;
    }
    if (bookingTypes.length === 0) {
      setFormError("Pilih minimal 1 tipe sesi.");
      return;
    }
    if (regularEnabled) {
      const missing = activeTypeKeys.find((key) => !((pricesNumByType[key] ?? 0) > 0));
      if (missing) {
        setFormError("Isi harga per sesi untuk setiap tipe sesi yang dipilih.");
        return;
      }
    }

    const availError = validateAvailability(days, startTime, endTime);
    if (availError) {
      setFormError(availError);
      return;
    }

    const built = packages.validateAndBuild();
    if (!built.ok) {
      setFormError(built.message || built.title || "Data paket sesi tidak valid.");
      return;
    }

    const pricesByType: PricesByType = regularEnabled ? pricesNumByType : {};
    const priceValues = Object.values(pricesByType).filter((v): v is number => typeof v === "number" && v > 0);
    const finalPrice = priceValues.length ? Math.min(...priceValues) : 0;

    if (isEdit && editing) {
      await onSubmitEdit({
        specializationId: editing.id,
        availabilityId: existingAvailability?.id ?? null,
        categoryId,
        price: finalPrice,
        pricesByType,
        bookingTypes,
        durationMinutes: duration,
        sessionPackages: built.payload || [],
        days,
        startTime: `${toHHMM(startTime)}:00`,
        endTime: `${toHHMM(endTime)}:00`,
      });
      return;
    }

    const matchingCert = certificates.find((c) => c.category === selectedCategory?.groupName) ?? null;
    await onSubmitAdd({
      categoryId,
      certificate: matchingCert,
      price: finalPrice,
      pricesByType,
      bookingTypes,
      durationMinutes: duration,
      sessionPackages: built.payload || [],
      days,
      startTime: `${toHHMM(startTime)}:00`,
      endTime: `${toHHMM(endTime)}:00`,
    });
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <View onTouchStart={touchLock} style={{ flex: 1, backgroundColor: C.bg }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: wp(3), paddingHorizontal: wp(5), paddingTop: hp(7), paddingBottom: hp(2) }}>
          <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <ArrowLeftIcon size={20} color={C.textPrimary} />
          </TouchableOpacity>
          <Text style={{ color: C.textPrimary, fontSize: wp(4.6) }}>{isEdit ? "Edit Service" : "Add Service"}</Text>
        </View>

        <ScrollView contentContainerStyle={{ paddingHorizontal: wp(5), paddingBottom: hp(4) }} showsVerticalScrollIndicator={false}>
          {/* CATEGORY */}
          <Text style={{ color: C.textSecondary, marginBottom: 8, fontSize: wp(3.4) }}>Which category do you offer?</Text>
          {!isEdit && eligibleGroups.length === 0 ? (
            <View style={{ backgroundColor: C.surface, borderRadius: 14, padding: 14, marginBottom: hp(2.5) }}>
              <Text style={{ color: C.textSecondary, fontSize: wp(3.3), lineHeight: wp(4.6) }}>
                Kamu belum punya sertifikat untuk kategori manapun. Tambahkan sertifikat dulu di tab{" "}
                <Text style={{ color: C.primary, fontWeight: "700" }}>Certification</Text> sebelum menambah layanan.
              </Text>
            </View>
          ) : (
            <>
              <TouchableOpacity
                disabled={isEdit}
                onPress={() => setCategoryOpen((v) => !v)}
                activeOpacity={0.85}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  backgroundColor: C.surface,
                  borderRadius: 16,
                  padding: 14,
                  marginBottom: categoryOpen ? 6 : hp(2.5),
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  {selectedCategory && (() => {
                    const gs = getGroupStyle(selectedCategory.groupName);
                    return (
                      <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: gs.bg, alignItems: "center", justifyContent: "center" }}>
                        <gs.Icon size={14} color={gs.fg} />
                      </View>
                    );
                  })()}
                  <Text style={{ color: C.textPrimary, fontSize: wp(3.6) }}>{selectedCategory?.name ?? "Pilih kategori"}</Text>
                </View>
                {isEdit ? (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
                    {onDelete && (
                      <TouchableOpacity onPress={() => onDelete(editing!.id)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                        <TrashIcon size={18} color={C.error} />
                      </TouchableOpacity>
                    )}
                    {onToggleActive && (
                      <Switch
                        value={editing!.isActive}
                        onValueChange={(next) => onToggleActive(editing!.id, next)}
                        trackColor={{ false: C.border, true: "rgba(42,198,89,0.5)" }}
                        thumbColor={editing!.isActive ? C.success : C.textSecondary}
                      />
                    )}
                  </View>
                ) : (
                  <ChevronDownIcon size={16} color={C.textSecondary} />
                )}
              </TouchableOpacity>
              {categoryOpen && !isEdit && (
                <ScrollView style={{ maxHeight: hp(26), marginBottom: hp(2.5) }} nestedScrollEnabled>
                  {eligibleGroups.flatMap((g) =>
                    g.categories.map((c: any) => {
                      const alreadyUsed = usedCategoryIds?.has(c.id) ?? false;
                      return (
                        <TouchableOpacity
                          key={c.id}
                          onPress={() => {
                            if (alreadyUsed) {
                              // Alert-nya dirender lewat <Modal> terpisah (AppAlertHost) —
                              // di iOS, dua <Modal> RN gak boleh nunjuk bersamaan (UIViewController
                              // presentation numpuk gagal diam-diam, beda dari Android yang toleran).
                              // Tutup modal Add/Edit dulu baru munculin alert.
                              setCategoryOpen(false);
                              onClose();
                              showAppAlert({
                                type: "info",
                                title: "Kategori Sudah Terdaftar",
                                message: `Kamu sudah punya layanan untuk kategori "${c.name}". Tambah tipe sesi (mis. Couple) atau ubah Package Sessions dilakukan lewat Edit, bukan membuat layanan baru untuk kategori yang sama.`,
                                actions: [
                                  { label: "Nanti", style: "cancel" },
                                  { label: "Edit Layanan Ini", onPress: () => { onClose(); onEditExisting?.(c.id); } },
                                ],
                              });
                              return;
                            }
                            setCategoryId(c.id);
                            setCategoryOpen(false);
                          }}
                          style={{
                            padding: 12,
                            borderRadius: 12,
                            marginBottom: 4,
                            backgroundColor: categoryId === c.id ? C.primarySurface : C.surface,
                            opacity: alreadyUsed ? 0.55 : 1,
                            flexDirection: "row",
                            alignItems: "center",
                            justifyContent: "space-between",
                          }}
                        >
                          <View>
                            <Text style={{ color: C.textPrimary, fontSize: wp(3.4) }}>{c.name}</Text>
                            <Text style={{ color: C.textMuted, fontSize: wp(2.8), marginTop: 2 }}>{g.name}</Text>
                          </View>
                          {alreadyUsed && (
                            <View style={{ backgroundColor: C.surfaceAlt, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
                              <Text style={{ color: C.textSecondary, fontSize: wp(2.6), fontWeight: "600" }}>Sudah Ditambahkan</Text>
                            </View>
                          )}
                        </TouchableOpacity>
                      );
                    })
                  )}
                </ScrollView>
              )}
            </>
          )}

          {/* SESSION TYPES */}
          <Text style={{ color: C.textPrimary, fontFamily: F.heading, fontSize: wp(6), marginBottom: 6 }}>SESSION TYPES</Text>
          <Text style={{ color: C.textSecondary, fontSize: wp(3.4) }}>Which session types do you offer?</Text>
          <Text style={{ color: C.textMuted, fontSize: wp(2.9), marginBottom: 10 }}>Multiple selections allowed</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: hp(2.5) }}>
            {BOOKING_TYPES.map(({ key, label, subtitle }) => {
              const active = bookingTypes.includes(key);
              return (
                <TouchableOpacity
                  key={key}
                  onPress={() => toggleBookingType(key)}
                  activeOpacity={0.85}
                  style={{
                    width: "47%",
                    borderRadius: 16,
                    borderWidth: 1,
                    borderColor: active ? C.primary : C.border,
                    backgroundColor: C.surface,
                    paddingVertical: 14,
                    paddingHorizontal: 12,
                  }}
                >
                  <Text style={{ color: active ? C.primary : C.textPrimary, fontWeight: "600", fontSize: wp(3.5) }}>{label}</Text>
                  <Text style={{ color: C.textSecondary, fontSize: wp(2.8), marginTop: 2 }}>{subtitle}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* DURATION */}
          <Text style={{ color: C.textSecondary, fontSize: wp(3.4), marginBottom: 10 }}>How many times per sessions?</Text>
          <View style={{ flexDirection: "row", gap: 10, marginBottom: hp(2.5) }}>
            {DURATIONS.map((d) => {
              const active = duration === d;
              return (
                <TouchableOpacity
                  key={d}
                  onPress={() => setDuration(d)}
                  activeOpacity={0.85}
                  style={{
                    flex: 1,
                    alignItems: "center",
                    paddingVertical: 14,
                    borderRadius: 16,
                    borderWidth: active ? 1.3 : 0,
                    borderColor: C.primary,
                    backgroundColor: C.surface,
                  }}
                >
                  <Text style={{ color: active ? C.primary : C.textPrimary, fontWeight: "600", fontSize: wp(3.4) }}>{d} min</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* AVAILABILITY (hari & jam tersedia) */}
          <AvailabilityFields
            days={days}
            startTime={startTime}
            endTime={endTime}
            onChangeDays={setDays}
            onPressTime={setTimePicker}
          />
          <View style={{ height: hp(2.5) }} />

          {/* OFFER MODE */}
          <Text style={{ color: C.textSecondary, fontSize: wp(3.4) }}>How would you like to offer this service?</Text>
          <Text style={{ color: C.textMuted, fontSize: wp(2.9), marginBottom: 10 }}>Multiple selections allowed</Text>

          {/* REGULAR SESSIONS */}
          <TouchableOpacity
            onPress={() => setRegularEnabled((v) => !v)}
            activeOpacity={0.9}
            style={{
              backgroundColor: C.surface,
              borderRadius: 16,
              borderWidth: 1,
              borderColor: regularEnabled ? C.primary : C.border,
              padding: 14,
              marginBottom: 10,
            }}
          >
            <Text style={{ color: regularEnabled ? C.primary : C.textPrimary, fontWeight: "600", fontSize: wp(3.6) }}>Regular Sessions</Text>
            <Text style={{ color: C.textSecondary, fontSize: wp(2.9), marginTop: 2 }}>Allow clients to book individual sessions based on their needs</Text>
          </TouchableOpacity>
          {regularEnabled && (
            <View style={{ marginBottom: hp(2) }}>
              {bookingTypes.length === 0 ? (
                <Text style={{ color: C.textMuted, fontSize: wp(3.1) }}>Pilih tipe sesi di atas dulu untuk mengatur harganya.</Text>
              ) : (
                BOOKING_TYPES.filter((bt) => bookingTypes.includes(bt.key)).map((bt) => {
                  const typeKey = toTypeKey(bt.key);
                  return (
                    <View key={bt.key} style={{ marginBottom: 12 }}>
                      <Text style={{ color: C.textSecondary, marginBottom: 6, fontSize: wp(3.2) }}>Price per session — {bt.label}</Text>
                      <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: C.surfaceAlt, borderRadius: 12, paddingHorizontal: 12 }}>
                        <Text style={{ color: C.textSecondary, fontSize: wp(3.6), marginRight: 8 }}>Rp</Text>
                        <TextInput
                          value={(priceInputsByType[typeKey] || "").replace(/^Rp\s*/, "")}
                          onChangeText={(t) => setTypePrice(typeKey, formatRupiahInput(t))}
                          keyboardType="numeric"
                          placeholder="0"
                          placeholderTextColor={C.placeholder}
                          style={{ flex: 1, paddingVertical: 12, color: C.textPrimary, fontSize: wp(3.6) }}
                        />
                      </View>
                    </View>
                  );
                })
              )}
            </View>
          )}

          {/* PACKAGE SESSIONS */}
          <TouchableOpacity
            onPress={() => packages.setEnabled((v) => !v)}
            disabled={!packages.canEnable}
            activeOpacity={0.9}
            style={{
              backgroundColor: C.surface,
              borderRadius: 16,
              borderWidth: 1,
              borderColor: packages.enabled ? C.primary : C.border,
              padding: 14,
              opacity: packages.canEnable ? 1 : 0.5,
              marginBottom: packages.enabled ? 10 : hp(3),
            }}
          >
            <Text style={{ color: packages.enabled ? C.primary : C.textPrimary, fontWeight: "600", fontSize: wp(3.6) }}>Package Sessions</Text>
            <Text style={{ color: C.textSecondary, fontSize: wp(2.9), marginTop: 2 }}>Offer pre-defined session bundles at a special package rate</Text>
          </TouchableOpacity>

          {packages.enabled && (
            <View style={{ marginBottom: hp(3) }}>
              {!regularEnabled ? (
                <Text style={{ color: C.textMuted, fontSize: wp(3.1), marginBottom: 10 }}>Aktifkan Regular Sessions & isi harga per sesi dulu untuk mengatur harga paket.</Text>
              ) : (
                BOOKING_TYPES.filter((bt) => bookingTypes.includes(bt.key)).map((bt) => {
                  const typeKey = toTypeKey(bt.key);
                  const pps = pricesNumByType[typeKey] ?? 0;
                  const typeState = packages.getTypeState(typeKey);
                  const nextPackageOption = PACKAGE_OPTIONS.find((n) => !typeState.selectedCounts.includes(n));

                  return (
                    <View key={bt.key} style={{ marginBottom: hp(2.5) }}>
                      <Text style={{ color: C.textPrimary, fontWeight: "600", fontSize: wp(3.4), marginBottom: 8 }}>{bt.label}</Text>

                      {!pps ? (
                        <Text style={{ color: C.textMuted, fontSize: wp(3.1), marginBottom: 10 }}>Isi harga per sesi {bt.label} dulu untuk mengatur harga paketnya.</Text>
                      ) : (
                        <>
                          {typeState.selectedCounts.map((sessions, idx) => {
                            const max = sessions * pps;
                            const v = (typeState.priceInputs[sessions] || "").replace(/^Rp\s*/, "");
                            return (
                              <View key={sessions} style={{ marginBottom: 14 }}>
                                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                                  <Text style={{ color: C.textSecondary, fontSize: wp(3.3) }}>{sessions} Session</Text>
                                  {idx > 0 && (
                                    <TouchableOpacity onPress={() => packages.toggleCount(typeKey, sessions)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                                      <TrashIcon size={15} color={C.error} />
                                    </TouchableOpacity>
                                  )}
                                </View>
                                <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: C.surfaceAlt, borderRadius: 12, paddingHorizontal: 12 }}>
                                  <Text style={{ color: C.textSecondary, fontSize: wp(3.6), marginRight: 8 }}>Rp</Text>
                                  <TextInput
                                    value={v}
                                    onChangeText={(t) => packages.setPrice(typeKey, sessions, formatRupiahInput(t))}
                                    keyboardType="numeric"
                                    placeholder="0"
                                    placeholderTextColor={C.placeholder}
                                    style={{ flex: 1, paddingVertical: 12, color: C.textPrimary, fontSize: wp(3.6) }}
                                  />
                                </View>
                                <Text style={{ color: C.textMuted, fontSize: wp(2.6), marginTop: 4 }}>Maks: {formatRupiah(max)}</Text>
                              </View>
                            );
                          })}

                          {nextPackageOption && (
                            <TouchableOpacity
                              onPress={() => packages.toggleCount(typeKey, nextPackageOption)}
                              activeOpacity={0.85}
                              style={{
                                alignSelf: "flex-end",
                                flexDirection: "row",
                                alignItems: "center",
                                gap: 6,
                                borderWidth: 1,
                                borderColor: C.primary,
                                borderRadius: 10,
                                paddingHorizontal: 12,
                                paddingVertical: 8,
                              }}
                            >
                              <Text style={{ color: C.primary, fontWeight: "700", fontSize: wp(3.1) }}>+ {nextPackageOption} Session</Text>
                            </TouchableOpacity>
                          )}
                        </>
                      )}
                    </View>
                  );
                })
              )}
            </View>
          )}
        </ScrollView>

        {formError ? (
          <Text style={{ color: C.error, fontSize: wp(3.2), paddingHorizontal: wp(5), paddingTop: hp(1), textAlign: "center" }}>
            {formError}
          </Text>
        ) : null}

        <View style={{ flexDirection: "row", gap: 10, paddingHorizontal: wp(5), paddingBottom: insets.bottom + hp(1.5), paddingTop: hp(1.5), borderTopWidth: 1, borderTopColor: C.border }}>
          <TouchableOpacity onPress={onClose} style={{ flex: 1, borderWidth: 1, borderColor: C.primary, borderRadius: 12, paddingVertical: 14, alignItems: "center" }}>
            <Text style={{ color: C.primary, fontWeight: "700" }}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={handleSave} disabled={saving} style={{ flex: 1, backgroundColor: C.primary, borderRadius: 12, paddingVertical: 14, alignItems: "center", opacity: saving ? 0.7 : 1 }}>
            {saving ? <ActivityIndicator color={C.bg} /> : <Text style={{ color: C.bg, fontWeight: "700" }}>Save</Text>}
          </TouchableOpacity>
        </View>

        {/* Pemilih jam inline (bukan <Modal>) — lihat catatan di TimeWheelPickerModal. */}
        <TimeWheelPickerModal
          inline
          visible={timePicker !== null}
          title={timePicker === "end" ? "Pilih Jam Selesai" : "Pilih Jam Mulai"}
          initialTime={timePicker === "end" ? endTime : startTime}
          onCancel={() => setTimePicker(null)}
          onConfirm={(d) => {
            if (timePicker === "end") setEndTime(d);
            else setStartTime(d);
            setTimePicker(null);
          }}
        />
      </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
