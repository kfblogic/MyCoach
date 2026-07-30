import React, { useEffect, useMemo, useRef, useState } from "react";
import { View, Text, TouchableOpacity, Image, ScrollView, Modal } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChevronUpIcon, ChevronRightIcon, CreditCardIcon } from "react-native-heroicons/outline";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter, useFocusEffect } from "expo-router";
import HeaderActions from "@ui/BackChatHeader";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "@lib/supabase";
import { useWorkoutLocation } from "@hooks/customer/useWorkoutLocation";
import { PaymentWebviewModal } from "@components/modal/PaymentWebviewModal";
import BookingTncModal from "@components/modal/BookingTncModal";

import AddressCard from "@components/customer/booking/AddressCard";
import CoachCard from "@components/customer/booking/TrainerCard";
import PaymentMethodSelector, { type PayMode } from "@components/customer/booking/PaymentMethodSelector";
import PaymentSummaryCard from "@components/customer/booking/PaymentSummaryCard";
import TncAgreementCard from "@components/customer/booking/TncAgreementCard";
import RemoteLocationModal from "@components/customer/booking/RemoteLocationModal";
import { showAppAlert } from "@components/ui/AppAlert";

type BookingModeKey = "single" | "couple" | "group" | "corporate";

type Session = { date: string; time: string; status: string };

type CoachSummary = {
  id: string;
  name: string;
  avatar_url: string | null;
  category_label: string;
  rating: number;
  base_price: number | null;
};

type MemberPreview = { customerCode: string; name: string; avatar: string };

type PackageInfo = {
  id: string;
  session_count: number;
  service_category_id: string | null;
  booking_type: "single" | "couple";
};


function getInitials(name: string) {
  if (!name) return "User";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

const pricePerSessionFallback = 175000;
const DEFAULT_TAX_RATE = 3.7;
const DEFAULT_SERVICE_FEE = 22000;
const MIN_LEAD_HOURS = 1; // samakan dgn calendarsessions (1 jam, sesuai window notif konfirmasi trainer)

const pad2 = (n: number) => String(n).padStart(2, "0");

const normalizeHM = (s: string) => {
  const up = s.trim().toUpperCase();
  if (up.endsWith("AM") || up.endsWith("PM")) {
    const [hm, ap] = up.split(" ");
    let [h, m] = hm.split(":").map((n) => parseInt(n || "0", 10));
    if (ap === "PM" && h < 12) h += 12;
    if (ap === "AM" && h === 12) h = 0;
    return `${pad2(h)}:${pad2(m)}`;
  }
  const [h, m] = s.split(":");
  return `${pad2(parseInt(h || "0", 10))}:${pad2(parseInt((m || "0").slice(0, 2), 10))}`;
};

export function toDateTime(dateStr: string, timeStr: string): Date {
  const hm = timeStr.includes(":") ? timeStr : `${timeStr}:00`;
  const isoLike = `${dateStr}T${hm}`;
  const d = new Date(isoLike);
  if (isNaN(d.getTime())) throw new Error(`Failed to parse datetime: ${isoLike}`);
  return d;
}

const BookingTrainer: React.FC = () => {
  const router = useRouter();
  const params = useLocalSearchParams<{
    coachId?: string;
    packageId?: string;
    selectedName?: string;
    selectedPhone?: string;
    selectedAddress?: string;
    isFar?: string;
    serviceCategoryId?: string;
    serviceCategoryName?: string;
    serviceDuration?: string;
    mode?: BookingModeKey;
    skipTnc?: string;
  }>();

  const {
    coachId,
    packageId,
    selectedName,
    selectedPhone,
    selectedAddress,
    isFar,
    serviceCategoryId,
    serviceCategoryName,
    serviceDuration,
  } = params;

  const { location: workoutLoc } = useWorkoutLocation();
  

  const insets = useSafeAreaInsets();
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [payPickerOpen, setPayPickerOpen] = useState(false);
  const [showDistanceModal, setShowDistanceModal] = useState(false);

  const [sessions, setSessions] = useState<Session[]>([]);
  const [subtotal, setSubtotal] = useState(0);

  const [coach, setCoach] = useState<CoachSummary | null>(null);
  const [loading, setLoading] = useState(true);

  const [taxRate, setTaxRate] = useState<number>(DEFAULT_TAX_RATE);
  const [serviceFee, setServiceFee] = useState<number>(DEFAULT_SERVICE_FEE);

  const [processing, setProcessing] = useState(false);
  const [selectedServiceDuration, setSelectedServiceDuration] = useState<number | null>(null);

  const [bookingMode, setBookingMode] = useState<BookingModeKey>("single");
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [memberDetails, setMemberDetails] = useState<MemberPreview[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(false);

  const [ownerCustomerCode, setOwnerCustomerCode] = useState<string | null>(null);
  const [loadingOwnerCode, setLoadingOwnerCode] = useState(false);

  const [payMode, setPayMode] = useState<PayMode>("online");
  const [packageAvailable, setPackageAvailable] = useState<number | null>(null);
  const [loyaltyPoints, setLoyaltyPoints] = useState<number | null>(null);
  const [pointsNeeded, setPointsNeeded] = useState(0);

  const [pricePerSession, setPricePerSession] = useState<number>(pricePerSessionFallback);

  const [paymentUrl, setPaymentUrl] = useState<string | null>(null);
  const [paymentVisible, setPaymentVisible] = useState(false);
  const [currentBookingId, setCurrentBookingId] = useState<string | null>(null);
  const [selectedPackage, setSelectedPackage] = useState<PackageInfo | null>(null);

  const [tncAccepted, setTncAccepted] = useState(params.skipTnc === "true");
  const [tncVisible, setTncVisible] = useState(false);

  const openTnc = () => setTncVisible(true);
  const closeTnc = () => setTncVisible(false);
  const handleTncDecline = () => {
    setTncAccepted(false);
    setTncVisible(false);
  };
  const handleTncAccept = () => {
    setTncAccepted(true);
    setTncVisible(false);
  };

  const participantCount = bookingMode === "single" ? 1 : 1 + memberIds.length;

  useEffect(() => {
    const modeParam = params.mode as BookingModeKey | undefined;
    if (modeParam && ["single", "couple", "group", "corporate"].includes(modeParam)) {
      setBookingMode(modeParam);
    }
  }, [params.mode]);

  useEffect(() => {
    if (isFar === "true") setShowDistanceModal(true);
  }, [isFar]);

  useEffect(() => {
    const isAllowedForPackage = bookingMode === "single" || bookingMode === "couple";
    if (!isAllowedForPackage && payMode === "package") {
      setPayMode("online");
    }
  }, [bookingMode, payMode]);


  useEffect(() => {
    let channel: any;

    const run = async () => {
      if (!packageId) {
        setSelectedPackage(null);
        setPackageAvailable(null);
        return;
      }

      const { data: auth } = await supabase.auth.getUser();
      const user = auth?.user;
      if (!user) return;

      const { data, error } = await supabase
        .from("customer_package_session")
        .select("id, package_sessions, remaining_sessions, service_category_id, trainer_id, customer_id, is_active, payment_status, booking_type")
        .eq("id", String(packageId))
        .eq("customer_id", user.id)
        .maybeSingle();

      if (error || !data || !data.is_active || Number(data.remaining_sessions ?? 0) <= 0) {
        setSelectedPackage(null);
        setPackageAvailable(null);
        return;
      }

      // ✅ pastikan paket ini memang untuk coach yang sama
      if (coachId && String(data.trainer_id) !== String(coachId)) {
        setSelectedPackage(null);
        setPackageAvailable(null);
        return;
      }

      setSelectedPackage({
  id: String(data.id),
  session_count: Number(data.package_sessions ?? 0),
  service_category_id: data.service_category_id ? String(data.service_category_id) : null,
  booking_type: data.booking_type === "couple" ? "couple" : "single",
});

setPackageAvailable(Number(data.remaining_sessions ?? 0));
setPayMode("package");

// ✅ pastikan bookingMode mengikuti paket
setBookingMode((data.booking_type === "couple" ? "couple" : "single") as BookingModeKey);

    };

    run();

    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      const user = auth?.user;
      if (!user || !packageId) return;

      channel = supabase
        .channel(`rt_pkg_${packageId}-${Math.random()}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "customer_package_session", filter: `id=eq.${packageId}` },
          () => run()
        )
        .subscribe();
    })();

    return () => {
      if (channel) supabase.removeChannel(channel);
    };
  }, [packageId, coachId]);


  const loadMemberDetails = async (codes: string[]) => {
    if (!codes?.length) {
      setMemberDetails([]);
      return;
    }
    try {
      setLoadingMembers(true);
      const results: MemberPreview[] = [];

      for (const code of codes) {
        const { data: customer, error: cErr } = await supabase
          .from("customer")
          .select("id, customer_id")
          .eq("customer_id", code)
          .maybeSingle();

        if (cErr || !customer) continue;

        const { data: profile } = await supabase
          .from("profiles")
          .select("full_name, avatar_url")
          .eq("id", String(customer.id))
          .maybeSingle();

        const name = profile?.full_name || `Customer ${code}`;
        const initials = getInitials(name);
        const avatar =
          profile?.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(initials)}`;

        results.push({ customerCode: code, name, avatar });
      }

      setMemberDetails(results);
    } finally {
      setLoadingMembers(false);
    }
  };

  useEffect(() => {
    const initMembers = async () => {
      try {
        const raw = await AsyncStorage.getItem("booking_members");
        if (!raw) {
          setMemberDetails([]);
          return;
        }
        const parsed = JSON.parse(raw);
        if (parsed?.mode && ["single", "couple", "group", "corporate"].includes(parsed.mode)) {
          setBookingMode(parsed.mode);
        }
        if (Array.isArray(parsed?.memberIds)) {
          const codes = parsed.memberIds.map((x: any) => String(x));
          setMemberIds(codes);
          await loadMemberDetails(codes);
        } else {
          setMemberDetails([]);
        }
      } catch {
        setMemberDetails([]);
      }
    };
    initMembers();
  }, [params.mode]);

  useEffect(() => {
    const loadPaymentSettings = async () => {
      const { data, error } = await supabase
        .from("payment_settings")
        .select("tax, service_fee")
        .order("id", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!error && data) {
        if (typeof data.tax === "number") setTaxRate(Number(data.tax));
        if (typeof data.service_fee === "number") setServiceFee(Number(data.service_fee));
      }
    };
    loadPaymentSettings();
  }, []);

  useEffect(() => {
    const loadOwnerCustomerCode = async () => {
      try {
        setLoadingOwnerCode(true);
        const { data: auth } = await supabase.auth.getUser();
        const user = auth?.user;
        if (!user) return;

        const { data } = await supabase
          .from("customer")
          .select("customer_id")
          .eq("id", user.id)
          .maybeSingle();

        if (data?.customer_id) setOwnerCustomerCode(String(data.customer_id));
      } finally {
        setLoadingOwnerCode(false);
      }
    };
    loadOwnerCustomerCode();
  }, []);

  useEffect(() => {
    const initDuration = async () => {
      if (serviceDuration) {
        const m = parseInt(String(serviceDuration), 10);
        if (Number.isFinite(m) && m > 0) {
          setSelectedServiceDuration(m);
          return;
        }
      }
      if (serviceCategoryId) {
        const { data } = await supabase
          .from("service_categories")
          .select("id, name, session_minutes")
          .eq("id", serviceCategoryId)
          .maybeSingle();
        setSelectedServiceDuration(Number(data?.session_minutes ?? 60));
      } else {
        setSelectedServiceDuration(60);
      }
    };
    initDuration();
  }, [serviceCategoryId, serviceDuration]);

  const loadSessions = async () => {
    const data = await AsyncStorage.getItem("booking_sessions");
    setSessions(data ? JSON.parse(data) : []);
  };

  useFocusEffect(
    React.useCallback(() => {
      loadSessions();
    }, [coach?.base_price])
  );

  useEffect(() => {
    (async () => {
      try {
        if (!coachId) {
          setLoading(false);
          return;
        }

        setLoading(true);

        const { data: trainer } = await supabase
          .from("trainer")
          .select("id, rating")
          .eq("id", coachId)
          .maybeSingle();

        if (!trainer) {
          setCoach(null);
          return;
        }

        const { data: profile } = await supabase
          .from("profiles")
          .select("full_name, avatar_url")
          .eq("id", coachId)
          .maybeSingle();

        const { data: specs } = await supabase
          .from("trainer_specializations")
          .select(
            `
            id,
            status,
            price,
            service_categories ( id, name )
          `
          )
          .eq("trainer_id", coachId);

        const approved =
          (specs || []).filter((s: any) => s.status === "approved" && s.service_categories) ?? [];

        const prices = approved.map((s: any) => s.price).filter((p: any) => typeof p === "number");
        const base_price = prices.length ? Math.min(...prices) : pricePerSessionFallback;

        let activePrice = base_price;
        if (serviceCategoryId) {
          const match = approved.find((s: any) => s.service_categories?.id === serviceCategoryId);
          if (match?.price && typeof match.price === "number") activePrice = match.price;
        }
        setPricePerSession(activePrice);

        const categories = Array.from(
          new Set(approved.map((s: any) => s.service_categories.name as string))
        );

        setCoach({
          id: trainer.id,
          name: profile?.full_name || "Unknown Coach",
          avatar_url: profile?.avatar_url ?? null,
          rating: Number(trainer.rating ?? 0),
          category_label: categories.join(" • ") || "Personal Coach",
          base_price,
        });
      } finally {
        setLoading(false);
      }
    })();
  }, [coachId, serviceCategoryId]);

  useEffect(() => {
    if (!sessions.length) {
      setSubtotal(0);
      setPointsNeeded(0);
      return;
    }
    const perSession = pricePerSession || pricePerSessionFallback;
    const rawSubtotal = sessions.length * perSession * participantCount;
    setSubtotal(rawSubtotal);
    setPointsNeeded(Math.floor((sessions.length * perSession) / 100));
  }, [sessions, pricePerSession, participantCount]);

  const labelMode = (mode: BookingModeKey) => {
    if (mode === "single") return "Single";
    if (mode === "couple") return "Couple";
    if (mode === "group") return "Group";
    if (mode === "corporate") return "Corporate";
    return mode;
  };

  const isPackagePay = payMode === "package";
  const isLoyaltyPay = payMode === "loyalty";

  const tax = isPackagePay || isLoyaltyPay ? 0 : Math.round((subtotal * taxRate) / 100);
  const serviceFeeApplied = isPackagePay || isLoyaltyPay ? 0 : serviceFee;
  const total = isPackagePay ? 0 : subtotal + tax + serviceFeeApplied;

  const canUsePackage =
    (bookingMode === "single" || bookingMode === "couple") &&
    packageAvailable !== null &&
    packageAvailable > 0;
  const canUseLoyalty = false;

  const fromPackagePage = !!packageId;

  const handleAddressPress = () =>
    router.push({ pathname: "/customer/location-picker", params: { ...params, returnTo: "/customer/booking" } });

  const handleEditSessions = () => {
    if (!coachId) {
      showAppAlert({ type: "warning", title: "Coach belum dipilih" });
      return;
    }

    let maxForCalendar: number | undefined;

    if (payMode === "online") maxForCalendar = 3;
    else if (payMode === "package" && packageAvailable && packageAvailable > 0) maxForCalendar = packageAvailable;
    else maxForCalendar = undefined;

    const p: Record<string, string> = { trainerId: coachId };
    if (serviceCategoryId) p.serviceCategoryId = String(serviceCategoryId);
    if (selectedServiceDuration) p.serviceDuration = String(selectedServiceDuration);
    if (typeof maxForCalendar === "number") p.maxSessions = String(maxForCalendar);

    router.push({ pathname: "/customer/booking/calendarsessions", params: p });
  };

  const validateSessionsOrThrow = async (trainer_id: string, ss: { date: string; time: string }[]) => {
    const now = new Date();

    for (const s of ss) {
      const hm = normalizeHM(s.time);
      const [h, m] = hm.split(":").map((n) => parseInt(n, 10));
      const dt = new Date(`${s.date}T00:00:00`);
      dt.setHours(h, m, 0, 0);
      const diffH = (dt.getTime() - now.getTime()) / (1000 * 60 * 60);
      if (diffH < MIN_LEAD_HOURS) throw new Error(`Slot ${s.date} ${hm} kurang dari ${MIN_LEAD_HOURS} jam dari sekarang`);
    }

    const { data, error } = await supabase
      .from("bookings")
      .select("id, sessions")
      .eq("trainer_id", trainer_id);

    if (error) throw error;

    const existing: Session[] = data?.flatMap((b: any) => (Array.isArray(b.sessions) ? b.sessions : [])) ?? [];
    const busy = new Set<string>();

    existing.forEach((s: any) => {
      if (!s?.date || !s?.time) return;
      const st = (s as any).status ?? "upcoming";
      if (st === "cancelled" || st === "cancel_pending") return;
      busy.add(`${s.date}__${normalizeHM(s.time)}`);
    });

    for (const s of ss) {
      if (!s.date || !s.time) throw new Error("Tanggal & jam setiap sesi wajib diisi.");
      const slotKey = `${s.date}__${normalizeHM(s.time)}`;
      const dt = toDateTime(s.date, s.time);
      const diffHours = (dt.getTime() - now.getTime()) / (1000 * 60 * 60);
      if (diffHours < MIN_LEAD_HOURS) throw new Error(`Sesi ${s.date} ${s.time} terlalu dekat dengan waktu sekarang.`);
      if (busy.has(slotKey)) throw new Error(`Terdapat bentrok jadwal di ${s.date} ${normalizeHM(s.time)}.`);
    }
  };

  const handleClearSessions = async () => {
    await AsyncStorage.removeItem("booking_sessions");
    setSessions([]);
  };

  const handleConfirmPayment = async () => {
    if (!tncAccepted) {
      showAppAlert({ type: "warning", title: "Persetujuan diperlukan", message: "Silakan baca dan setujui Terms & Conditions sebelum konfirmasi pembayaran." });
      openTnc();
      return;
    }

    const resolvedServiceCategoryId =
  (serviceCategoryId ? String(serviceCategoryId) : null) ??
  (selectedPackage?.service_category_id ?? null);


    if (payMode === "package") {
      if (!packageId || !selectedPackage) {
        showAppAlert({ type: "warning", title: "Paket tidak valid", message: "Pilih paket sesi terlebih dahulu." });
        return;
      }
      if (!sessions.length) {
        showAppAlert({ type: "warning", title: "Jadwal kosong", message: "Tambahkan minimal 1 sesi terlebih dahulu." });
        return;
      }
      if (!packageAvailable || packageAvailable <= 0) {
        showAppAlert({ type: "warning", title: "Paket habis", message: "Sisa paket sesi kamu sudah habis." });
        return;
      }
      if (sessions.length > packageAvailable) {
        showAppAlert({ type: "warning", title: "Sesi melebihi sisa paket", message: `Sisa paket kamu ${packageAvailable} sesi. Kurangi jumlah sesi booking.` });
        return;
      }
    }


    if (payMode === "package") {
      try {
        if (!tncAccepted) {
          showAppAlert({ type: "warning", title: "Persetujuan diperlukan", message: "Silakan setujui Terms & Conditions." });
          openTnc();
          return;
        }

        if (!coach || !coachId) {
          showAppAlert({ type: "error", title: "Error", message: "Data coach tidak ditemukan." });
          return;
        }

        if (!packageId) {
          showAppAlert({ type: "warning", title: "Paket tidak dipilih", message: "Silakan pilih paket sesi dulu." });
          return;
        }

        if (!sessions.length) {
          showAppAlert({ type: "warning", title: "Jadwal kosong", message: "Tambahkan minimal 1 sesi terlebih dahulu." });
          return;
        }

        // ✅ validasi bentrok dll tetap jalan
        await validateSessionsOrThrow(coachId, sessions);

        // address payload
        const bookingAddress = workoutLoc
          ? {
              name: workoutLoc.placeName || "Lokasi Latihan",
              phone: "",
              address: workoutLoc.addressDetail || workoutLoc.fullAddress || `${workoutLoc.latitude}, ${workoutLoc.longitude}`,
              latitude: workoutLoc.latitude,
              longitude: workoutLoc.longitude,
            }
          : null;

        if (!bookingAddress) {
          showAppAlert({ type: "warning", title: "Lokasi Belum Diatur", message: "Atur lokasi gym dulu di Gym Hub sebelum booking." });
          return;
        }

        const { data: auth } = await supabase.auth.getUser();
        const user = auth?.user;
        if (!user) {
          showAppAlert({ type: "error", title: "Error", message: "Silakan login ulang." });
          return;
        }

        // ✅ extra guard
        if (!packageAvailable || sessions.length > packageAvailable) {
          showAppAlert({ type: "warning", title: "Sesi melebihi sisa paket", message: `Sisa paket kamu ${packageAvailable ?? 0} sesi.` });
          return;
        }

        setProcessing(true);

        const membersPayload =
          bookingMode === "single"
            ? null
            : {
              mode: bookingMode,
              owner_id: user.id,
              member_ids: memberIds,
              total_participants: participantCount,
            };

        // Sessions mulai dengan pending_confirmation, trainer harus konfirmasi dulu (sama seperti flow online)
        const sessionsWithStatus = (sessions as Session[]).map((s) => ({
          ...s,
          status: "pending_confirmation",
        }));

        // ✅ ATOMIC: create booking + minus remaining + insert usage
        const { data: bookingId, error } = await supabase.rpc(
          "consume_package_session_and_create_booking",
          {
            p_package_session_id: String(packageId),
            p_customer_id: user.id,
            p_trainer_id: coach.id,
            p_service_category_id: resolvedServiceCategoryId,
            p_sessions: sessionsWithStatus,
            p_address: bookingAddress,
            p_booking_type: bookingMode,
            p_members: membersPayload ?? null,
          }
        );

        if (error) {
          const msg = String(error.message || "");
          if (msg.includes("INSUFFICIENT_SESSIONS")) {
            showAppAlert({ type: "error", title: "Paket tidak cukup", message: "Sisa paket kamu tidak cukup untuk jumlah sesi yang dipilih." });
            return;
          }
          if (msg.includes("PACKAGE_NOT_FOUND_OR_INACTIVE")) {
            showAppAlert({ type: "error", title: "Paket tidak valid", message: "Paket tidak ditemukan / sudah tidak aktif." });
            return;
          }
          showAppAlert({ type: "error", title: "Error", message: "Gagal membuat booking dengan paket. Coba lagi." });
          return;
        }

        // success
        await AsyncStorage.removeItem("booking_sessions");
        await AsyncStorage.removeItem("booking_members");

        // ✅ Insert notification for trainer
        // try {
        //   await supabase.from("notifications").insert({
        //     user_id: coach.id,
        //     role: "trainer",
        //     type: "upcoming",
        //     title: "Booking Baru (Paket)",
        //     message: `${bookingAddress.name} membuat booking baru menggunakan paket sesi.`,
        //     booking_id: String(bookingId),
        //     data: {
        //       customer_name: bookingAddress.name,
        //       service_category_name: serviceCategoryName || "Personal Coaching",
        //       sessions: sessions
        //     }
        //   });
        // } catch (e) {
        //   console.log("Failed to insert notification", e);
        // }

        showAppAlert({ type: "success", title: "Berhasil", message: "Booking berhasil dibuat menggunakan paket sesi." });
        router.replace({ pathname: "/customer/booking/result", params: { bookingId: String(bookingId) } });
        return;
      } catch (e: any) {
        showAppAlert({ type: "error", title: "Error", message: e?.message || "Terjadi kesalahan." });
        return;
      } finally {
        setProcessing(false);
      }
    }


    try {
      if (!coach || !coachId) {
        showAppAlert({ type: "error", title: "Error", message: "Data coach tidak ditemukan." });
        return;
      }

      if (!sessions.length) {
        showAppAlert({ type: "warning", title: "Jadwal kosong", message: "Tambahkan minimal 1 sesi terlebih dahulu." });
        return;
      }

      await validateSessionsOrThrow(coachId, sessions);

      const bookingAddress = workoutLoc
        ? {
            name: workoutLoc.placeName || "Lokasi Latihan",
            phone: "",
            address: workoutLoc.addressDetail || workoutLoc.fullAddress || `${workoutLoc.latitude}, ${workoutLoc.longitude}`,
            latitude: workoutLoc.latitude,
            longitude: workoutLoc.longitude,
          }
        : null;

      if (!bookingAddress) {
        showAppAlert({ type: "warning", title: "Lokasi Belum Diatur", message: "Atur lokasi gym dulu di Gym Hub sebelum booking." });
        return;
      }

      setProcessing(true);

      const { data: auth } = await supabase.auth.getUser();
      const user = auth?.user;
      if (!user) {
        showAppAlert({ type: "error", title: "Error", message: "Gagal memuat akun, silakan login ulang." });
        return;
      }

      const membersPayload =
        bookingMode === "single"
          ? null
          : {
            mode: bookingMode,
            owner_id: user.id,
            member_ids: memberIds,
            total_participants: participantCount,
          };


      // Sessions mulai dengan pending_confirmation, trainer harus konfirmasi dulu
      const sessionsWithStatus = (sessions as Session[]).map((s) => ({
        ...s,
        status: "pending_confirmation",
      }));

      const { data: booking, error: bErr } = await supabase
        .from("bookings")
        .insert({
          customer_id: user.id,
          trainer_id: coach.id,
          service_category_id: resolvedServiceCategoryId,
          sessions: sessionsWithStatus,
          address: bookingAddress,
          booking_type: bookingMode,
          members: membersPayload,
        })
        .select()
        .single();

      if (bErr || !booking) {
        showAppAlert({ type: "error", title: "Error", message: "Gagal membuat booking." });
        return;
      }

      const { data: fnRes, error: fnErr } = await supabase.functions.invoke("create-pakasir-payment", {
        body: {
          booking_id: booking.id,
          amount: total,
          subtotal,
          tax,
          service_fee: serviceFeeApplied,
          total,
          customer: {
            id: user.id,
            name: bookingAddress.name,
            phone: bookingAddress.phone,
            email: user.email ?? undefined,
          },
        },
      });

      if (fnErr || !fnRes?.redirect_url) {
        showAppAlert({ type: "error", title: "Error", message: "Gagal memulai pembayaran. Silakan coba lagi." });
        return;
      }

      // Notifikasi ke trainer untuk konfirmasi booking baru
      supabase.from("notifications").insert({
        user_id: coach.id,
        role: "trainer",
        type: "upcoming",
        title: "Booking Baru — Konfirmasi Diperlukan",
        message: `${bookingAddress?.name || "Customer"} membuat booking baru. Silakan konfirmasi.`,
        data: {
          booking_id: booking.id,
          customer_id: user.id,
          service_category_name: serviceCategoryName || "Personal Coaching",
        },
        is_read: false,
      }).then(undefined, () => {});

      setCurrentBookingId(booking.id);
      setPaymentUrl(String(fnRes.redirect_url));
      setPaymentVisible(true);
    } catch (e: any) {
      showAppAlert({ type: "error", title: "Error", message: e?.message || "Terjadi kesalahan saat memulai pembayaran." });
    } finally {
      setProcessing(false);
    }
  };

  const addressName = workoutLoc?.placeName || "Lokasi gym belum diatur";
  const addressPhone = "";
  const addressText = workoutLoc
    ? (workoutLoc.addressDetail || workoutLoc.fullAddress || `${workoutLoc.latitude?.toFixed(5)}, ${workoutLoc.longitude?.toFixed(5)}`)
    : "Atur lokasi gym di Gym Hub terlebih dahulu";

  return (
    <LinearGradient colors={["#000000", "#1C1B1B", "#0D0D0D"]} style={{ flex: 1 }}>
      <HeaderActions
        backTo={"back"}
        title="Checkout"
        showChatDot={true}
        onPressChat={() => router.push("/customer/message/CustomerChatList")}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        className="px-6"
        contentContainerStyle={{ paddingTop: hp("13%"), paddingBottom: hp("26%") }}
      >
        <AddressCard
          name={addressName}
          phone={addressPhone}
          address={addressText}
          isFar={isFar === "true"}
          onPress={handleAddressPress}
        />

        <CoachCard
          coach={coach}
          serviceCategoryName={serviceCategoryName}
          durationMinutes={selectedServiceDuration}
          priceFallback={pricePerSessionFallback}
        />

        <View className="bg-[#1B1B1B] rounded-2xl p-4 mb-4 border border-[#2C2C2C]">
          <View className="flex-row justify-between items-center mb-2">
            <Text className="text-[#E7CA66] font-semibold">Informasi Detail</Text>
            {sessions.length > 0 && (
              <TouchableOpacity onPress={handleClearSessions}>
                <Text className="text-red-400 text-xs">Hapus Semua</Text>
              </TouchableOpacity>
            )}
          </View>

          <Text className="text-gray-300 text-sm mb-1">Pesanan: Jasa Coach</Text>
          <Text className="text-gray-300 text-sm mb-2">
            Tipe Booking: {labelMode(bookingMode)} ({participantCount} orang)
          </Text>

          {bookingMode !== "single" && (
            <View className="bg-[#151515] rounded-xl p-3 mb-3 border border-[#E7CA66]/20">
              <View className="flex-row justify-between items-center mb-2">
                <View>
                  <Text className="text-gray-200 text-xs font-semibold">Peserta Booking</Text>
                  <Text className="text-gray-400 text-[11px]">Termasuk kamu sebagai owner</Text>
                </View>
                <View className="px-2 py-1 rounded-full bg-[#2A2A2A] border border-[#444]">
                  <Text className="text-gray-200 text-[10px]">{participantCount} orang</Text>
                </View>
              </View>

              <View className="flex-row items-center py-2 px-2 rounded-lg bg-[#1F1F1F] mb-2 border border-[#2A2A2A]">
                <View className="w-8 h-8 rounded-full bg-[#E7CA66]/20 items-center justify-center mr-3">
                  <Ionicons name="person" size={16} color="#E7CA66" />
                </View>
                <View className="flex-1">
                  <Text className="text-white text-xs font-semibold">Kamu (Owner)</Text>
                  <Text className="text-gray-400 text-[11px]">
                    {loadingOwnerCode ? "ID Customer: ..." : `ID Customer: ${ownerCustomerCode ?? "-"}`}
                  </Text>
                </View>
              </View>

              {loadingMembers ? (
                <Text className="text-gray-400 text-[11px] mt-1">Memuat data peserta...</Text>
              ) : memberDetails.length > 0 ? (
                memberDetails.map((m) => (
                  <View
                    key={m.customerCode}
                    className="flex-row items-center py-2 px-2 rounded-lg bg-[#1F1F1F] mb-2 border border-[#2A2A2A]"
                  >
                    <Image source={{ uri: m.avatar }} className="w-8 h-8 rounded-full mr-3 bg-[#333]" />
                    <View className="flex-1">
                      <Text className="text-white text-xs font-semibold">{m.name}</Text>
                      <Text className="text-[#E7CA66] text-[11px]">ID Customer: {m.customerCode}</Text>
                    </View>
                  </View>
                ))
              ) : (
                <Text className="text-gray-400 text-[11px] mt-1">Belum ada anggota tambahan.</Text>
              )}
            </View>
          )}

          {sessions.length > 0 ? (
            <>
              <Text className="text-gray-300 text-sm mb-2">Sesi: {sessions.length} kali</Text>
              {sessions.map((s, i) => (
                <TouchableOpacity
                  key={i}
                  onPress={handleEditSessions}
                  className="flex-row justify-between items-center bg-[#1B1B1B]/60 p-2 rounded-lg mb-1 border border-[#E7CA66]/20"
                >
                  <Text className="text-gray-400 text-xs">
                    {s.date} — {s.time}
                  </Text>
                  <Ionicons name="create-outline" size={14} color="#E7CA66" />
                </TouchableOpacity>
              ))}
              <TouchableOpacity onPress={handleEditSessions} className="mt-2">
                <Text className="text-[#E7CA66] text-sm">✚ Tambah atau Edit Sesi</Text>
              </TouchableOpacity>
            </>
          ) : (
            <TouchableOpacity onPress={handleEditSessions}>
              <Text className="text-[#E7CA66] text-sm mt-1">Tambahkan sesi & jadwal →</Text>
            </TouchableOpacity>
          )}
        </View>

        {params.skipTnc !== "true" && <TncAgreementCard accepted={tncAccepted} onPress={openTnc} />}

        <BookingTncModal visible={tncVisible} onClose={closeTnc} onAccept={handleTncAccept} onDecline={handleTncDecline} />
      </ScrollView>

      {/* Bar sticky (Figma Checkout.png): Total -> Payment Details, metode bayar, Book Now */}
      <View
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: C.bg,
          borderTopWidth: 1,
          borderTopColor: C.divider,
          paddingHorizontal: wp("5%"),
          paddingTop: hp("1.4%"),
          paddingBottom: hp("1.4%") + insets.bottom,
        }}
      >
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => setSummaryOpen(true)}
          style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}
        >
          <Text style={{ fontFamily: F.body, fontSize: cw(3.4), color: C.textSecondary }}>Total</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: cw(1.5) }}>
            <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(4.4), color: C.textPrimary }}>
              Rp {total.toLocaleString("id-ID")}
            </Text>
            <ChevronUpIcon size={cw(4)} color={C.textSecondary} />
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => setPayPickerOpen(true)}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: cw(3),
            marginTop: hp("1.2%"),
            marginBottom: hp("1.2%"),
          }}
        >
          <CreditCardIcon size={cw(6)} color={C.primary} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.4), color: C.textPrimary }}>
              {payMode === "package" ? "Package Sessions" : payMode === "loyalty" ? "Points" : "Online Payment"}
            </Text>
            <Text style={{ fontFamily: F.body, fontSize: cw(2.8), color: C.textSecondary }}>
              QRIS / others payment method. Tax & Service Fee Included
            </Text>
          </View>
          <ChevronRightIcon size={cw(4)} color={C.textSecondary} />
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.9}
          disabled={processing || !tncAccepted}
          onPress={handleConfirmPayment}
          style={{
            backgroundColor: C.primary,
            borderRadius: cw(3),
            paddingVertical: cw(4),
            alignItems: "center",
            opacity: processing || !tncAccepted ? 0.5 : 1,
          }}
        >
          <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(4), color: C.bg }}>
            {processing ? "Processing..." : "Book Now"}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Payment Details (Figma Payment Details.png) */}
      <Modal visible={summaryOpen} transparent animationType="slide" onRequestClose={() => setSummaryOpen(false)}>
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => setSummaryOpen(false)}
          style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" }}
        >
          <View style={{ backgroundColor: C.bg, borderTopLeftRadius: cw(6), borderTopRightRadius: cw(6), padding: wp("5%") }}>
            <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(4.4), color: C.textPrimary, marginBottom: hp("2%") }}>
              Payment Details
            </Text>
            <PaymentSummaryCard
              sessionsCount={sessions.length}
              isPackagePay={isPackagePay}
              isLoyaltyPay={isLoyaltyPay}
              serviceCategoryName={serviceCategoryName}
              packageAvailable={packageAvailable}
              subtotal={subtotal}
              taxRate={taxRate}
              tax={tax}
              serviceFeeApplied={serviceFeeApplied}
              total={total}
              pointsNeeded={pointsNeeded}
            />
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Choose Payment Method (Figma Choose Payment Method.png) */}
      <Modal visible={payPickerOpen} transparent animationType="slide" onRequestClose={() => setPayPickerOpen(false)}>
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => setPayPickerOpen(false)}
          style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" }}
        >
          <View style={{ backgroundColor: C.bg, borderTopLeftRadius: cw(6), borderTopRightRadius: cw(6), padding: wp("5%") }}>
            <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(4.4), color: C.textPrimary, marginBottom: hp("2%") }}>
              Choose Payment Method
            </Text>
            <PaymentMethodSelector
              payMode={payMode}
              onChange={(m) => {
                setPayMode(m);
                setPayPickerOpen(false);
              }}
              canUsePackage={canUsePackage}
              canUseLoyalty={canUseLoyalty}
              packageAvailable={packageAvailable}
              sessionsCount={sessions.length}
              loyaltyPoints={loyaltyPoints}
              pointsNeeded={pointsNeeded}
              forcePackage={fromPackagePage}
              disableOnline={fromPackagePage}
            />
          </View>
        </TouchableOpacity>
      </Modal>

      <RemoteLocationModal visible={showDistanceModal} onClose={() => setShowDistanceModal(false)} />

      {currentBookingId && (
        <PaymentWebviewModal
          visible={paymentVisible}
          redirectUrl={paymentUrl}
          bookingId={currentBookingId}
          onFinish={async (bookingId) => {
            setPaymentVisible(false);
            setPaymentUrl(null);
            await AsyncStorage.removeItem("booking_sessions");
            await AsyncStorage.removeItem("booking_members");
            router.replace({ pathname: "/customer/booking/result", params: { bookingId } });
          }}
          onClose={() => {
            setPaymentVisible(false);
            setPaymentUrl(null);
          }}
        />
      )}
    </LinearGradient>
  );
};

export default BookingTrainer;
