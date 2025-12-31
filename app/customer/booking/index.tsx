import React, { useEffect, useMemo, useRef, useState } from "react";
import { View, Text, TouchableOpacity, ScrollView, Modal, Alert } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter, useFocusEffect } from "expo-router";
import HeaderActions from "@ui/BackChatHeader";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "@lib/supabase";
import { useCustomerLocations } from "@hooks/customer/useCustomerLocations";
import BookingTncModal from "@components/modal/BookingTncModal";
import { PaymentWebviewModal } from "@components/modal/PaymentWebviewModal";

import AddressCard from "@components/customer/booking/AddressCard";
import CoachCard from "@components/customer/booking/CoachCard";
import BookingDetailsCard from "@components/customer/booking/BookingDetailsCard";
import BookingSummaryCard from "@components/customer/booking/BookingSummaryCard";
import PaymentMethodSelector, { type PayMode } from "@components/customer/booking/PaymentMethodSelector";
import TncAgreementCard from "@components/customer/booking/TncAgreementCard";
import DistanceNoticeModal from "@components/customer/booking/DistanceNoticeModal";

import { usePaymentSettings, computeTax, asPercent } from "@hooks/usePaymentSettings";
import { createOnlinePayment } from "@lib/payment/createOnlinePayment";

type BookingModeKey = "single" | "couple" | "group" | "corporate";

type Session = {
  date: string;
  time: string;
  status: string;
};

type CoachSummary = {
  id: string;
  name: string;
  avatar_url: string | null;
  category_label: string;
  rating: number;
  base_price: number | null;
};

type MemberPreview = {
  customerCode: string;
  name: string;
  avatar: string;
};

type PackageInfo = {
  id: string;
  session_count: number;
  service_category_id: string | null;
};

const pricePerSessionFallback = 175000;
const MIN_LEAD_HOURS = 2;

function getInitials(name: string) {
  if (!name) return "User";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function toDateTime(dateStr: string, timeStr: string): Date {
  const hm = timeStr.includes(":") ? timeStr : `${timeStr}:00`;
  const isoLike = `${dateStr}T${hm}`;
  const d = new Date(isoLike);
  if (isNaN(d.getTime())) throw new Error(`Failed to parse datetime: ${isoLike}`);
  return d;
}

const normalizeHM = (s: string) => {
  const up = s.trim().toUpperCase();
  if (up.endsWith("AM") || up.endsWith("PM")) {
    let [hm, ap] = up.split(" ");
    let [h, m] = hm.split(":").map((n) => parseInt(n || "0", 10));
    if (ap === "PM" && h < 12) h += 12;
    if (ap === "AM" && h === 12) h = 0;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }
  const [h, m] = s.split(":");
  return `${String(parseInt(h || "0", 10)).padStart(2, "0")}:${String(parseInt((m || "0").slice(0, 2), 10)).padStart(2, "0")}`;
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

  const { taxRate, serviceFee } = usePaymentSettings();
  const taxPercent = useMemo(() => asPercent(taxRate), [taxRate]);

  const [showDistanceModal, setShowDistanceModal] = useState(false);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [subtotal, setSubtotal] = useState(0);
  const [coach, setCoach] = useState<CoachSummary | null>(null);
  const [loading, setLoading] = useState(true);

  const [processing, setProcessing] = useState(false);
  const [selectedServiceDuration, setSelectedServiceDuration] = useState<number | null>(null);

  const [bookingMode, setBookingMode] = useState<BookingModeKey>("single");
  const [memberIds, setMemberIds] = useState<string[]>([]);

  const [memberDetails, setMemberDetails] = useState<MemberPreview[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(false);

  const [ownerCustomerCode, setOwnerCustomerCode] = useState<string | null>(null);
  const [loadingOwnerCode, setLoadingOwnerCode] = useState(false);

  const [packageInfo, setPackageInfo] = useState<PackageInfo | null>(null);
  const [packageAvailable, setPackageAvailable] = useState<number | null>(null);
  const [loyaltyPoints, setLoyaltyPoints] = useState<number | null>(null);
  const [pointsNeeded, setPointsNeeded] = useState(0);

  const [payMode, setPayMode] = useState<PayMode>("online");

  const [pricePerSession, setPricePerSession] = useState<number>(pricePerSessionFallback);

  const [paymentUrl, setPaymentUrl] = useState<string | null>(null);
  const [paymentVisible, setPaymentVisible] = useState(false);
  const [currentBookingId, setCurrentBookingId] = useState<string | null>(null);

  const { defaultAddress } = useCustomerLocations();

  const [tncAccepted, setTncAccepted] = useState(false);
  const [tncVisible, setTncVisible] = useState(false);

  const openTnc = () => setTncVisible(true);
  const closeTnc = () => setTncVisible(false);

  const handleTncAccept = () => {
    setTncAccepted(true);
    setTncVisible(false);
  };

  const handleTncDecline = () => {
    setTncAccepted(false);
    setTncVisible(false);
  };

  const loadMemberDetails = async (codes: string[]) => {
    if (!codes || !codes.length) {
      setMemberDetails([]);
      return;
    }

    try {
      setLoadingMembers(true);
      const results: MemberPreview[] = [];

      for (const code of codes) {
        try {
          const { data: customer, error: cErr } = await supabase
            .from("customer")
            .select("id, customer_id")
            .eq("customer_id", code)
            .maybeSingle();

          if (cErr || !customer) continue;

          const userId = String(customer.id);

          const { data: profile } = await supabase
            .from("profiles")
            .select("full_name, avatar_url")
            .eq("id", userId)
            .maybeSingle();

          const name = profile?.full_name || `Customer ${code}`;
          const initials = getInitials(name);
          const avatar =
            profile?.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(initials)}`;

          results.push({ customerCode: code, name, avatar });
        } catch {}
      }

      setMemberDetails(results);
    } finally {
      setLoadingMembers(false);
    }
  };

  useEffect(() => {
    const initMembers = async () => {
      const modeParam = params.mode as BookingModeKey | undefined;
      if (modeParam && ["single", "couple", "group", "corporate"].includes(modeParam)) {
        setBookingMode(modeParam);
      }

      try {
        const raw = await AsyncStorage.getItem("booking_members");
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed.mode && ["single", "couple", "group", "corporate"].includes(parsed.mode)) {
            setBookingMode(parsed.mode);
          }
          if (Array.isArray(parsed.memberIds)) {
            const codes = parsed.memberIds.map((x: any) => String(x));
            setMemberIds(codes);
            await loadMemberDetails(codes);
          } else {
            setMemberDetails([]);
          }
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
    const loadPackageAndPoints = async () => {
      try {
        const { data: auth } = await supabase.auth.getUser();
        const userId = auth?.user?.id;
        if (!userId) return;

        const { data: customerRow } = await supabase
          .from("customer")
          .select("points")
          .eq("id", userId)
          .maybeSingle();

        if (customerRow) setLoyaltyPoints(Number(customerRow.points ?? 0));

        if (!serviceCategoryId) {
          setPackageInfo(null);
          setPackageAvailable(null);
          return;
        }

        const { data: pkg } = await supabase
          .from("v_customer_package_sessions")
          .select("package_session_id, service_category_id, total_sessions, remaining_sessions, package_status, purchased_at")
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
          return;
        }

        setPackageInfo({
          id: pkg.package_session_id,
          session_count: pkg.total_sessions,
          service_category_id: pkg.service_category_id,
        });

        setPackageAvailable(pkg.remaining_sessions);
      } catch {
        setPackageInfo(null);
        setPackageAvailable(null);
      }
    };

    loadPackageAndPoints();
  }, [serviceCategoryId]);

  useEffect(() => {
    const loadOwnerCustomerCode = async () => {
      try {
        setLoadingOwnerCode(true);
        const { data: auth } = await supabase.auth.getUser();
        const user = auth?.user;
        if (!user) return;

        const { data } = await supabase.from("customer").select("customer_id").eq("id", user.id).maybeSingle();
        if (data?.customer_id) setOwnerCustomerCode(String(data.customer_id));
      } finally {
        setLoadingOwnerCode(false);
      }
    };

    loadOwnerCustomerCode();
  }, []);

  useEffect(() => {
    const init = async () => {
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

        if (data) setSelectedServiceDuration(Number(data.session_minutes ?? 60));
        else setSelectedServiceDuration(60);
      } else {
        setSelectedServiceDuration(60);
      }
    };

    init();
  }, [serviceCategoryId, serviceDuration]);

  useEffect(() => {
    if (isFar === "true") setShowDistanceModal(true);
  }, [isFar]);

  const participantCount = bookingMode === "single" ? 1 : 1 + memberIds.length;

  useEffect(() => {
    if (participantCount > 1 && (payMode === "package" || payMode === "loyalty")) {
      setPayMode("online");
    }
  }, [participantCount, payMode]);

  const loadSessions = async () => {
    const data = await AsyncStorage.getItem("booking_sessions");
    if (data) setSessions(JSON.parse(data));
    else setSessions([]);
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
              service_categories (
                id,
                name
              )
            `
          )
          .eq("trainer_id", coachId);

        const approved =
          (specs || []).filter((s: any) => s.status === "approved" && s.service_categories) ?? [];

        const prices = approved
          .map((s: any) => s.price)
          .filter((p: any) => typeof p === "number");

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

    const pts = Math.floor((sessions.length * perSession) / 100);
    setPointsNeeded(pts);
  }, [sessions, pricePerSession, participantCount]);

  const labelMode = (mode: BookingModeKey) => {
    switch (mode) {
      case "single":
        return "Single";
      case "couple":
        return "Couple";
      case "group":
        return "Group";
      case "corporate":
        return "Corporate";
      default:
        return mode;
    }
  };

  const isPackagePay = payMode === "package";
  const isLoyaltyPay = payMode === "loyalty";

  const tax = useMemo(() => {
    if (isPackagePay || isLoyaltyPay) return 0;
    return computeTax(subtotal, taxRate);
  }, [subtotal, taxRate, isPackagePay, isLoyaltyPay]);

  const serviceFeeApplied = useMemo(() => {
    if (isPackagePay || isLoyaltyPay) return 0;
    return serviceFee;
  }, [serviceFee, isPackagePay, isLoyaltyPay]);

  const total = useMemo(() => {
    if (isPackagePay) return 0;
    return subtotal + tax + serviceFeeApplied;
  }, [subtotal, tax, serviceFeeApplied, isPackagePay]);

  const handleAddressPress = () => {
    router.push("/customer/address");
  };

  const handleEditSessions = () => {
    if (!coachId) {
      Alert.alert("Coach belum dipilih");
      return;
    }

    let maxForCalendar: number | undefined;
    if (payMode === "online") maxForCalendar = 3;
    else if (payMode === "package" && packageAvailable && packageAvailable > 0) maxForCalendar = packageAvailable;

    const nextParams: Record<string, string> = { trainerId: coachId };

    if (serviceCategoryId) nextParams.serviceCategoryId = String(serviceCategoryId);
    if (selectedServiceDuration) nextParams.serviceDuration = String(selectedServiceDuration);
    if (typeof maxForCalendar === "number") nextParams.maxSessions = String(maxForCalendar);

    router.push({ pathname: "/customer/booking/calendarsessions", params: nextParams });
  };

  const validateSessionsOrThrow = async (trainer_id: string, ss: { date: string; time: string }[]) => {
    const now = new Date();

    for (const s of ss) {
      const hm = normalizeHM(s.time);
      const [h, m] = hm.split(":").map((n) => parseInt(n, 10));
      const dt = new Date(`${s.date}T00:00:00`);
      dt.setHours(h, m, 0, 0);
      const diffH = (dt.getTime() - now.getTime()) / (1000 * 60 * 60);
      if (diffH < MIN_LEAD_HOURS) {
        throw new Error(`Slot ${s.date} ${hm} kurang dari ${MIN_LEAD_HOURS} jam dari sekarang`);
      }
    }

    const { data, error } = await supabase.from("bookings").select("id, sessions").eq("trainer_id", trainer_id);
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
      if (diffHours < MIN_LEAD_HOURS) {
        throw new Error(`Sesi ${s.date} ${s.time} terlalu dekat dengan waktu sekarang.`);
      }
      if (busy.has(slotKey)) throw new Error(`Terdapat bentrok jadwal di ${s.date} ${normalizeHM(s.time)}.`);
    }
  };

  const handleClearSessions = async () => {
    await AsyncStorage.removeItem("booking_sessions");
    setSessions([]);
  };

  const canUsePackage =
    bookingMode === "single" && participantCount === 1 && packageAvailable !== null && packageAvailable > 0;

  const canUseLoyalty = false;

  const handleConfirmPayment = async () => {
    if (!tncAccepted) {
      Alert.alert(
        "Persetujuan diperlukan",
        "Silakan baca dan setujui Terms & Conditions sebelum melakukan Confirm Payment."
      );
      openTnc();
      return;
    }

    if (payMode === "package" || payMode === "loyalty") {
      await handleConfirmPaymentWithPointsOrPackage();
    } else {
      await handleConfirmOnlinePayment();
    }
  };

  const handleConfirmOnlinePayment = async () => {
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

      const { data: auth, error: userErr } = await supabase.auth.getUser();
      const user = auth?.user;

      if (userErr || !user) {
        Alert.alert("Error", "Gagal memuat akun, silakan login ulang.");
        setProcessing(false);
        return;
      }

      const membersPayload =
        bookingMode === "single"
          ? null
          : { mode: bookingMode, owner_id: user.id, member_ids: memberIds, total_participants: participantCount };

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
          status: "pending_payment",
        })
        .select()
        .single();

      if (bErr || !booking) {
        Alert.alert("Error", "Gagal membuat booking.");
        setProcessing(false);
        return;
      }

      const { redirectUrl } = await createOnlinePayment({
        bookingId: booking.id,
        amount: total,
        subtotal,
        tax,
        serviceFee: serviceFeeApplied,
        total,
        customer: {
          id: user.id,
          name: bookingAddress.name ?? "-",
          phone: bookingAddress.phone ?? "-",
          email: user.email ?? undefined,
        },
      });

      setCurrentBookingId(booking.id);
      setPaymentUrl(redirectUrl);
      setPaymentVisible(true);
    } catch (e: any) {
      Alert.alert("Error", e?.message || "Terjadi kesalahan saat memulai pembayaran online.");
    } finally {
      setProcessing(false);
    }
  };

  const handleConfirmPaymentWithPointsOrPackage = async () => {
    try {
      if (!sessions.length) {
        Alert.alert("Jadwal kosong", "Tambahkan minimal 1 sesi terlebih dahulu.");
        return;
      }
      if (bookingMode !== "single" || participantCount > 1) {
        Alert.alert(
          "Tidak bisa pakai paket/poin",
          "Pembayaran dengan paket/poin hanya tersedia untuk booking tanpa anggota (single) untuk sekarang."
        );
        return;
      }
      if (!coach || !coachId) {
        Alert.alert("Error", "Data coach tidak ditemukan.");
        return;
      }
      if (!serviceCategoryId) {
        Alert.alert("Error", "Kategori layanan tidak ditemukan.");
        return;
      }

      if (payMode === "package") {
        if (!packageInfo || packageAvailable === null || packageAvailable <= 0) {
          Alert.alert("Paket tidak ditemukan", "Kamu belum punya paket aktif atau sisa sesi habis.");
          return;
        }
        if (sessions.length > packageAvailable) {
          Alert.alert(
            "Melebihi kuota paket",
            `Kamu hanya boleh memilih maksimal ${packageAvailable} sesi dari paket ini.`
          );
          return;
        }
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
        setProcessing(false);
        return;
      }

      const membersPayload = null;

      const { data: booking, error: bErr } = await supabase
        .from("bookings")
        .insert({
          customer_id: user.id,
          trainer_id: coach.id,
          status: "pending_payment",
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
        setProcessing(false);
        return;
      }

      const { data: fnRes, error: fnErr } = await supabase.functions.invoke("book_with_points_or_package", {
        body: { booking_id: booking.id, mode: payMode === "package" ? "package" : "loyalty" },
      });

      if (fnErr || !fnRes?.ok) {
        Alert.alert("Error", fnRes?.error || "Gagal memproses pembayaran dengan paket/poin.");
        setProcessing(false);
        return;
      }

      await AsyncStorage.removeItem("booking_sessions");
      await AsyncStorage.removeItem("booking_members");

      router.replace({ pathname: "/customer/booking/result", params: { bookingId: booking.id } });
    } catch (e: any) {
      Alert.alert("Error", e?.message || "Terjadi kesalahan saat pembayaran paket/poin.");
    } finally {
      setProcessing(false);
    }
  };

  if (loading) {
    return (
      <LinearGradient colors={["#000000", "#1C1B1B", "#0D0D0D"]} style={{ flex: 1 }}>
        <HeaderActions backTo={"back"} showChatDot={true} onPressChat={() => router.push("/customer/message/TrainerChatList")} />
        <View className="flex-1 items-center justify-center">
          <Text className="text-[#E7CA66] text-sm">Memuat checkout…</Text>
        </View>
      </LinearGradient>
    );
  }

  const addressName = selectedName || defaultAddress?.raw.label || "Pilih alamat";
  const addressPhone = selectedPhone || defaultAddress?.raw.phone || "+62";
  const addressText = selectedAddress || defaultAddress?.raw.address || "Belum ada alamat, tap untuk pilih.";
  const isFarBool = isFar === "true";

  return (
    <LinearGradient colors={["#000000", "#1C1B1B", "#0D0D0D"]} style={{ flex: 1 }}>
      <HeaderActions backTo={"back"} showChatDot={true} onPressChat={() => router.push("/customer/message/TrainerChatList")} />

      <Text className="text-[#E7CA66] text-2xl font-semibold text-center pt-20 mb-4">Checkout</Text>

      <ScrollView showsVerticalScrollIndicator={false} className="px-6 mb-10 pt-3">
        <AddressCard
          name={addressName}
          phone={addressPhone}
          address={addressText}
          isFar={isFarBool}
          onPress={handleAddressPress}
        />

        <CoachCard
          coach={coach}
          serviceCategoryName={serviceCategoryName}
          durationMinutes={selectedServiceDuration}
          fallbackPrice={pricePerSessionFallback}
          shownPrice={pricePerSession}
        />

        <BookingDetailsCard
          sessions={sessions}
          bookingMode={bookingMode}
          participantCount={participantCount}
          labelMode={labelMode}
          memberDetails={memberDetails}
          loadingMembers={loadingMembers}
          ownerCustomerCode={ownerCustomerCode}
          loadingOwnerCode={loadingOwnerCode}
          packageInfo={packageInfo}
          serviceCategoryName={serviceCategoryName}
          onClearSessions={handleClearSessions}
          onEditSessions={handleEditSessions}
        />

        <BookingSummaryCard
          sessionsCount={sessions.length}
          isPackagePay={isPackagePay}
          isLoyaltyPay={isLoyaltyPay}
          packageInfo={packageInfo}
          packageAvailable={packageAvailable}
          serviceCategoryName={serviceCategoryName}
          subtotal={subtotal}
          tax={tax}
          serviceFeeApplied={serviceFeeApplied}
          total={total}
          taxPercent={taxPercent}
          pointsNeeded={pointsNeeded}
        />

        <PaymentMethodSelector
          payMode={payMode}
          onChange={setPayMode}
          canUsePackage={canUsePackage}
          canUseLoyalty={canUseLoyalty}
          packageAvailable={packageAvailable}
          sessionsCount={sessions.length}
          loyaltyPoints={loyaltyPoints}
          pointsNeeded={pointsNeeded}
        />

        <TncAgreementCard accepted={tncAccepted} onPress={openTnc} />

        <BookingTncModal
          visible={tncVisible}
          onClose={closeTnc}
          onAccept={handleTncAccept}
          onDecline={handleTncDecline}
        />

        <TouchableOpacity
          activeOpacity={0.9}
          disabled={processing || !tncAccepted}
          onPress={handleConfirmPayment}
          className={`flex-1 rounded-full overflow-hidden mb-8 ${processing || !tncAccepted ? "opacity-60" : ""}`}
        >
          <LinearGradient colors={["#E7CA66", "#C79B44", "#B8860B"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
            <View className="py-4 items-center">
              <Text className="text-black font-semibold text-base">{processing ? "Processing..." : "Confirm Payment"}</Text>
            </View>
          </LinearGradient>
        </TouchableOpacity>
      </ScrollView>

      <DistanceNoticeModal visible={showDistanceModal} onClose={() => setShowDistanceModal(false)} />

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
            if (currentBookingId) {
              setPaymentVisible(false);
              setPaymentUrl(null);
              router.replace({ pathname: "/customer/booking/result", params: { bookingId: currentBookingId } });
            } else {
              setPaymentVisible(false);
              setPaymentUrl(null);
            }
          }}
        />
      )}
    </LinearGradient>
  );
};

export default BookingTrainer;
