import React, { useEffect, useMemo, useState } from "react";
import { View, Text, TouchableOpacity, Image, ScrollView, Alert } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter, useFocusEffect } from "expo-router";
import HeaderActions from "@ui/BackChatHeader";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "@lib/supabase";
import { useCustomerLocations } from "@hooks/customer/useCustomerLocations";
import { PaymentWebviewModal } from "@components/modal/PaymentWebviewModal";
import BookingTncModal from "@components/modal/BookingTncModal";

import AddressCard from "@components/customer/booking/AddressCard";
import CoachCard from "@components/customer/booking/TrainerCard";
import PaymentMethodSelector, { type PayMode } from "@components/customer/booking/PaymentMethodSelector";
import PaymentSummaryCard from "@components/customer/booking/PaymentSummaryCard";
import TncAgreementCard from "@components/customer/booking/TncAgreementCard";
import RemoteLocationModal from "@components/customer/booking/RemoteLocationModal";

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
type PackageInfo = { id: string; session_count: number; service_category_id: string | null };

function getInitials(name: string) {
  if (!name) return "User";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

const pricePerSessionFallback = 175000;
const DEFAULT_TAX_RATE = 3.7;
const DEFAULT_SERVICE_FEE = 22000;
const MIN_LEAD_HOURS = 2;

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

const formatIDR = (n: number) => {
  const safe = Number.isFinite(n) ? n : 0;
  return `Rp ${safe.toLocaleString("id-ID")}`;
};

const BookingTrainer: React.FC = () => {
  const router = useRouter();
  const params = useLocalSearchParams<{
    coachId?: string;
    selectedName?: string;
    selectedPhone?: string;
    selectedAddress?: string;
    isFar?: string;
    serviceCategoryId?: string;
    serviceCategoryName?: string;
    serviceDuration?: string;
    mode?: BookingModeKey;

    // ✅ tambahan implementasi (tanpa ubah backend):
    presetPayMode?: PayMode | string;          // "package"
    lockPackageSessions?: string;              // "true"
    demoCoach?: string;                        // JSON string coach demo
    forcePackageAvailable?: string;            // untuk demo
    forcePackageTotal?: string;                // untuk demo
  }>();

  const {
    coachId,
    selectedName,
    selectedPhone,
    selectedAddress,
    isFar,
    serviceCategoryId,
    serviceCategoryName,
    serviceDuration,
  } = params;

  const { defaultAddress } = useCustomerLocations();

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

  const [maxSessionsAllowed, setMaxSessionsAllowed] = useState<number>(3);
  const [packageInfo, setPackageInfo] = useState<PackageInfo | null>(null);

  const [payMode, setPayMode] = useState<PayMode>("online");
  const [packageAvailable, setPackageAvailable] = useState<number | null>(null);
  const [loyaltyPoints, setLoyaltyPoints] = useState<number | null>(null);
  const [pointsNeeded, setPointsNeeded] = useState(0);

  const [pricePerSession, setPricePerSession] = useState<number>(pricePerSessionFallback);

  const [paymentUrl, setPaymentUrl] = useState<string | null>(null);
  const [paymentVisible, setPaymentVisible] = useState(false);
  const [currentBookingId, setCurrentBookingId] = useState<string | null>(null);

  const [tncAccepted, setTncAccepted] = useState(false);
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

  // ✅ parse demo coach sekali (kalau ada)
  const demoCoachParsed = useMemo(() => {
    if (!params.demoCoach) return null;
    try {
      return JSON.parse(String(params.demoCoach));
    } catch {
      return null;
    }
  }, [params.demoCoach]);

  // ✅ preset paymode dari list coach paket
  useEffect(() => {
    const p = String(params.presetPayMode || "").toLowerCase();
    if (p === "package") setPayMode("package");
    if (p === "online") setPayMode("online");
    if (p === "loyalty") setPayMode("loyalty");
  }, [params.presetPayMode]);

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
    if (participantCount > 1 && (payMode === "package" || payMode === "loyalty")) {
      setPayMode("online");
    }
  }, [participantCount, payMode]);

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

  // ✅ package loader (real) + demo override
  useEffect(() => {
    const loadPackageAndPoints = async () => {
      // DEMO MODE: mock package supaya UI kelihatan walau coach tidak ada di DB
      if (demoCoachParsed && String(coachId || "").startsWith("demo_pkg_")) {
        const total = parseInt(String(params.forcePackageTotal || "10"), 10) || 10;
        const avail = parseInt(String(params.forcePackageAvailable || "3"), 10) || 3;

        setPackageInfo({
          id: "demo_package_session_id",
          session_count: total,
          service_category_id: serviceCategoryId || null,
        });
        setPackageAvailable(avail);
        setMaxSessionsAllowed(avail);
        setLoyaltyPoints(0);
        return;
      }

      const { data: auth } = await supabase.auth.getUser();
      const userId = auth?.user?.id;
      if (!userId) return;

      const { data: customerRow } = await supabase
        .from("customer")
        .select("points")
        .eq("id", userId)
        .maybeSingle();

      setLoyaltyPoints(Number(customerRow?.points ?? 0));

      if (!serviceCategoryId) {
        setPackageInfo(null);
        setPackageAvailable(null);
        setMaxSessionsAllowed(3);
        return;
      }

      const { data: pkg } = await supabase
        .from("v_customer_package_sessions")
        .select(
          "package_session_id, service_category_id, total_sessions, remaining_sessions, package_status, purchased_at"
        )
        .eq("customer_id", userId)
        .eq("service_category_id", serviceCategoryId)
        .gt("remaining_sessions", 0)
        .in("package_status", ["paid", "active"])
        .order("purchased_at", { ascending: true })
        .limit(1)
        .maybeSingle();

      if (!pkg) {
        setPackageInfo(null);
        setPackageAvailable(null);
        setMaxSessionsAllowed(3);
        return;
      }

      setPackageInfo({
        id: pkg.package_session_id,
        session_count: pkg.total_sessions,
        service_category_id: pkg.service_category_id,
      });

      setPackageAvailable(pkg.remaining_sessions);
      setMaxSessionsAllowed(pkg.remaining_sessions);
    };

    loadPackageAndPoints();
  }, [serviceCategoryId, coachId, demoCoachParsed, params.forcePackageAvailable, params.forcePackageTotal]);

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

      // DEMO: kalau tidak ada serviceCategoryId, tetap aman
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

  // ✅ load coach: real fetch + demo fallback
  useEffect(() => {
    (async () => {
      try {
        if (!coachId) {
          setLoading(false);
          return;
        }

        // DEMO COACH: skip DB fetch
        if (demoCoachParsed && String(coachId).startsWith("demo_pkg_")) {
          setLoading(true);

          const demo = demoCoachParsed;
          const pps = Number(demo?.price_per_session ?? demo?.base_price ?? pricePerSessionFallback);

          setPricePerSession(pps);
          setCoach({
            id: String(demo?.id ?? coachId),
            name: String(demo?.name ?? "Demo Coach"),
            avatar_url: demo?.avatar_url ?? null,
            rating: Number(demo?.rating ?? 4.8),
            category_label: String(demo?.category_label ?? "Personal Coach"),
            base_price: Number(demo?.base_price ?? pps),
          });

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

        const categories = Array.from(new Set(approved.map((s: any) => s.service_categories.name as string)));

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
  }, [coachId, serviceCategoryId, demoCoachParsed]);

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
    bookingMode === "single" &&
    participantCount === 1 &&
    packageAvailable !== null &&
    packageAvailable > 0;

  const canUseLoyalty = false;

  const handleAddressPress = () => router.push("/customer/address");

  const handleEditSessions = () => {
    if (!coachId) {
      Alert.alert("Coach belum dipilih");
      return;
    }

    let maxForCalendar: number | undefined;

    if (payMode === "online") {
      maxForCalendar = 3;
    } else if (payMode === "package") {
      // ✅ implementasi: jika datang dari “coach paket” dan lockSessions=true, kunci 1 sesi
      const lock = String(params.lockPackageSessions || "").toLowerCase() === "true";
      if (lock) {
        maxForCalendar = 1;
      } else if (packageAvailable && packageAvailable > 0) {
        maxForCalendar = packageAvailable;
      } else {
        maxForCalendar = 1;
      }
    } else {
      maxForCalendar = undefined;
    }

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

    // DEMO: skip bentrok DB
    if (demoCoachParsed && String(trainer_id).startsWith("demo_pkg_")) {
      for (const s of ss) {
        if (!s.date || !s.time) throw new Error("Tanggal & jam setiap sesi wajib diisi.");
        const dt = toDateTime(s.date, s.time);
        const diffHours = (dt.getTime() - now.getTime()) / (1000 * 60 * 60);
        if (diffHours < MIN_LEAD_HOURS) throw new Error(`Sesi ${s.date} ${s.time} terlalu dekat dengan waktu sekarang.`);
      }
      return;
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
      Alert.alert("Persetujuan diperlukan", "Silakan baca dan setujui Terms & Conditions sebelum konfirmasi pembayaran.");
      openTnc();
      return;
    }

    if (payMode === "package" || payMode === "loyalty") {
      Alert.alert("Info", "Mode ini belum diaktifkan untuk flow ini.");
      return;
    }

    try {
      if (!coach || !coachId) {
        Alert.alert("Error", "Data coach tidak ditemukan.");
        return;
      }

      if (!sessions.length) {
        Alert.alert("Jadwal kosong", "Tambahkan minimal 1 sesi terlebih dahulu.");
        return;
      }

      await validateSessionsOrThrow(coachId, sessions);

      const bookingAddress = selectedAddress
        ? { name: selectedName, phone: selectedPhone, address: selectedAddress }
        : defaultAddress
        ? { name: defaultAddress.raw.label, phone: defaultAddress.raw.phone, address: defaultAddress.raw.address }
        : null;

      if (!bookingAddress) {
        Alert.alert("Alamat belum dipilih", "Silakan pilih atau isi alamat terlebih dahulu.");
        return;
      }

      setProcessing(true);

      const { data: auth } = await supabase.auth.getUser();
      const user = auth?.user;
      if (!user) {
        Alert.alert("Error", "Gagal memuat akun, silakan login ulang.");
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

      const { data: booking, error: bErr } = await supabase
        .from("bookings")
        .insert({
          customer_id: user.id,
          trainer_id: coach.id,
          service_category_id: serviceCategoryId || null,
          sessions,
          address: bookingAddress,
          booking_type: bookingMode,
          members: membersPayload,
        })
        .select()
        .single();

      if (bErr || !booking) {
        Alert.alert("Error", "Gagal membuat booking.");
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
        Alert.alert("Error", "Gagal memulai pembayaran. Silakan coba lagi.");
        return;
      }

      setCurrentBookingId(booking.id);
      setPaymentUrl(String(fnRes.redirect_url));
      setPaymentVisible(true);
    } catch (e: any) {
      Alert.alert("Error", e?.message || "Terjadi kesalahan saat memulai pembayaran.");
    } finally {
      setProcessing(false);
    }
  };

  const addressName = selectedName || defaultAddress?.raw.label || "Pilih alamat";
  const addressPhone = selectedPhone || defaultAddress?.raw.phone || "+62";
  const addressText = selectedAddress || defaultAddress?.raw.address || "Belum ada alamat, tap untuk pilih.";

  const hasAnyPackage = packageAvailable !== null && packageAvailable > 0;
  const estimatedPackageValue =
    packageInfo?.session_count && pricePerSession ? packageInfo.session_count * pricePerSession : 0;

  const sessionsUsedThisCheckout = sessions.length;
  const remainingAfterCheckout =
    packageAvailable !== null ? Math.max(0, packageAvailable - sessionsUsedThisCheckout) : null;

  const packageInfoSubtitle = useMemo(() => {
    if (!hasAnyPackage) return null;
    if (isPackagePay) return "Checkout ini dipotong dari paket (tanpa biaya).";
    return "Kamu punya paket sesi aktif. Pilih metode Paket Sesi untuk menggunakannya.";
  }, [hasAnyPackage, isPackagePay]);

  return (
    <LinearGradient colors={["#000000", "#1C1B1B", "#0D0D0D"]} style={{ flex: 1 }}>
      <HeaderActions
        backTo={"back"}
        showChatDot={true}
        onPressChat={() => router.push("/customer/message/TrainerChatList")}
      />

      <Text className="text-[#E7CA66] text-2xl font-semibold text-center pt-20 mb-4">Checkout</Text>

      <ScrollView showsVerticalScrollIndicator={false} className="px-6 mb-10 pt-3">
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

        {/* INFORMASI DETAIL */}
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

          {bookingMode === "single" && participantCount === 1 && hasAnyPackage && (
            <View className="bg-[#151515] rounded-xl p-3 mb-3 border border-[#E7CA66]/20">
              <View className="flex-row items-center justify-between">
                <View className="flex-row items-center">
                  <View className="w-8 h-8 rounded-full bg-[#E7CA66]/15 items-center justify-center mr-2 border border-[#E7CA66]/20">
                    <Ionicons name="ticket" size={16} color="#E7CA66" />
                  </View>
                  <View>
                    <Text className="text-gray-200 text-xs font-semibold">Paket Sesi Kamu</Text>
                    {!!packageInfoSubtitle && (
                      <Text className="text-gray-400 text-[11px] mt-0.5">{packageInfoSubtitle}</Text>
                    )}
                  </View>
                </View>

                <View className="px-2 py-1 rounded-full bg-[#2A2A2A] border border-[#444]">
                  <Text className="text-gray-200 text-[10px]">Sisa: {packageAvailable ?? 0} sesi</Text>
                </View>
              </View>

              <View className="flex-row mt-3">
                <View className="flex-1 mr-2 rounded-xl bg-[#1F1F1F] border border-[#2A2A2A] p-3">
                  <Text className="text-gray-400 text-[10px]">Total paket</Text>
                  <Text className="text-white text-sm font-semibold mt-1">
                    {packageInfo?.session_count ?? "-"} sesi
                  </Text>
                </View>

                <View className="flex-1 ml-2 rounded-xl bg-[#1F1F1F] border border-[#2A2A2A] p-3">
                  <Text className="text-gray-400 text-[10px]">Estimasi nilai paket</Text>
                  <Text className="text-[#E7CA66] text-sm font-semibold mt-1">
                    {formatIDR(estimatedPackageValue)}
                  </Text>
                </View>
              </View>

              <View className="flex-row mt-3">
                <View className="flex-1 mr-2 rounded-xl bg-[#1F1F1F] border border-[#2A2A2A] p-3">
                  <Text className="text-gray-400 text-[10px]">Harga per sesi</Text>
                  <Text className="text-white text-sm font-semibold mt-1">
                    {formatIDR(pricePerSession || pricePerSessionFallback)}
                  </Text>
                </View>

                <View className="flex-1 ml-2 rounded-xl bg-[#1F1F1F] border border-[#2A2A2A] p-3">
                  <Text className="text-gray-400 text-[10px]">Sisa setelah checkout</Text>
                  <Text className="text-white text-sm font-semibold mt-1">
                    {remainingAfterCheckout === null ? "-" : `${remainingAfterCheckout} sesi`}
                  </Text>
                </View>
              </View>

              {isPackagePay && (
                <View className="mt-3 p-3 rounded-xl border border-[#E7CA66]/15 bg-[#E7CA66]/10">
                  <View className="flex-row items-start">
                    <View className="w-7 h-7 rounded-xl bg-[#E7CA66]/15 border border-[#E7CA66]/20 items-center justify-center mr-3 mt-0.5">
                      <Ionicons name="shield-checkmark" size={16} color="#E7CA66" />
                    </View>
                    <Text className="text-white/80 text-[11px] leading-4" style={{ flex: 1 }}>
                      Pembayaran checkout ini <Text className="text-[#E7CA66] font-bold">Rp 0</Text> karena otomatis
                      dipotong dari paket sesi kamu.
                    </Text>
                  </View>
                </View>
              )}
            </View>
          )}

          {/* SESSIONS LIST */}
          {sessions.length > 0 ? (
            <>
              <View className="flex-row items-center justify-between mb-2">
                <Text className="text-gray-300 text-sm">Sesi: {sessions.length} kali</Text>

                {isPackagePay && String(params.lockPackageSessions || "").toLowerCase() === "true" && (
                  <View className="flex-row items-center px-2 py-1 rounded-full bg-[#E7CA66]/10 border border-[#E7CA66]/20">
                    <Ionicons name="lock-closed" size={12} color="#E7CA66" />
                    <Text className="text-[#E7CA66] text-[10px] font-semibold ml-1">Jumlah terkunci</Text>
                  </View>
                )}
              </View>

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
                <Text className="text-[#E7CA66] text-sm">
                  {isPackagePay && String(params.lockPackageSessions || "").toLowerCase() === "true"
                    ? "✎ Edit Jadwal"
                    : "✚ Tambah atau Edit Sesi"}
                </Text>
              </TouchableOpacity>

              {isPackagePay && String(params.lockPackageSessions || "").toLowerCase() === "true" && (
                <View className="mt-2 p-3 rounded-xl border border-[#E7CA66]/15 bg-[#151515]">
                  <Text className="text-gray-300 text-[11px] leading-4">
                    Karena kamu menggunakan <Text className="text-[#E7CA66] font-bold">Paket Sesi</Text>, jumlah sesi
                    di checkout ini <Text className="text-[#E7CA66] font-bold">tidak bisa ditambah</Text>. Kamu masih
                    bisa mengubah jadwalnya.
                  </Text>
                </View>
              )}
            </>
          ) : (
            <TouchableOpacity onPress={handleEditSessions}>
              <Text className="text-[#E7CA66] text-sm mt-1">
                {isPackagePay && String(params.lockPackageSessions || "").toLowerCase() === "true"
                  ? "Pilih jadwal sesi (1x) →"
                  : "Tambahkan sesi & jadwal →"}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        <PaymentSummaryCard
          sessionsCount={sessions.length}
          isPackagePay={isPackagePay}
          isLoyaltyPay={false}
          serviceCategoryName={serviceCategoryName}
          packageAvailable={packageAvailable}
          subtotal={subtotal}
          taxRate={taxRate}
          tax={tax}
          serviceFeeApplied={serviceFeeApplied}
          total={total}
          pointsNeeded={pointsNeeded}
        />

        <PaymentMethodSelector
          payMode={payMode}
          onChange={setPayMode}
          canUsePackage={canUsePackage}
          canUseLoyalty={false}
          packageAvailable={packageAvailable}
          sessionsCount={sessions.length}
          loyaltyPoints={loyaltyPoints}
          pointsNeeded={pointsNeeded}
        />

        <TncAgreementCard accepted={tncAccepted} onPress={openTnc} />

        <BookingTncModal visible={tncVisible} onClose={closeTnc} onAccept={handleTncAccept} onDecline={handleTncDecline} />

        <TouchableOpacity
          activeOpacity={0.9}
          disabled={processing || !tncAccepted}
          onPress={handleConfirmPayment}
          className={`flex-1 rounded-full overflow-hidden mb-8 ${processing || !tncAccepted ? "opacity-60" : ""}`}
        >
          <LinearGradient colors={["#E7CA66", "#C79B44", "#B8860B"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
            <View className="py-4 items-center">
              <Text className="text-black font-semibold text-base">
                {processing ? "Memproses..." : "Konfirmasi Pembayaran"}
              </Text>
            </View>
          </LinearGradient>
        </TouchableOpacity>
      </ScrollView>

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
