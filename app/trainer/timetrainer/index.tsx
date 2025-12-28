// app/trainer/timetrainer/index.tsx
import React, { useMemo, useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Alert,
  Modal,
  useWindowDimensions,
  FlatList,
  TextInput,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import {
  TrashIcon,
  PencilIcon,
  ChevronDownIcon,
} from "react-native-heroicons/solid";
import HeaderActions from "@components/ui/BackChatHeader";
import { supabase } from "@lib/supabase";

import { useSpecializationsRealtime } from "@hooks/useSpecializationsRealtime";
import {
  useTrainerAvailabilityRealtime,
  type AvailabilityRow,
} from "@hooks/useTrainerAvailabilityRealtime";
import { router } from "expo-router";

const daysList = [
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
  "Minggu",
];
const dayLabelToInt = (d: string) => daysList.indexOf(d) + 1; // 1..7
const dayIntToLabel = (i: number) => daysList[i - 1]; // 1..7
const toHHMM = (d: Date) =>
  `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(
    2,
    "0"
  )}`;

type CategoryOption = {
  id: string; // service_category_id / category_id
  label: string; // nama kategori
};

type SessionPackage = {
  sessions: number; // 5 / 10 / 15 / 20 / 30
  price: number; // total harga paket (Rupiah)
};

type OpenWork = {
  id: string;
  serviceCategoryId: string | null;
  categoryLabel: string;
  days: string[];
  start: string;
  end: string;
  bookingTypes: string[];

  // paket sesi (opsional)
  sessionPackages?: SessionPackage[];
};

const PACKAGE_OPTIONS = [5, 10, 15, 20, 30] as const;

const formatRupiah = (value?: number | null) => {
  if (!value || isNaN(Number(value))) return "-";
  const str = String(Math.floor(Number(value)));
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

const rupiahInputToNumber = (text: string) => {
  const numeric = text.replace(/[^0-9]/g, "");
  const n = Number(numeric || "0");
  return Number.isFinite(n) ? n : 0;
};

const TrainerAvailabilityScreen: React.FC = () => {
  // ====== Auth & hooks ======
  const [authUserId, setAuthUserId] = useState<string | null>(null);
  useEffect(() => {
    supabase.auth
      .getUser()
      .then(({ data: { user } }) => setAuthUserId(user?.id ?? null));
  }, []);

  const {
    items: specs,
    loading: specsLoading,
  } = useSpecializationsRealtime(authUserId ?? undefined);

  const {
    items: availabilityItems,
    loading: availLoading,
    upsert,
    remove,
  } = useTrainerAvailabilityRealtime(authUserId ?? undefined);

  // ====== Kategori dari spesialisasi (Verified + punya service_category_id) ======
  const categoryOptions: CategoryOption[] = useMemo(() => {
    const map = new Map<string, string>();

    (specs ?? []).forEach((s: any) => {
      // sesuaikan dengan struktur useSpecializationsRealtime kamu:
      const status = s.status;
      const serviceCategoryId =
        s.service_category_id ??
        s.serviceCategoryId ??
        s.category_id ??
        s.categoryId ??
        null;
      const label =
        s.category_name ?? s.service_category_name ?? s.name ?? null;

      if (
        (status === "Verified" || status === "verified") &&
        serviceCategoryId &&
        typeof label === "string"
      ) {
        if (!map.has(String(serviceCategoryId))) {
          map.set(String(serviceCategoryId), label);
        }
      }
    });

    return Array.from(map.entries()).map(([id, label]) => ({ id, label }));
  }, [specs]);

  const categoryLabelMap = useMemo(() => {
    const m = new Map<string, string>();
    categoryOptions.forEach((c) => m.set(c.id, c.label));
    return m;
  }, [categoryOptions]);

  // ====== Harga per sesi (diambil dari spesialisasi / halaman specialist) ======
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(
    null
  );

  const perSessionPrice: number | null = useMemo(() => {
    if (!selectedCategoryId) return null;

    const match = (specs ?? []).find((s: any) => {
      const status = s.status;
      const scId =
        s.service_category_id ??
        s.serviceCategoryId ??
        s.category_id ??
        s.categoryId ??
        null;

      return (
        (status === "Verified" || status === "verified") &&
        scId != null &&
        String(scId) === String(selectedCategoryId)
      );
    });

    const item = match as any; // hanya contoh saja nanti di hapus

    const p =
      item?.price ??
      item?.price_per_session ??
      item?.pricePerSession ??
      item?.session_price ??
      null;

    const n = typeof p === "number" ? p : p != null ? Number(p) : NaN;
    if (!Number.isFinite(n) || n <= 0) return null;
    return Math.floor(n);
  }, [selectedCategoryId, specs]);

  // Map DB availability → UI list
  const openWorks: OpenWork[] = useMemo(
    () =>
      (availabilityItems || []).map((row: AvailabilityRow) => {
        const scId = (row as any).service_category_id ?? null;
        const label = scId
          ? categoryLabelMap.get(String(scId)) ?? "Kategori tidak tersedia"
          : "Tanpa kategori";

        // booking types
        const bookingTypes = Array.isArray((row as any).booking_types)
          ? ((row as any).booking_types as string[])
          : [];

        // session packages (opsional)
        const rawPkgs =
          (row as any).session_packages ??
          (row as any).sessionPackages ??
          null;

        let sessionPackages: SessionPackage[] | undefined = undefined;

        if (Array.isArray(rawPkgs)) {
          const mapped = rawPkgs
            .map((p: any) => ({
              sessions: Number(p?.sessions ?? p?.qty ?? p?.count ?? 0),
              price: Number(p?.price ?? 0),
            }))
            .filter(
              (p: SessionPackage) =>
                Number.isFinite(p.sessions) &&
                Number.isFinite(p.price) &&
                p.sessions > 0 &&
                p.price > 0
            );
          sessionPackages = mapped.length ? mapped : undefined;
        } else if (rawPkgs && typeof rawPkgs === "object") {
          // dukung bentuk record: { "5": 100000, "10": 180000 }
          const entries = Object.entries(rawPkgs as Record<string, any>)
            .map(([k, v]) => ({
              sessions: Number(k),
              price: Number(v),
            }))
            .filter(
              (p) =>
                Number.isFinite(p.sessions) &&
                Number.isFinite(p.price) &&
                p.sessions > 0 &&
                p.price > 0
            );
          sessionPackages = entries.length ? entries : undefined;
        }

        return {
          id: (row as any).id,
          serviceCategoryId: scId ? String(scId) : null,
          categoryLabel: label,
          days: ((row as any).days || []).map(dayIntToLabel),
          start: String((row as any).start_time).slice(0, 5),
          end: String((row as any).end_time).slice(0, 5),
          bookingTypes,
          sessionPackages,
        };
      }),
    [availabilityItems, categoryLabelMap]
  );

  const [selectedBookings, setSelectedBookings] = useState<string[]>([]);
  const bookingTypes = ["Single", "Couple", "Group", "Corporate"];

  // ====== Paket sesi (frontend UI) ======
  const [enableSessionPackages, setEnableSessionPackages] = useState(false);
  const [selectedPackageCounts, setSelectedPackageCounts] = useState<number[]>(
    []
  );
  const [packagePriceInputs, setPackagePriceInputs] = useState<
    Record<number, string>
  >({});

  const togglePackage = (sessions: number) => {
    setSelectedPackageCounts((prev) => {
      const exists = prev.includes(sessions);
      const next = exists ? prev.filter((x) => x !== sessions) : [...prev, sessions];
      next.sort((a, b) => a - b);
      return next;
    });

    setPackagePriceInputs((prev) => {
      const exists = Object.prototype.hasOwnProperty.call(prev, sessions);
      if (exists) {
        const next = { ...prev };
        delete next[sessions];
        return next;
      }
      // default price = sessions * perSessionPrice (kalau ada)
      const defaultTotal =
        perSessionPrice && perSessionPrice > 0 ? sessions * perSessionPrice : 0;
      return {
        ...prev,
        [sessions]: defaultTotal ? formatRupiahInput(String(defaultTotal)) : "",
      };
    });
  };

  // Kalau kategori berubah dan paket aktif, pastikan input tidak melewati max baru
  useEffect(() => {
    if (!enableSessionPackages) return;
    if (!perSessionPrice || perSessionPrice <= 0) return;

    setPackagePriceInputs((prev) => {
      const next = { ...prev };
      selectedPackageCounts.forEach((sessions) => {
        const current = rupiahInputToNumber(next[sessions] || "");
        const max = sessions * perSessionPrice;
        if (current > max) {
          next[sessions] = formatRupiahInput(String(max));
        }
      });
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCategoryId, perSessionPrice, enableSessionPackages]);

  // ====== Form states ======
  const [selectedCategoryLabel, setSelectedCategoryLabel] =
    useState<string>("");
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
  const [showCategoryList, setShowCategoryList] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // ====== Time picker kustom (wheel) ======
  const [showCustomPicker, setShowCustomPicker] = useState(false);
  const [tempTime, setTempTime] = useState(new Date());
  const [activeTarget, setActiveTarget] = useState<"start" | "end">("start");

  const { width, height } = useWindowDimensions();
  const modalWidth = Math.min(520, width - 24);
  const wheelHeight = Math.min(320, Math.max(220, Math.floor(height * 0.35)));
  const itemHeight = 44;
  const HOURS = useMemo(() => Array.from({ length: 24 }, (_, i) => i), []);
  const MINUTES = useMemo(
    () => [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55],
    []
  );

  const hourRef = useRef<FlatList<number>>(null);
  const minuteRef = useRef<FlatList<number>>(null);

  const [hourIdx, setHourIdx] = useState<number>(tempTime.getHours());
  const [minuteIdx, setMinuteIdx] = useState<number>(
    Math.max(0, MINUTES.indexOf(tempTime.getMinutes()))
  );

  const clamp = (n: number, lo: number, hi: number) =>
    Math.min(Math.max(n, lo), hi);
  const offsetToIdx = (offsetY: number) => Math.round(offsetY / itemHeight);

  const onHourSnap = (e: any) => {
    const idx = clamp(
      offsetToIdx(e.nativeEvent.contentOffset.y),
      0,
      HOURS.length - 1
    );
    setHourIdx(idx);
    const h = HOURS[idx];
    const d = new Date(tempTime);
    d.setHours(h);
    setTempTime(d);
  };

  const onMinuteSnap = (e: any) => {
    const idx = clamp(
      offsetToIdx(e.nativeEvent.contentOffset.y),
      0,
      MINUTES.length - 1
    );
    setMinuteIdx(idx);
    const m = MINUTES[idx];
    const d = new Date(tempTime);
    d.setMinutes(m);
    setTempTime(d);
  };

  const onHourScroll = (e: any) => {
    const idx = clamp(
      offsetToIdx(e.nativeEvent.contentOffset.y),
      0,
      HOURS.length - 1
    );
    setHourIdx(idx);
  };

  const onMinuteScroll = (e: any) => {
    const idx = clamp(
      offsetToIdx(e.nativeEvent.contentOffset.y),
      0,
      MINUTES.length - 1
    );
    setMinuteIdx(idx);
  };

  const renderWheelItem = (value: number, selected: boolean) => (
    <View style={{ height: itemHeight, justifyContent: "center" }}>
      <Text
        className={`text-center text-xl ${selected ? "text-[#E7CA66] font-bold" : "text-white/60"
          }`}
      >
        {String(value).padStart(2, "0")}
      </Text>
    </View>
  );

  const toggleDay = (day: string) =>
    setSelectedDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );

  const resetForm = () => {
    setSelectedCategoryId(null);
    setSelectedCategoryLabel("");
    setSelectedDays([]);
    const s = new Date();
    s.setHours(8, 0, 0, 0);
    const e = new Date();
    e.setHours(17, 0, 0, 0);
    setStartTime(s);
    setEndTime(e);
    setEditingId(null);
    setSelectedBookings([]);

    // paket sesi reset
    setEnableSessionPackages(false);
    setSelectedPackageCounts([]);
    setPackagePriceInputs({});
  };

  const handleSave = async () => {
    if (!authUserId) {
      Alert.alert("Error", "Silakan login ulang.");
      return;
    }
    if (!selectedCategoryId) {
      Alert.alert("Peringatan", "Pilih kategori layanan terlebih dahulu.");
      return;
    }
    if (selectedDays.length === 0) {
      Alert.alert("Peringatan", "Pilih minimal 1 hari.");
      return;
    }
    if (selectedBookings.length === 0) {
      Alert.alert("Peringatan", "Pilih minimal 1 tipe booking.");
      return;
    }

    // ===== paket sesi validasi =====
    let sessionPackagesPayload: SessionPackage[] = [];

    if (enableSessionPackages) {
      if (!perSessionPrice || perSessionPrice <= 0) {
        Alert.alert(
          "Harga per sesi belum ada",
          "Silakan atur harga layanan kamu di halaman Category Trainer (Specialist) terlebih dahulu."
        );
        return;
      }

      if (selectedPackageCounts.length === 0) {
        Alert.alert("Peringatan", "Pilih minimal 1 paket sesi (5/10/15/20/30).");
        return;
      }

      for (const sessions of selectedPackageCounts) {
        const input = packagePriceInputs[sessions] || "";
        const price = rupiahInputToNumber(input);
        const max = sessions * perSessionPrice;

        if (!price || price <= 0) {
          Alert.alert(
            "Harga paket belum valid",
            `Masukkan harga untuk Paket ${sessions} sesi.`
          );
          return;
        }
        if (price > max) {
          Alert.alert(
            "Harga terlalu tinggi",
            `Harga Paket ${sessions} sesi maksimal ${formatRupiah(max)} (=${sessions} x ${formatRupiah(
              perSessionPrice
            )}).`
          );
          return;
        }

        sessionPackagesPayload.push({ sessions, price });
      }
    }

    const start = toHHMM(startTime) + ":00";
    const end = toHHMM(endTime) + ":00";

    const toMin = (d: Date) => d.getHours() * 60 + d.getMinutes();
    const dur = toMin(endTime) - toMin(startTime);

    if (dur <= 0) {
      Alert.alert(
        "Waktu tidak valid",
        "Jam selesai harus lebih besar dari jam mulai."
      );
      return;
    }

    if (dur < 30) {
      Alert.alert("Terlalu pendek", "Durasi minimal 30 menit.");
      return;
    }

    try {
      await upsert({
        id: editingId ?? undefined,
        trainer_id: authUserId,
        service_category_id: selectedCategoryId,
        days: selectedDays.map(dayLabelToInt),
        start_time: start,
        end_time: end,
        booking_types: selectedBookings,

        // ===== tambahan: paket sesi (opsional) =====
        // NOTE: pastikan kolom ini ada (mis: session_packages jsonb) di table availability kamu.
        session_packages: enableSessionPackages ? sessionPackagesPayload : [],
      } as any);

      resetForm();
      Alert.alert("Berhasil", `Jadwal ${editingId ? "diperbarui" : "disimpan"}!`);
    } catch (e: any) {
      // Kalau kolom session_packages belum ada di DB, Supabase akan error.
      // Kamu bisa buat kolomnya (jsonb) atau sementara comment field session_packages di atas.
      logErrorToServer({
        error: e,
        tag: "TrainerAvailabilityScreen:handleSave",
      });
      Alert.alert("Error", "Gagal menyimpan jadwal.");
    }
  };

  const handleEdit = (item: OpenWork) => {
    setSelectedCategoryId(item.serviceCategoryId);
    setSelectedCategoryLabel(item.categoryLabel);
    setSelectedDays(item.days);

    const [sh, sm] = item.start.split(":").map(Number);
    const [eh, em] = item.end.split(":").map(Number);
    const s = new Date();
    s.setHours(sh, sm, 0, 0);
    const e = new Date();
    e.setHours(eh, em, 0, 0);
    setStartTime(s);
    setEndTime(e);
    setActiveTarget("start");
    setEditingId(item.id);
    setSelectedBookings(item.bookingTypes || []);

    // paket sesi -> load ke form
    const pkgs = item.sessionPackages ?? [];
    if (pkgs.length) {
      setEnableSessionPackages(true);
      const counts = pkgs.map((p) => p.sessions).sort((a, b) => a - b);
      setSelectedPackageCounts(counts);
      const inputs: Record<number, string> = {};
      pkgs.forEach((p) => {
        inputs[p.sessions] = formatRupiahInput(String(p.price));
      });
      setPackagePriceInputs(inputs);
    } else {
      setEnableSessionPackages(false);
      setSelectedPackageCounts([]);
      setPackagePriceInputs({});
    }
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
            logErrorToServer({
              error: e,
              tag: "TrainerAvailabilityScreen:handleDelete(gagal menghapus jadwal)",
            });
            Alert.alert("Error", "Gagal menghapus jadwal.");
          }
        },
      },
    ]);
  };

  useEffect(() => {
    if (!showCustomPicker) return;
    const hh = tempTime.getHours();
    const mmIdx = Math.max(0, MINUTES.indexOf(tempTime.getMinutes()));
    setHourIdx(hh);
    setMinuteIdx(mmIdx);
    requestAnimationFrame(() => {
      hourRef.current?.scrollToOffset({
        offset: itemHeight * hh,
        animated: false,
      });
      minuteRef.current?.scrollToOffset({
        offset: itemHeight * mmIdx,
        animated: false,
      });
    });
  }, [showCustomPicker, MINUTES, tempTime]);

  return (
    <LinearGradient
      colors={["#000000", "#1A1A1A", "#0D0D0D"]}
      style={{ flex: 1, paddingTop: hp(5), paddingHorizontal: wp(5) }}
    >
      <HeaderActions
        backTo="/trainer"
        showChatDot={true}
        onPressChat={() => router.push("/trainer/message/TrainerChatList")}
      />

      <Text className="text-center text-[#E7CA66] font-bold text-3xl mb-6 pt-[28px] tracking-wide">
        Trainer Availability
      </Text>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 60 }}
        scrollEnabled={!showCustomPicker}
      >
        <View className="bg-[#1C1B1B]/80 p-5 rounded-2xl mb-6 border border-[#E7CA66]/20 shadow-2xl">
          {/* CATEGORY (from hook) */}
          <Text className="text-[#E7CA66] mb-2 font-semibold text-lg">
            Pilih Kategori Layanan
          </Text>

          <TouchableOpacity
            onPress={() => setShowCategoryList((s) => !s)}
            className="bg-[#0D0D0D] px-4 py-3 rounded-xl flex-row justify-between items-center border border-[#E7CA66]/30"
            disabled={specsLoading}
          >
            <Text className="text-white text-base">
              {selectedCategoryLabel ||
                (specsLoading
                  ? "Memuat kategori..."
                  : "Pilih kategori pelatihan")}
            </Text>
            <ChevronDownIcon color="#E7CA66" size={22} />
          </TouchableOpacity>

          {showCategoryList && (
            <View className="bg-[#1C1B1B] border border-[#E7CA66]/30 rounded-xl mt-2">
              {categoryOptions.length === 0 ? (
                <View className="px-4 py-3">
                  <Text className="text-neutral-400 text-sm">
                    Belum ada kategori terverifikasi.
                  </Text>
                </View>
              ) : (
                categoryOptions.map((c) => (
                  <TouchableOpacity
                    key={c.id}
                    onPress={() => {
                      setSelectedCategoryId(c.id);
                      setSelectedCategoryLabel(c.label);
                      setShowCategoryList(false);
                    }}
                    className="px-4 py-3 border-b border-[#E7CA66]/10"
                  >
                    <Text className="text-white text-base">{c.label}</Text>
                  </TouchableOpacity>
                ))
              )}
            </View>
          )}

          {/* BOOKING TYPES */}
          <Text className="text-[#E7CA66] mt-6 mb-2 font-semibold text-lg">
            Tipe Booking yang Dibuka
          </Text>

          <View className="flex-row flex-wrap gap-2">
            {bookingTypes.map((type) => {
              const active = selectedBookings.includes(type);
              return (
                <TouchableOpacity
                  key={type}
                  onPress={() =>
                    setSelectedBookings((prev) =>
                      prev.includes(type)
                        ? prev.filter((t) => t !== type)
                        : [...prev, type]
                    )
                  }
                  className={`px-4 py-2 rounded-full border ${active
                    ? "bg-[#E7CA66] border-[#E7CA66]"
                    : "bg-[#0D0D0D] border-[#E7CA66]/20"
                    }`}
                >
                  <Text
                    className={`font-semibold ${active ? "text-black" : "text-[#E7CA66]"
                      }`}
                  >
                    {type}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* ===== PAKET SESI ===== */}
          <Text className="text-[#E7CA66] mt-6 mb-2 font-semibold text-lg">
            Paket Sesi
          </Text>

          <TouchableOpacity
            onPress={() => setEnableSessionPackages((s) => !s)}
            activeOpacity={0.9}
            className="bg-[#0D0D0D] px-4 py-3 rounded-xl flex-row justify-between items-center border border-[#E7CA66]/30"
          >
            <View>
              <Text className="text-white font-semibold">Aktifkan paket sesi</Text>
              <Text className="text-[11px] text-white/50 mt-0.5">
                Tawarkan harga paket (5, 10, 15, 20, 30 sesi)
              </Text>
            </View>

            {/* custom switch */}
            <View
              className={`w-[52px] h-[28px] rounded-full p-1 border ${enableSessionPackages
                ? "bg-[#E7CA66] border-[#E7CA66]"
                : "bg-white/10 border-white/15"
                }`}
            >
              <View
                className={`w-[20px] h-[20px] rounded-full ${enableSessionPackages ? "bg-black ml-auto" : "bg-white/60"
                  }`}
              />
            </View>
          </TouchableOpacity>

          {enableSessionPackages && (
            <View className="mt-3 bg-[#0D0D0D] rounded-2xl border border-[#E7CA66]/15 p-4">
              <View className="flex-row items-start justify-between">
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text className="text-[#E7CA66] font-semibold">
                    Harga per sesi (acuan)
                  </Text>
                  <Text className="text-white/70 text-[11px] mt-0.5 leading-4">
                    Maksimal harga paket = jumlah sesi × harga per sesi layanan kamu.
                  </Text>
                </View>

                <View className="items-end">
                  <Text className="text-[#E7CA66] font-bold text-[15px]">
                    {perSessionPrice ? formatRupiah(perSessionPrice) : "-"}
                  </Text>
                  <TouchableOpacity
                    onPress={() => router.push("/trainer/specialist")}
                    className="mt-1 px-3 py-1.5 rounded-full border border-[#E7CA66]/30 bg-white/5"
                    activeOpacity={0.9}
                  >
                    <Text className="text-[#E7CA66] text-[10px] font-semibold">
                      Atur di Category Trainer
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {!perSessionPrice ? (
                <View className="mt-3 p-3 rounded-xl border border-[#E7CA66]/25 bg-[#E7CA66]/10">
                  <Text className="text-[#E7CA66] text-[11px] leading-4">
                    Harga per sesi untuk kategori ini belum tersedia. Buka{" "}
                    <Text className="font-bold text-[#E7CA66]">Category Trainer</Text> dan isi
                    harga per sesi terlebih dahulu, lalu kembali ke sini.
                  </Text>
                </View>

              ) : (
                <>
                  <Text className="text-[#E7CA66] font-semibold mt-4 mb-2">
                    Pilih Paket
                  </Text>

                  <View className="flex-row flex-wrap gap-2">
                    {PACKAGE_OPTIONS.map((count) => {
                      const active = selectedPackageCounts.includes(count);
                      return (
                        <TouchableOpacity
                          key={count}
                          onPress={() => togglePackage(count)}
                          activeOpacity={0.9}
                          className={`px-4 py-2 rounded-full border ${active
                            ? "bg-[#E7CA66] border-[#E7CA66]"
                            : "bg-black/20 border-[#E7CA66]/20"
                            }`}
                        >
                          <Text
                            className={`font-bold ${active ? "text-black" : "text-[#E7CA66]"
                              }`}
                          >
                            {count} sesi
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {/* Inputs for each selected package */}
                  {selectedPackageCounts.length > 0 && (
                    <View className="mt-4">
                      <Text className="text-white/60 text-[11px] mb-2">
                        Masukkan harga total per paket (boleh lebih murah, tidak boleh lebih mahal).
                      </Text>

                      <View className="gap-3">
                        {selectedPackageCounts.map((sessions) => {
                          const max = sessions * (perSessionPrice || 0);
                          const v = packagePriceInputs[sessions] || "";

                          return (
                            <View
                              key={`pkg-${sessions}`}
                              className="rounded-2xl border border-[#E7CA66]/15 bg-black/20 p-3"
                            >
                              <View className="flex-row justify-between items-center">
                                <View>
                                  <Text className="text-[#E7CA66] font-bold">
                                    Paket {sessions} sesi
                                  </Text>
                                  <Text className="text-white/50 text-[10px] mt-0.5">
                                    Maks: {formatRupiah(max)} ({sessions} ×{" "}
                                    {formatRupiah(perSessionPrice)})
                                  </Text>
                                </View>

                                <TouchableOpacity
                                  onPress={() =>
                                    setPackagePriceInputs((prev) => ({
                                      ...prev,
                                      [sessions]: formatRupiahInput(String(max)),
                                    }))
                                  }
                                  className="px-3 py-1.5 rounded-full border border-[#E7CA66]/25 bg-white/5"
                                  activeOpacity={0.9}
                                >
                                  <Text className="text-[#E7CA66] text-[10px] font-semibold">
                                    Set max
                                  </Text>
                                </TouchableOpacity>
                              </View>

                              <View className="mt-2 flex-row items-center">
                                <Text className="text-white/40 mr-2 text-[12px]">
                                  Harga:
                                </Text>
                                <TextInput
                                  value={v}
                                  onChangeText={(t) =>
                                    setPackagePriceInputs((prev) => ({
                                      ...prev,
                                      [sessions]: formatRupiahInput(t),
                                    }))
                                  }
                                  placeholder="Rp 0"
                                  placeholderTextColor="rgba(255,255,255,0.25)"
                                  keyboardType="numeric"
                                  className="flex-1 px-3 py-2 rounded-xl border border-[#E7CA66]/20 bg-[#0D0D0D] text-[#E7CA66] font-semibold"
                                />
                              </View>

                              {/* live validation hint */}
                              {rupiahInputToNumber(v) > max && (
                                <Text className="text-red-300 text-[10px] mt-1">
                                  Melebihi maksimal. Turunkan hingga ≤{" "}
                                  {formatRupiah(max)}.
                                </Text>
                              )}
                            </View>
                          );
                        })}
                      </View>
                    </View>
                  )}
                </>
              )}
            </View>
          )}

          {/* DAYS MULTI SELECT */}
          <Text className="text-[#E7CA66] mt-6 mb-2 font-semibold text-lg">
            Pilih Hari
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {daysList.map((day) => {
              const active = selectedDays.includes(day);
              return (
                <TouchableOpacity
                  key={day}
                  onPress={() => toggleDay(day)}
                  className={`px-4 py-2 rounded-full border ${active
                    ? "bg-[#E7CA66] border-[#E7CA66]"
                    : "bg-[#0D0D0D] border-[#E7CA66]/20"
                    }`}
                >
                  <Text
                    className={`font-semibold ${active ? "text-black" : "text-[#E7CA66]"
                      }`}
                  >
                    {day}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* TIME RANGE */}
          <Text className="text-[#E7CA66] mt-6 mb-2 font-semibold text-lg">
            Rentang Waktu
          </Text>

          <View className="flex-row justify-between mt-2">
            {/* START */}
            <TouchableOpacity
              onPress={() => {
                setActiveTarget("start");
                setTempTime(startTime);
                setShowCustomPicker(true);
              }}
              className="flex-1 bg-[#0D0D0D] rounded-2xl py-4 mr-2 border border-[#E7CA66]/30 items-center"
              activeOpacity={0.8}
            >
              <Text className="text-neutral-300 text-[11px]">Mulai</Text>
              <Text className="text-[#E7CA66] text-lg font-semibold">
                {toHHMM(startTime)}
              </Text>
            </TouchableOpacity>

            {/* END */}
            <TouchableOpacity
              onPress={() => {
                setActiveTarget("end");
                setTempTime(endTime);
                setShowCustomPicker(true);
              }}
              className="flex-1 bg-[#0D0D0D] rounded-2xl py-4 ml-2 border border-[#E7CA66]/30 items-center"
              activeOpacity={0.8}
            >
              <Text className="text-neutral-300 text-[11px]">Selesai</Text>
              <Text className="text-[#E7CA66] text-lg font-semibold">
                {toHHMM(endTime)}
              </Text>
            </TouchableOpacity>
          </View>

          {/* MODAL TIME PICKER */}
          <Modal
            visible={showCustomPicker}
            transparent
            animationType="fade"
            statusBarTranslucent
          >
            <View className="flex-1 bg-black/70 justify-center items-center px-3">
              <View
                className="bg-[#1C1B1B] rounded-2xl border border-[#E7CA66]/20"
                style={{ width: modalWidth, padding: 16 }}
              >
                <Text className="text-[#E7CA66] text-center font-bold text-2xl mb-3">
                  {activeTarget === "start"
                    ? "Pilih Jam Mulai"
                    : "Pilih Jam Selesai"}
                </Text>

                <View style={{ alignItems: "center" }}>
                  <View
                    style={{
                      position: "absolute",
                      top: (wheelHeight - itemHeight) / 2,
                      width: modalWidth - 32,
                      height: itemHeight,
                      borderTopWidth: 1,
                      borderBottomWidth: 1,
                      borderColor: "rgba(231,202,102,0.25)",
                      zIndex: 1,
                    }}
                  />
                </View>

                <View className="flex-row justify-center items-center">
                  {/* Hour wheel */}
                  <FlatList
                    ref={hourRef}
                    data={HOURS}
                    keyExtractor={(v) => `h-${v}`}
                    showsVerticalScrollIndicator={false}
                    style={{ height: wheelHeight, width: 80 }}
                    contentContainerStyle={{
                      paddingTop: (wheelHeight - itemHeight) / 2,
                      paddingBottom: (wheelHeight - itemHeight) / 2,
                    }}
                    getItemLayout={(_, index) => ({
                      length: itemHeight,
                      offset: itemHeight * index,
                      index,
                    })}
                    snapToInterval={itemHeight}
                    decelerationRate="fast"
                    onScroll={onHourScroll}
                    onMomentumScrollEnd={onHourSnap}
                    scrollEventThrottle={16}
                    nestedScrollEnabled
                    renderItem={({ item, index }) =>
                      renderWheelItem(item, index === hourIdx)
                    }
                  />

                  <Text className="text-[#E7CA66] text-3xl mx-3 font-bold">
                    :
                  </Text>

                  {/* Minute wheel */}
                  <FlatList
                    ref={minuteRef}
                    data={MINUTES}
                    keyExtractor={(v) => `m-${v}`}
                    showsVerticalScrollIndicator={false}
                    style={{ height: wheelHeight, width: 80 }}
                    contentContainerStyle={{
                      paddingTop: (wheelHeight - itemHeight) / 2,
                      paddingBottom: (wheelHeight - itemHeight) / 2,
                    }}
                    getItemLayout={(_, index) => ({
                      length: itemHeight,
                      offset: itemHeight * index,
                      index,
                    })}
                    snapToInterval={itemHeight}
                    decelerationRate="fast"
                    onScroll={onMinuteScroll}
                    onMomentumScrollEnd={onMinuteSnap}
                    scrollEventThrottle={16}
                    nestedScrollEnabled
                    renderItem={({ item, index }) =>
                      renderWheelItem(item, index === minuteIdx)
                    }
                  />
                </View>

                {/* tombol */}
                <View className="flex-row mt-5">
                  <TouchableOpacity
                    onPress={() => setShowCustomPicker(false)}
                    className="flex-1 py-3 rounded-xl border border-[#E7CA66]/40 mr-2 bg-[#0D0D0D]"
                  >
                    <Text className="text-center text-[#E7CA66] font-semibold">
                      Batal
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => {
                      if (activeTarget === "start") setStartTime(tempTime);
                      else setEndTime(tempTime);
                      setShowCustomPicker(false);
                    }}
                    className="flex-1 py-3 rounded-xl bg-[#E7CA66] ml-2"
                  >
                    <Text className="text-center text-black font-bold">
                      Simpan
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Modal>

          {/* SAVE BUTTON */}
          <TouchableOpacity onPress={handleSave} className="mt-7">
            <LinearGradient
              colors={["#E7CA66", "#C3923A", "#B8860B"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                borderRadius: 9999,
                paddingVertical: 14,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text className="text-black font-bold text-lg tracking-wide">
                {editingId ? "Perbarui Jadwal" : "Simpan Jadwal"}
              </Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {/* LIST SECTION */}
        <Text className="text-[#E7CA66] font-semibold text-xl mb-3">
          Jadwal Anda
        </Text>

        {availLoading ? (
          <Text className="text-gray-400 text-center mt-4">Memuat jadwal…</Text>
        ) : openWorks.length === 0 ? (
          <Text className="text-gray-400 text-center mt-4">
            Belum ada jadwal.
          </Text>
        ) : (
          openWorks.map((item) => (
            <View
              key={item.id}
              className="bg-[#1C1B1B] border border-[#E7CA66]/20 p-5 rounded-2xl mb-4 shadow-xl"
            >
              <View className="flex-row justify-between items-start">
                <View className="flex-1">
                  <Text className="text-[#E7CA66] font-bold text-lg">
                    {item.categoryLabel}
                  </Text>

                  <Text className="text-gray-300 mt-1 text-sm">
                    Hari: {item.days?.length ? item.days.join(", ") : "-"}
                  </Text>

                  <Text className="text-gray-300 text-sm mt-1">
                    Jam: {item.start} - {item.end}
                  </Text>

                  <Text className="text-gray-300 text-sm mt-1">
                    Tipe Booking:{" "}
                    {item.bookingTypes?.length
                      ? item.bookingTypes.join(", ")
                      : "-"}
                  </Text>

                  <Text className="text-gray-300 text-sm mt-1">
                    Paket Sesi:{" "}
                    {item.sessionPackages?.length
                      ? item.sessionPackages
                        .slice()
                        .sort((a, b) => a.sessions - b.sessions)
                        .map(
                          (p) => `${p.sessions} sesi (${formatRupiah(p.price)})`
                        )
                        .join(" • ")
                      : "-"}
                  </Text>
                </View>

                <View className="flex-row gap-5">
                  <TouchableOpacity onPress={() => handleEdit(item)}>
                    <PencilIcon color="#C79B44" size={wp(6)} />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => handleDelete(item.id)}>
                    <TrashIcon color="#B8860B" size={wp(6)} />
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </LinearGradient>
  );
};

export default TrainerAvailabilityScreen;
