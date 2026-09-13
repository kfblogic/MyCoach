// app/customer/booking/calendarsessions.tsx
import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import {
  View, Text, TouchableOpacity, ScrollView, Animated, Platform,
  Modal, RefreshControl,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { svgIcon } from "@lib/icons";
import ChevronLeftSvg from "@icons/chevron-left.svg";
import ChevronRightSvg from "@icons/chevron-right.svg";

const ChevronLeftIcon = svgIcon(ChevronLeftSvg);
const ChevronRightIcon = svgIcon(ChevronRightSvg);
import DateTimePicker from "@react-native-community/datetimepicker";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
// Ikon paket Figma; nama lama dipertahankan sebagai alias agar JSX tak berubah.
import {
  EditIcon as PencilIcon, TrashIconFigma as TrashIcon, AddIcon as PlusCircleIcon,
  CalendarIcon as CalendarDaysIcon, ClockIcon, CheckIcon as CheckCircleIcon, ChevronDownIcon,
} from "@lib/icons";
import { RESCHEDULE_SESSIONS_KEY, BOOKING_SESSIONS_KEY } from "@lib/bookingStorageKeys";
import { supabase } from "@lib/supabase";
import { showAppAlert } from "@components/ui/AppAlert";
import { useTrainerAvailabilityRealtime } from "@hooks/trainer/useTrainerAvailabilityRealtime";
import HeaderActions, { useHeaderContentTop } from "@ui/BackChatHeader";
import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import { formatSessionDate } from "@lib/formatSessionDate";
import { heightPercentageToDP as hp } from "react-native-responsive-screen";
import { blocksSlot } from "@lib/booking/slotConflict";
import {
  fetchActiveScheduleBlocks,
  isSlotBlocked,
  isTrainerCurrentlyBlocked,
  type ScheduleBlockRow,
} from "@lib/booking/scheduleBlocks";

// === Konstanta baru ===
const ROLLING_DAYS = 90;       // disable tanggal di luar 90 hari ke depan
const MIN_LEAD_HOURS = 1;      // lead time minimal (1 jam sesuai window notif konfirmasi trainer)


type Session = {
  date: string; // YYYY-MM-DD
  time: string; // "HH:MM" atau "HH:MM AM/PM"
};

// Perluas type hook agar mendukung duration_minutes (opsional, aman bila kolom belum ada)
type Avail = ReturnType<typeof useTrainerAvailabilityRealtime>["items"][number] & {
  duration_minutes?: number | null;
};

export default function CalendarSessionScreen() {
  const headerTop = useHeaderContentTop();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const {
    mode, trainerId, bookingId, originalCount: originalCountParam,
    serviceCategoryId, serviceCategoryName, serviceDuration,
    maxSessions: maxSessionsParam, targetDate, targetTime
  } = useLocalSearchParams<{
    mode?: string; trainerId?: string; bookingId?: string; originalCount?: string;
    serviceCategoryId?: string; serviceCategoryName?: string; serviceDuration?: string;
    maxSessions?: string;
    targetDate?: string;
    targetTime?: string;
  }>();
  const serviceStep = useMemo(
    () => (serviceDuration ? Math.max(1, parseInt(String(serviceDuration), 10)) : 60),
    [serviceDuration]
  );
  const [maxReschedSessions, setMaxReschedSessions] = useState<number | null>(null);
  const [maxNewSessions, setMaxNewSessions] = useState<number | null>(null);


  const STORAGE_KEY = mode === "reschedule" ? RESCHEDULE_SESSIONS_KEY : BOOKING_SESSIONS_KEY;

  const [markedDates, setMarkedDates] = useState<Record<string, any>>({});
  const [selectedDate, setSelectedDate] = useState<string>("");
  // Bulan yang sedang ditampilkan pada grid kalender custom.
  const [visibleMonth, setVisibleMonth] = useState<Date>(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedTime, setSelectedTime] = useState<Date>(new Date());
  const [showTimePicker, setShowTimePicker] = useState<boolean>(false);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [availableSlots, setAvailableSlots] = useState<string[]>([]);
  const [allSlots, setAllSlots] = useState<string[]>([]);
  const [disabledMap, setDisabledMap] = useState<Record<string, { disabled: boolean; disableTouchEvent: boolean }>>({});
  const [slotsLoading, setSlotsLoading] = useState(false);
  const calcSeqRef = useRef(0);
  const fadeAnim = useRef(new Animated.Value(0)).current;

  const { items: rawAvailability, reload: reloadAvailability } = useTrainerAvailabilityRealtime(trainerId || undefined);
  const availability = rawAvailability as Avail[];

  // Block Time / Vacation Mode / Pause New Bookings trainer ini — sesi di
  // dalam jendela block_time/vacation dicoret dari slot, dan selama trainer
  // sedang di-block (kind apapun) seluruh alur booking ditutup.
  const [scheduleBlocks, setScheduleBlocks] = useState<ScheduleBlockRow[]>([]);
  useEffect(() => {
    if (!trainerId) { setScheduleBlocks([]); return; }
    let active = true;
    fetchActiveScheduleBlocks([trainerId]).then((map) => {
      if (active) setScheduleBlocks(map[trainerId] ?? []);
    });
    return () => { active = false; };
  }, [trainerId]);
  const trainerBookingPaused = isTrainerCurrentlyBlocked(scheduleBlocks);

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await reloadAvailability();
    setRefreshing(false);
  }, [reloadAvailability]);

  const noSlotsToday = !!selectedDate && availableSlots.length === 0;

  const isBlank = (v: any) => v == null || String(v).trim() === "" || v === "undefined" || v === "null";
  const matchWindowByCategory = (row: Avail) => {
    const want = isBlank(serviceCategoryId) ? null : String(serviceCategoryId).trim();
    const have = isBlank((row as any).service_category_id) ? null : String((row as any).service_category_id).trim();
    // Jika availability tidak punya kategori (umum), anggap match.
    if (have === null) return true;
    if (want === null) return true;
    return have === want;
  };

  // ==== Helpers tanggal & waktu
  const toISODate = (input: string) =>
  (/^\d{4}-\d{2}-\d{2}$/.test(input)
    ? input
    : ((d) => (isNaN(d.getTime()) ? input : d.toISOString().split("T")[0]))(
      new Date(input)
    ));
  const dayOfWeekNumber = (iso: string) => {
    const js = new Date(iso + "T00:00:00").getDay();
    return js === 0 ? 7 : js;
  };

  const normalizeToHM = (raw?: string | null): string | null => {
    if (!raw) return null;
    let s = String(raw).trim().toUpperCase();

    // AM/PM?
    const ampm = s.endsWith("AM") || s.endsWith("PM") ? s.slice(-2) : null;
    if (ampm) s = s.slice(0, -2).trim();

    // ganti titik ke kolon, buang detik
    s = s.replace(/\./g, ":");
    const m = s.match(/^(\d{1,2}):?(\d{0,2})/);
    if (!m) return null;

    let h = parseInt(m[1], 10);
    let mm = m[2] ? parseInt(m[2].slice(0, 2) || "0", 10) : 0;

    if (ampm === "PM" && h < 12) h += 12;
    if (ampm === "AM" && h === 12) h = 0;

    if (Number.isNaN(h) || Number.isNaN(mm)) return null;
    return `${String(h).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
  };

  const hmFromDate = (d: Date) =>
    `${String(d.getHours()).padStart(2, "0")}:${String(
      d.getMinutes()
    ).padStart(2, "0")}`;


  const parseHM = (s: string): { h: number; m: number } => {
    const hm = normalizeToHM(s) || "00:00";
    const [hStr, mStr] = hm.split(":");
    return { h: parseInt(hStr, 10), m: parseInt(mStr, 10) };
  };
  // ---- Helpers jam → menit (mendukung 24:00) ----
  const hmToMinutes = (hm: string) => {
    const n = normalizeToHM(hm) || "00:00";
    const [h, m] = n.split(":").map((x) => parseInt(x, 10));
    return h * 60 + m;
  };
  const minutesToHM = (mins: number) => {
    // izinkan 0..1440
    const clamped = Math.max(0, Math.min(1440, mins));
    const h = Math.floor(clamped / 60);
    const m = clamped % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  };

  // Ganti compareHM agar pakai menit (0..1440)
  const compareHM = (a: string, b: string) => hmToMinutes(a) - hmToMinutes(b);

  // Tambah util tambah-menit berbasis menit-int
  const addMinutesHM = (hm: string, minutes: number) =>
    minutesToHM(hmToMinutes(hm) + minutes);

  // sebelumnya normalizeHM(); ganti semua pemanggilan ke fungsi baru ini:
  const normalizeHM = (s?: string | null) => normalizeToHM(s);

  // Durasi slot efektif (per window → per kategori → default)
  const slotMinutesFor = (w?: Avail) => w?.duration_minutes || serviceStep;

  // Build slot dari satu window
  const buildSlots = (start: string, end: string, stepMin: number) => {
    const sHM = normalizeToHM(start) || "00:00";
    const eHM = normalizeToHM(end) || "00:00";

    let s = hmToMinutes(sHM);
    let e = hmToMinutes(eHM);

    // Jika end <= start, anggap crossing midnight → tambah 24 jam
    if (e <= s) e += 24 * 60;

    const out: string[] = [];
    let cur = s;
    while (cur + stepMin <= e) {
      // render jam untuk "hari ini" (mod 1440, supaya 24:00 jadi 00:00)
      const hm = minutesToHM(cur % (24 * 60));
      out.push(hm);
      cur += stepMin;
    }
    return out;
  };
  // Mark tanggal yang sudah dipilih user (dot)
  const markDatesFromSessions = (list: Session[]) => {
    const m: Record<string, any> = {};
    list.forEach((s) => {
      const d = toISODate(s.date);
      m[d] = { ...(m[d] || {}), marked: true, dotColor: "#E7CA66", customStyles: { container: { backgroundColor: "#1B1B1B" }, text: { color: "#E7CA66", fontWeight: "600" } } };
    });
    setMarkedDates(m);
  };

  // Dulu ada loader kedua di sini yang menganggap isi draft selalu array.
  // Untuk mode reschedule draft-nya berbentuk object ({bookingId, sessions, …}),
  // jadi `list.forEach` meledak: "list.forEach is not a function". Loader di
  // bawah sudah menangani kedua bentuk, jadi yang ini dihapus dan menyisakan
  // animasi fade-nya saja.
  useEffect(() => {
    Animated.timing(fadeAnim, { toValue: 1, duration: 700, useNativeDriver: true }).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (!raw) {
          setSessions([]);
          setMarkedDates({});
          return;
        }

        let list: Session[] = [];

        if (mode === "reschedule") {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            list = parsed; // fallback lama kalau keburu tersimpan sebagai array
          } else if (parsed && Array.isArray(parsed.sessions)) {
            list = parsed.sessions;
          }
        } else {
          // mode booking biasa
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            list = parsed;
          }
        }

        setSessions(list);
        markDatesFromSessions(list);
      } catch (e) {
        setSessions([]);
        setMarkedDates({});
      }
    })();
  }, [STORAGE_KEY, mode]);

  // ==== Disable hari tanpa availability (rolling 90 hari)
  useEffect(() => {
    if (!trainerId || availability.length === 0) { setDisabledMap({}); return; }
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const out: Record<string, { disabled: boolean; disableTouchEvent: boolean }> = {};

    const anyMatchable = availability.some((row) => matchWindowByCategory(row as any));

    for (let i = 0; i <= ROLLING_DAYS; i++) {
      const d = new Date(today); d.setDate(today.getDate() + i);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const dow = dayOfWeekNumber(iso);
      const hasRaw = availability.some((row) => {
        const days = Array.isArray(row.days) ? row.days.map((d: any) => Number(d)) : [];
        return days.includes(dow);
      });
      const hasCat = availability.some((row) => {
        const days = Array.isArray(row.days) ? row.days.map((d: any) => Number(d)) : [];
        return days.includes(dow) && matchWindowByCategory(row);
      });
      const has = hasCat || hasRaw;
      if (anyMatchable && !has) out[iso] = { disabled: true, disableTouchEvent: true };
    }
    setDisabledMap(out);
  }, [trainerId, availability, serviceCategoryId]);

  useEffect(() => {
    if (mode === "reschedule") {
      // existing logic reschedule
      const fromParam = Number(originalCountParam);
      if (!Number.isNaN(fromParam) && fromParam > 0) {
        setMaxReschedSessions(fromParam);
        return;
      }
      const loadOriginal = async () => {
        if (!bookingId) return;
        const { data, error } = await supabase
          .from("bookings")
          .select("id, sessions")
          .eq("id", bookingId)
          .maybeSingle();

        if (!error && data) {
          const count = Array.isArray(data.sessions) ? data.sessions.length : 1;
          setMaxReschedSessions(Math.max(1, count));
        } else {
          setMaxReschedSessions(1);
        }
      };
      loadOriginal();
      setMaxNewSessions(null);
    } else {
      // booking baru → pakai maxSessionsParam (misal 3 atau session_count paket)
      const fromParam = Number(maxSessionsParam);
      if (!Number.isNaN(fromParam) && fromParam > 0) {
        setMaxNewSessions(fromParam);
      } else {
        setMaxNewSessions(null); // artinya tidak dibatasi di sini
      }
      setMaxReschedSessions(null);
    }
  }, [mode, bookingId, originalCountParam, maxSessionsParam]);


  useEffect(() => {
    const run = async () => {
      if (!selectedDate || !trainerId) {
        setAvailableSlots([]);
        setSlotsLoading(false);
        return;
      }
      if (isTrainerCurrentlyBlocked(scheduleBlocks)) {
        // Trainer sedang Block Time / Vacation / Pause New Bookings — jangan
        // terima booking baru sama sekali selama jendela itu aktif.
        setAvailableSlots([]);
        setAllSlots([]);
        setSlotsLoading(false);
        return;
      }

      // naikkan seq agar kalkulasi lama tidak boleh commit
      const mySeq = ++calcSeqRef.current;
      setSlotsLoading(true);

      try {
        // 1) Kumpulkan jam bentrok (DB + draft lokal kecuali yg sedang diedit)
        // `bookings` tidak punya kolom `status` — status hidup per-sesi di dalam
        // jsonb `sessions`. Menyaringnya di server membuat PostgREST menolak
        // seluruh permintaan, jadi daftar bentrok selalu kosong dan customer
        // bisa memilih jam yang sudah dipakai trainer.
        const { data, error } = await supabase
          .from("bookings")
          .select("id, sessions")
          .eq("trainer_id", trainerId);
        if (error) {
          logErrorToServer({
            error: error,
            tag: "CalendarSessionScreen: load data bookings"
          })
        }
        const times: string[] = [];
        (data || []).forEach((b: any) => {
          if (bookingId && b.id === bookingId) return;
          const ss: { date: string; time: string; status?: string }[] = Array.isArray(b.sessions) ? b.sessions : [];
          ss.forEach((s) => {
            if (!blocksSlot(s.status)) return;
            if (toISODate(s.date) === selectedDate) {
              const t = normalizeHM(s.time);
              if (t) times.push(t);
            }
          });
        });
        sessions.forEach((s, idx) => {
          if (toISODate(s.date) === selectedDate && editingIndex !== idx) {
            const t = normalizeHM(s.time);
            if (t) times.push(t);
          }
        });
        const busySet = new Set(Array.from(new Set(times)).sort(compareHM));

        // 2) Hitung slot tersedia dari availability (dengan filter kategori ID)
        const dow = dayOfWeekNumber(selectedDate);
        const windowsRaw = availability.filter((row) => {
          const days = Array.isArray(row.days) ? row.days.map((d: any) => Number(d)) : [];
          return days.includes(dow);
        });
        const windowsCat = windowsRaw.filter((row) => matchWindowByCategory(row));
        const windows = windowsCat.length > 0 ? windowsCat : windowsRaw; // ⬅️ fallback ke umum
        let all = windows.flatMap((w) =>
          buildSlots(w.start_time, w.end_time, slotMinutesFor(w))
        );

        // 3) Filter busy + block_time/vacation trainer + lead-time
        all = all.filter((hm) => !busySet.has(hm));
        all = all.filter((hm) => !isSlotBlocked(scheduleBlocks, selectedDate, hm));
        const now = new Date();
        const slotsLeadOk = all.filter((hm) => {
          const { h, m } = parseHM(hm);
          const dt = new Date(`${selectedDate}T00:00:00`);
          dt.setHours(h, m, 0, 0);
          const diffH = (dt.getTime() - now.getTime()) / (1000 * 60 * 60);
          return diffH >= MIN_LEAD_HOURS;
        });

        // 4) Commit hanya jika belum ada kalkulasi lebih baru
        if (calcSeqRef.current === mySeq) {
          setAvailableSlots(Array.from(new Set(slotsLeadOk)).sort(compareHM));
          // Slot dalam jam kerja coach yang gagal lead-time tetap disimpan supaya
          // bisa ditampilkan redup ("Not Available") seperti Figma, bukan hilang.
          setAllSlots(Array.from(new Set(all)).sort(compareHM));
        }
      } catch (e) {
        logErrorToServer({
          error: e,
          tag: "calendarsession:getSlot"
        })
        if (calcSeqRef.current === mySeq) {
          setAvailableSlots([]);
        }
      } finally {
        setSlotsLoading(false);
      }
    };

    run();
  }, [selectedDate, trainerId, availability, serviceCategoryId, sessions, editingIndex, bookingId, scheduleBlocks]);

  // + Saat pilih hari: kosongkan slots seketika supaya tidak ada “bayangan” jadwal lama
  const handleDayPress = (day: any) => {
    const iso = day.dateString as string;
    if (iso === selectedDate && !slotsLoading) return;
    if (disabledMap[iso]?.disabled) {
      showAppAlert({ type: "warning", title: "Tidak tersedia", message: "Coach tidak memiliki slot pada tanggal ini." });
      return;
    }
    setAvailableSlots([]);       // ⬅️ cegah flicker jam lama
    setSlotsLoading(true);       // ⬅️ indikasi hitung ulang
    setSelectedDate(iso);
  };

  const addOrEditSession = () => {
    if (!selectedDate) { showAppAlert({ type: "warning", title: "Peringatan", message: "Pilih tanggal terlebih dahulu!" }); return; }

    // validasi slot tersedia & lead time
    const pickedHM = hmFromDate(selectedTime);
    if (!availableSlots.includes(pickedHM)) {
      showAppAlert({ type: "warning", title: "Tidak tersedia", message: "Jam ini tidak tersedia (di luar ketersediaan, tabrakan, atau kurang dari lead time). Pilih jam lain." });
      return;
    }

    // 🔒 Batas jumlah sesi
    if (mode === "reschedule" && maxReschedSessions !== null) {
      const isAdding = editingIndex === null;
      if (isAdding && sessions.length >= maxReschedSessions) {
        showAppAlert({
          type: "warning",
          title: "Batas sesi tercapai",
          message: `Kamu hanya boleh memilih hingga ${maxReschedSessions} sesi sesuai jumlah sesi awal.`,
        });
        return;
      }
    }

    if (mode !== "reschedule" && maxNewSessions !== null) {
      const isAdding = editingIndex === null;
      if (isAdding && sessions.length >= maxNewSessions) {
        showAppAlert({
          type: "warning",
          title: "Batas sesi tercapai",
          message: `Kamu hanya boleh memilih hingga ${maxNewSessions} sesi untuk booking ini.`,
        });
        return;
      }
    }


    const newSession: Session = { date: selectedDate, time: pickedHM };

    let updated: Session[];
    if (editingIndex !== null) {
      updated = [...sessions];
      updated[editingIndex] = newSession;
    } else {
      updated = [...sessions, newSession];
    }
    setEditingIndex(null);
    setSessions(updated);
    markDatesFromSessions(updated);
    // Tanggal SENGAJA tidak direset - slot ke-recompute otomatis (efek di baris
    // ~315 punya dependency `sessions`) karena jam yang baru ditambah harus
    // langsung kelihatan busy, dan user bisa langsung tambah sesi lain di
    // tanggal yang sama tanpa klik ulang kalendernya (ditemukan saat QA live
    // testing - sebelumnya di-reset ke "" jadi chip slot ikut hilang).
    showAppAlert({ type: "success", title: "Sesi Disimpan", message: "Sesi latihan telah disimpan!" });
  };

  const editSession = (i: number) => {
    const s = sessions[i];
    setSelectedDate(toISODate(s.date));
    const { h, m } = parseHM(s.time);
    const d = new Date(); d.setHours(h, m, 0, 0);
    setSelectedTime(d); setEditingIndex(i);
  };

  const deleteSession = (i: number) => {
    showAppAlert({
      type: "warning",
      title: "Hapus Sesi",
      message: "Yakin hapus sesi ini?",
      actions: [
        { label: "Batal", style: "cancel" },
        {
          label: "Hapus", style: "destructive", onPress: () => {
            const updated = sessions.filter((_, idx) => idx !== i);
            setSessions(updated); markDatesFromSessions(updated);
          }
        },
      ],
    });
  };

  const saveSessions = async () => {
    if (sessions.length === 0) {
      showAppAlert({ type: "warning", title: "Peringatan", message: "Tambahkan minimal satu sesi latihan!" });
      return;
    }

    if (mode === "reschedule") {
      // Sesi asal yang mau diganti ikut disimpan di draft. Sebelumnya hanya
      // disimpan sebagai state lokal di layar detail, dan state itu hilang
      // begitu layarnya di-mount ulang — akibatnya kartu "Confirm Reschedule"
      // tidak pernah muncul dan reschedule tidak bisa diselesaikan.
      const payload = {
        bookingId: bookingId ?? null,
        trainerId: trainerId ?? null,
        serviceCategoryId: serviceCategoryId ?? null,
        targetDate: targetDate ?? null,
        targetTime: targetTime ?? null,
        sessions,
      };

      await AsyncStorage.setItem(
        RESCHEDULE_SESSIONS_KEY,
        JSON.stringify(payload)
      );
    } else {
      await AsyncStorage.setItem(
        BOOKING_SESSIONS_KEY,
        JSON.stringify(sessions)
      );
    }

    showAppAlert({
      type: "success",
      title: "Berhasil",
      message: mode === "reschedule"
        ? "Jadwal reschedule tersimpan. Lanjutkan 'Confirm Reschedule' di halaman sebelumnya."
        : "Semua sesi berhasil disimpan!",
      actions: [{ label: "OK", onPress: () => router.back() }],
    });
  };


  // Chip slot
  const SlotChips: React.FC = () => {
    if (!selectedDate) return null;
    if (slotsLoading) {
      return <Text style={{ fontFamily: F.body, fontSize: cw(3), color: C.textSecondary, marginTop: cw(2) }}>Calculating slots…</Text>;
    }
    if (trainerBookingPaused) {
      return <Text style={{ fontFamily: F.body, fontSize: cw(3), color: C.error, marginTop: cw(2) }}>Coach sedang tidak menerima booking baru saat ini.</Text>;
    }
    if (allSlots.length === 0) {
      return <Text style={{ fontFamily: F.body, fontSize: cw(3), color: C.textSecondary, marginTop: cw(2) }}>No slots on this date.</Text>;
    }
    const availableSet = new Set(availableSlots);
    return (
      <View style={{ flexDirection: "row", flexWrap: "wrap", marginTop: cw(2.5) }}>
        {allSlots.map((hm) => {
          const usable = availableSet.has(hm);
          const picked = usable && hmFromDate(selectedTime) === hm;
          return (
            <TouchableOpacity
              key={hm}
              disabled={!usable}
              onPress={() => {
                const { h, m } = parseHM(hm);
                const d = new Date();
                d.setHours(h, m, 0, 0);
                setSelectedTime(d);
              }}
              style={{
                paddingHorizontal: cw(3.4),
                paddingVertical: cw(2),
                marginRight: cw(2),
                marginBottom: cw(2),
                borderRadius: cw(2),
                backgroundColor: picked ? C.primary : C.surfaceAlt,
                opacity: usable ? 1 : 0.35,
              }}
            >
              <Text
                style={{
                  fontFamily: F.body,
                  fontSize: cw(3.1),
                  color: picked ? C.bg : usable ? C.textPrimary : C.textMuted,
                }}
              >
                {hm}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    );
  };

  /**
   * Kalender bulan sesuai Figma: header "M / YYYY" + jumlah sesi + panah,
   * baris nama hari, lalu grid tanggal dengan 3 status
   * (tidak tersedia = merah, tersedia = putih, terpilih = kotak gold).
   */
  const MonthGrid: React.FC = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const maxDate = new Date(today);
    maxDate.setDate(maxDate.getDate() + ROLLING_DAYS);

    const first = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), 1);
    const daysInMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, 0).getDate();
    const leading = first.getDay(); // 0 = Minggu, sama dengan Figma
    const cells: (number | null)[] = [
      ...Array.from({ length: leading }, () => null),
      ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
    ];
    while (cells.length % 7 !== 0) cells.push(null);

    const canPrev = first > new Date(today.getFullYear(), today.getMonth(), 1);
    const canNext = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, 1) <= maxDate;

    return (
      <View style={{ marginBottom: hp("2.4%") }}>
        <View style={{ flexDirection: "row", alignItems: "center", marginBottom: hp("1.6%") }}>
          <Text style={{ fontFamily: F.bodyMedium, fontSize: cw(4.2), color: C.textPrimary }}>
            {visibleMonth.getMonth() + 1} / {visibleMonth.getFullYear()}
          </Text>
          <Text style={{ fontFamily: F.body, fontSize: cw(3.4), color: C.primary, marginLeft: cw(3) }}>
            {sessions.length} {sessions.length === 1 ? "Session" : "Sessions"}
          </Text>
          <View style={{ flex: 1 }} />
          <TouchableOpacity
            disabled={!canPrev}
            onPress={() => setVisibleMonth(new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() - 1, 1))}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            style={{ opacity: canPrev ? 1 : 0.35, marginRight: cw(4) }}
          >
            <ChevronLeftIcon size={cw(4.4)} color={C.textPrimary} />
          </TouchableOpacity>
          <TouchableOpacity
            disabled={!canNext}
            onPress={() => setVisibleMonth(new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, 1))}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            style={{ opacity: canNext ? 1 : 0.35 }}
          >
            <ChevronRightIcon size={cw(4.4)} color={C.textPrimary} />
          </TouchableOpacity>
        </View>

        <View style={{ flexDirection: "row" }}>
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
            <Text
              key={d}
              style={{
                flex: 1,
                textAlign: "center",
                fontFamily: F.body,
                fontSize: cw(3.2),
                color: C.textPrimary,
                marginBottom: hp("1%"),
              }}
            >
              {d}
            </Text>
          ))}
        </View>

        <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
          {cells.map((day, index) => {
            if (day === null) {
              return <View key={`empty-${index}`} style={{ width: "14.28%", height: cw(11) }} />;
            }

            const date = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), day);
            const iso = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
            const past = date < today;
            const beyond = date > maxDate;
            const blocked = past || beyond || !!disabledMap[iso];
            const selected = selectedDate === iso;
            const hasSession = !!markedDates[iso];

            return (
              <TouchableOpacity
                key={iso}
                disabled={blocked}
                activeOpacity={0.8}
                onPress={() => handleDayPress({ dateString: iso } as any)}
                style={{ width: "14.28%", height: cw(11), alignItems: "center", justifyContent: "center" }}
              >
                <View
                  style={{
                    width: cw(9),
                    height: cw(9),
                    borderRadius: cw(2.4),
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: selected ? C.primary : "transparent",
                    borderWidth: hasSession && !selected ? 1 : 0,
                    borderColor: C.primary,
                  }}
                >
                  <Text
                    style={{
                      fontFamily: F.body,
                      fontSize: cw(3.6),
                      color: selected ? C.bg : blocked ? C.error : C.textPrimary,
                    }}
                  >
                    {day}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    );
  };

  const SlotLegend: React.FC = () => (
    <View style={{ flexDirection: "row", alignItems: "center", gap: cw(4), marginTop: cw(1) }}>
      {[
        { label: "Not Available", color: C.textMuted },
        { label: "Available", color: C.textPrimary },
        { label: "Selected", color: C.primary },
      ].map((l) => (
        <View key={l.label} style={{ flexDirection: "row", alignItems: "center", gap: cw(1.4) }}>
          <View style={{ width: cw(2), height: cw(2), borderRadius: cw(1), backgroundColor: l.color }} />
          <Text style={{ fontFamily: F.body, fontSize: cw(2.7), color: C.textSecondary }}>{l.label}</Text>
        </View>
      ))}
    </View>
  );

  const reachedLimit =
    (
      mode === "reschedule"
        ? maxReschedSessions !== null && sessions.length >= maxReschedSessions && editingIndex === null
        : maxNewSessions !== null && sessions.length >= maxNewSessions && editingIndex === null
    );


  // === Render
  return (
    <LinearGradient colors={["#000000", "#121212", "#0A0A0A"]} style={{ flex: 1 }}>
      <HeaderActions backTo="back" title={mode === "reschedule" ? "Reschedule" : "Set Schedule"} forceDark hideChat />
      <ScrollView
        className="flex-1 p-5"
        contentContainerStyle={{ paddingTop: headerTop, paddingBottom: hp("10%") + insets.bottom + cw(16) }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#E7CA66" colors={["#E7CA66"]} />}
      >
        <Animated.View style={{ opacity: fadeAnim }}>
          {/* Grid bulan custom (Figma Set Schedule.png) — react-native-calendars
              tidak bisa menghasilkan header "6 / 2026 · N Sessions" + panah dan
              pewarnaan tiga status seperti mockup. */}
          <MonthGrid />
        </Animated.View>
        <Animated.View style={{ opacity: fadeAnim }}>

          {/* Pilih Jam */}
          <View className="mb-2">
            <View style={{ flexDirection: "row", alignItems: "center", gap: cw(2) }}>
              <ClockIcon size={cw(4.4)} color={C.primary} />
              <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.6), color: C.textPrimary }}>
                Set Available Slot
              </Text>
            </View>

            <SlotChips />
            <SlotLegend />

            {/* Picker manual (tetap tervalidasi saat tambah) */}
            <TouchableOpacity
              disabled={noSlotsToday}
              onPress={() => setShowTimePicker((v) => !v)}
              activeOpacity={0.8}
              className="bg-[#1B1B1B] rounded-2xl border border-[#E7CA66]/30 p-4 flex-row justify-between items-center mt-3"
            >
              <Text className="text-[#E7CA66] text-lg font-semibold">
                {hmFromDate(selectedTime)}
              </Text>
              <ChevronDownIcon size={20} color="#E7CA66" />
            </TouchableOpacity>

            {/* 2) ANDROID: pakai picker bawaan (modal) dan selalu tutup setelah pilih/dismiss */}
            {showTimePicker && Platform.OS === "android" && (
              <DateTimePicker
                value={selectedTime}
                mode="time"
                display="default"
                is24Hour={false}
                onChange={(e, time) => {
                  // e.type: 'set' saat pilih, 'dismissed' saat batal
                  if (e.type === "set" && time) setSelectedTime(time);
                  setShowTimePicker(false);
                }}
              />
            )}

            {/* 3) iOS: bungkus spinner dalam Modal transparan supaya bisa ditutup
            - tap tombol toggle lagi -> setShowTimePicker(false)
            - tap di luar panel -> setShowTimePicker(false)
            - tombol Done juga menutup */}
            {showTimePicker && Platform.OS === "ios" && (
              <Modal
                transparent
                animationType="fade"
                visible
                onRequestClose={() => setShowTimePicker(false)}
              >
                <TouchableOpacity
                  activeOpacity={1}
                  onPress={() => setShowTimePicker(false)}           // tap backdrop tutup
                  style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" }}
                >
                  {/* stopPropagation: biar tap di panel gak nutup */}
                  <View
                    style={{ backgroundColor: "#1B1B1B", padding: 16, borderTopLeftRadius: 16, borderTopRightRadius: 16 }}
                    onStartShouldSetResponder={() => true}
                  >
                    <DateTimePicker
                      value={selectedTime}
                      mode="time"
                      display="spinner"
                      is24Hour={false}
                      onChange={(_, time) => {
                        if (time) setSelectedTime(time);
                      }}
                    />
                    <TouchableOpacity
                      onPress={() => setShowTimePicker(false)}
                      style={{
                        marginTop: 12, alignSelf: "center", paddingVertical: 10, paddingHorizontal: 18,
                        borderRadius: 999, backgroundColor: "#E7CA66"
                      }}
                    >
                      <Text style={{ color: "#000", fontWeight: "600" }}>Done</Text>
                    </TouchableOpacity>
                  </View>
                </TouchableOpacity>
              </Modal>
            )}
          </View>

          {/* Tambah / Edit */}
          {mode === "reschedule" && maxReschedSessions !== null && (
            <Text className="text-neutral-400 text-xs mb-2">
              Reschedule: {sessions.length}/{maxReschedSessions} sesi terpilih
            </Text>
          )}
          <TouchableOpacity
            onPress={addOrEditSession}
            disabled={reachedLimit}
            activeOpacity={0.85}
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: cw(2),
              borderWidth: 1,
              borderColor: C.primary,
              borderRadius: cw(3),
              paddingVertical: cw(3.6),
              marginTop: hp("2%"),
              opacity: reachedLimit ? 0.4 : 1,
            }}
          >
            <PlusCircleIcon color={C.primary} size={cw(4.6)} />
            <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.6), color: C.primary }}>
              {editingIndex !== null ? "Save Changes" : "Add Session"}
            </Text>
          </TouchableOpacity>

          {sessions.length > 0 && (
            <View style={{ marginTop: hp("3%") }}>
              {sessions.map((sItem, i) => (
                <View
                  key={`${sItem.date}-${sItem.time}-${i}`}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    backgroundColor: C.surface,
                    borderRadius: cw(2.6),
                    paddingHorizontal: cw(3.5),
                    paddingVertical: cw(3),
                    marginBottom: cw(2.5),
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: F.body, fontSize: cw(2.8), color: C.textSecondary }}>
                      Session {i + 1}
                    </Text>
                    <Text style={{ fontFamily: F.body, fontSize: cw(3.3), color: C.textPrimary, marginTop: cw(0.6) }}>
                      {formatSessionDate(toISODate(sItem.date), normalizeHM(sItem.time) ?? sItem.time)}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => editSession(i)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <PencilIcon color={C.primary} size={cw(4.2)} />
                  </TouchableOpacity>
                  <View style={{ width: cw(4) }} />
                  <TouchableOpacity onPress={() => deleteSession(i)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <TrashIcon color={C.error} size={cw(4.2)} />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}

          {sessions.length > 0 && (
            <TouchableOpacity
              onPress={saveSessions}
              activeOpacity={0.9}
              style={{
                backgroundColor: C.primary,
                borderRadius: cw(3),
                paddingVertical: cw(4),
                alignItems: "center",
                marginTop: hp("2%"),
                marginBottom: hp("5%"),
              }}
            >
              <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(4), color: C.bg }}>Save Session</Text>
            </TouchableOpacity>
          )}

        </Animated.View>
      </ScrollView>
    </LinearGradient>
  );
}
