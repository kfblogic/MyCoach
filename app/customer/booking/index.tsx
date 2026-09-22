import { resolveCustomerCode } from "@lib/customer/resolveCustomerCode";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { View, Text, TextInput, TouchableOpacity, Image, ScrollView, Modal, KeyboardAvoidingView, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
// Ikon paket Figma; nama lama dipertahankan sebagai alias agar JSX tak berubah.
import { ChevronUpIcon, ChevronRightIcon, BankIcon as CreditCardIcon, EditIcon as PencilIcon, TrashIconFigma as TrashIcon, AddIcon as PlusIcon } from "@lib/icons";
import { svgIcon } from "@lib/icons";
import SearchSvg from "@icons/search.svg";
import PackageSessionSvg from "@icons/package-session.svg";

const MagnifyingGlassIcon = svgIcon(SearchSvg);
const PackageSessionIcon = svgIcon(PackageSessionSvg);
// Tipe sesi 1/2/grup/korporat punya padanan langsung di paket Figma.
import { SingleIcon as UserIcon, DoubleIcon as UsersIcon, GroupIcon as UserGroupIcon, CorporateIcon as BuildingOfficeIcon } from "@lib/icons";
import { formatSessionDate } from "@lib/formatSessionDate";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter, useFocusEffect } from "expo-router";
import HeaderActions, { useHeaderContentTop } from "@ui/BackChatHeader";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "@lib/supabase";
import { fetchActiveScheduleBlocks, isSlotBlocked, isTrainerCurrentlyBlocked } from "@lib/booking/scheduleBlocks";
import { useWorkoutLocation } from "@hooks/customer/useWorkoutLocation";
import { computeTax } from "@hooks/customer/usePaymentSettings";
import { idrToPoints } from "@lib/customer/points";
import { getCorrectedCoords } from "@lib/customer/locationCorrections";
import { requireCustomerPin } from "@lib/customer/pinGate";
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

/** Pesan error dari edge function pembayaran (mis. poin tidak cukup, HTTP 402). */
async function paymentErrorMessage(err: any, fallback: string): Promise<string> {
  try {
    const body = await err?.context?.json?.();
    if (body?.error === "insufficient_points") {
      return `Poin tidak cukup. Dibutuhkan ${Number(body.needed).toLocaleString("id-ID")} poin, saldo kamu ${Number(body.balance ?? 0).toLocaleString("id-ID")}.`;
    }
  } catch {}
  return fallback;
}
const DEFAULT_SERVICE_FEE = 22000;
const MIN_LEAD_HOURS = 1; // samakan dgn calendarsessions (1 jam, sesuai window notif konfirmasi trainer)

const SESSION_TYPES = [
  { key: "single" as const, label: "Single", people: "For 1 person", Icon: UserIcon },
  { key: "couple" as const, label: "Couple", people: "For 2 people", Icon: UsersIcon },
  { key: "group" as const, label: "Group", people: "For 3-5 people", Icon: UserGroupIcon },
  { key: "corporate" as const, label: "Corporate", people: "For 6-10 people", Icon: BuildingOfficeIcon },
];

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
    /** "1" = masuk untuk membeli paket (tier dipilih di layar ini, Figma Checkout-1). */
    packageBuy?: string;
    selectedPackage?: string;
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
  const headerTop = useHeaderContentTop();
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
  const [memberQuery, setMemberQuery] = useState("");
  const [addingMember, setAddingMember] = useState(false);
  const [loadingOwnerCode, setLoadingOwnerCode] = useState(false);

  const [payMode, setPayMode] = useState<PayMode>("online");
  const [packageAvailable, setPackageAvailable] = useState<number | null>(null);
  const [loyaltyPoints, setLoyaltyPoints] = useState<number | null>(null);
  // Membeli paket sesi (tab Package Sessions tanpa paket aktif) dengan poin, bukan Pakasir.
  const [buyWithPoints, setBuyWithPoints] = useState(false);

  const [pricePerSession, setPricePerSession] = useState<number>(pricePerSessionFallback);
  const [pricesByType, setPricesByType] = useState<Partial<Record<BookingModeKey, number>>>({});

  const [paymentUrl, setPaymentUrl] = useState<string | null>(null);
  const [paymentVisible, setPaymentVisible] = useState(false);
  const [currentBookingId, setCurrentBookingId] = useState<string | null>(null);
  const [selectedPackage, setSelectedPackage] = useState<PackageInfo | null>(null);

  // Tier paket yang dijual coach (Figma Checkout-1.png). Dibeli langsung dari
  // layar ini, bukan lewat halaman "Beli Paket Sesi" terpisah.
  const [packageTiers, setPackageTiers] = useState<{ sessions: number; type: BookingModeKey; price: number | null }[]>([]);
  // Tipe sesi & Reguler yang benar-benar diaktifkan trainer utk kategori ini
  // (trainer_availability.booking_types + trainer_specializations.price>0).
  const [allowedTypes, setAllowedTypes] = useState<BookingModeKey[]>(["single", "couple", "group", "corporate"]);
  const [regularAvailable, setRegularAvailable] = useState(true);
  const [selectedTier, setSelectedTier] = useState<number | null>(
    params.selectedPackage ? Number(params.selectedPackage) : null
  );
  const [buyingPackage, setBuyingPackage] = useState(false);

  const [tncAccepted, setTncAccepted] = useState(params.skipTnc === "true");
  // Catatan alamat untuk booking ini (Figma: field "Notes" di kartu alamat).
  const [bookingNote, setBookingNote] = useState("");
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

  // Trainer cuma jual Package Sessions utk kategori ini -> jangan default ke
  // tab Reguler yang sebenarnya tidak dijual.
  useEffect(() => {
    if (!regularAvailable && payMode === "online" && (canUsePackage || packageTiers.length > 0)) {
      setPayMode("package");
    }
  }, [regularAvailable, packageTiers.length]);

  // Tipe sesi aktif harus salah satu yang benar-benar dijual trainer utk
  // kategori ini (trainer_availability.booking_types).
  useEffect(() => {
    if (allowedTypes.length && !allowedTypes.includes(bookingMode)) {
      handleChangeBookingMode(allowedTypes[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allowedTypes]);


  // Tier paket coach (trainer_availability.session_packages) untuk mode Package.
  // Sejak harga per tipe booking: tiap tier punya `type` sendiri (single/couple/dst) —
  // dedupe per (sessions, type), bukan cuma per sessions.
  useEffect(() => {
    const loadTiers = async () => {
      if (!coachId) {
        setPackageTiers([]);
        return;
      }

      const { data, error } = await supabase
        .from("trainer_availability")
        .select("service_category_id, session_packages, booking_types")
        .eq("trainer_id", String(coachId));

      if (error || !data?.length) {
        setPackageTiers([]);
        setAllowedTypes(["single", "couple", "group", "corporate"]);
        return;
      }

      const rows = serviceCategoryId
        ? data.filter((r: any) => String(r.service_category_id ?? "") === String(serviceCategoryId))
        : data;
      const source = rows.length ? rows : data;

      // Dedupe per (sessions, type) — bukan cuma per sessions — supaya tier Single
      // dan Couple dengan jumlah sesi sama tidak saling menimpa satu sama lain.
      const merged = new Map<string, { sessions: number; type: BookingModeKey; price: number | null }>();
      const typesSet = new Set<BookingModeKey>();
      source.forEach((row: any) => {
        (Array.isArray(row.session_packages) ? row.session_packages : []).forEach((p: any) => {
          const sessions = Number(typeof p === "object" ? p?.sessions ?? p?.count : p);
          if (!Number.isFinite(sessions) || sessions <= 0) return;
          // Baris lama (sebelum harga per tipe) tidak punya `type` — anggap "single".
          const type = (typeof p === "object" && p?.type ? String(p.type).toLowerCase() : "single") as BookingModeKey;
          const rawPrice = typeof p === "object" ? p?.price ?? p?.total_price ?? null : null;
          const price = Number.isFinite(Number(rawPrice)) ? Number(rawPrice) : null;
          const key = `${type}:${sessions}`;
          const prev = merged.get(key);
          if (!prev || (price != null && (prev.price == null || price < prev.price))) {
            merged.set(key, { sessions, type, price });
          }
        });
        (Array.isArray(row.booking_types) ? row.booking_types : []).forEach((t: any) => {
          const key = String(t).toLowerCase();
          if (["single", "couple", "group", "corporate"].includes(key)) typesSet.add(key as BookingModeKey);
        });
      });

      setPackageTiers(
        Array.from(merged.values()).sort((a, b) => a.sessions - b.sessions)
      );
      // Trainer belum set booking_types (data lama) → jangan kunci semua tipe.
      setAllowedTypes(typesSet.size ? Array.from(typesSet) : ["single", "couple", "group", "corporate"]);
    };

    loadTiers();
  }, [coachId, serviceCategoryId]);

  // Masuk lewat "Buy Package" → langsung di mode paket.
  useEffect(() => {
    if (params.packageBuy === "1") setPayMode("package");
  }, [params.packageBuy]);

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
        const { data: customer, error: cErr } = await resolveCustomerCode(code);

        if (cErr || !customer) continue;

        const { data: profile } = await supabase
          .from("profiles_public")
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

  // Saldo poin customer — dimuat ulang tiap picker metode pembayaran dibuka.
  useEffect(() => {
    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth?.user) return;
      const { data } = await supabase.from("customer").select("points").eq("id", auth.user.id).maybeSingle();
      setLoyaltyPoints(Number(data?.points ?? 0));
    })();
  }, [payPickerOpen]);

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
          .from("trainer_public")
          .select("id, rating")
          .eq("id", coachId)
          .maybeSingle();

        if (!trainer) {
          setCoach(null);
          return;
        }

        const { data: profile } = await supabase
          .from("profiles_public")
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
          // Regular Sessions dianggap tidak dijual trainer kalau price=0 (lihat
          // AddEditServiceModal: regularEnabled false -> price disimpan 0).
          setRegularAvailable(typeof match?.price === "number" ? match.price > 0 : true);
        } else {
          setRegularAvailable(true);
        }
        setPricePerSession(activePrice);

        // Harga per tipe booking (Single/Couple/Group/Corporate) — kalau trainer
        // sudah set harga per tipe, dipakai menggantikan `activePrice` flat di atas
        // (lihat useMemo `pricesByTypeMap`/`pricePerSession` computed value di bawah).
        if (serviceCategoryId) {
          const { data: availRow } = await supabase
            .from("trainer_availability")
            .select("prices_by_type")
            .eq("trainer_id", coachId)
            .eq("service_category_id", String(serviceCategoryId))
            .maybeSingle();
          const raw = availRow?.prices_by_type;
          setPricesByType(raw && typeof raw === "object" ? raw : {});
        } else {
          setPricesByType({});
        }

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

  // Harga per tipe booking (kalau trainer sudah set) menggantikan harga flat +
  // perkalian jumlah peserta lama — harga Group/Corporate sekarang harga penuh
  // yang trainer atur sendiri untuk tipe itu, bukan harga single dikali kepala.
  const effectivePricePerSession = pricesByType[bookingMode] || pricePerSession || pricePerSessionFallback;

  useEffect(() => {
    if (!sessions.length) {
      setSubtotal(0);
      return;
    }
    const rawSubtotal = sessions.length * effectivePricePerSession;
    setSubtotal(rawSubtotal);
  }, [sessions, effectivePricePerSession]);

  const labelMode = (mode: BookingModeKey) => {
    if (mode === "single") return "Single";
    if (mode === "couple") return "Couple";
    if (mode === "group") return "Group";
    if (mode === "corporate") return "Corporate";
    return mode;
  };

  const isPackagePay = payMode === "package";
  /** Mode paket tanpa paket aktif = sedang membeli tier di layar ini. */
  const isBuyingPackage = isPackagePay && !packageId;
  /** Bayar dengan poin: booking reguler (payMode loyalty) atau pembelian paket (buyWithPoints). */
  const isLoyaltyPay = payMode === "loyalty" || (isBuyingPackage && buyWithPoints);

  // Harga tier sekarang langsung per tipe booking (session_packages[].type) —
  // tidak ada lagi perkalian ×2 hardcode untuk couple.
  const buyTierPrice = useMemo(() => {
    if (!isBuyingPackage || !selectedTier) return 0;
    const tier = packageTiers.find((t) => t.sessions === selectedTier && t.type === bookingMode);
    return tier?.price ?? 0;
  }, [isBuyingPackage, selectedTier, packageTiers, bookingMode]);

  const effectiveSubtotal = isBuyingPackage ? buyTierPrice : subtotal;
  // Bayar poin = total penuh (harga + pajak + biaya layanan), sama seperti online; hanya paket yang sudah dibeli gratis.
  const tax =
    isPackagePay && !isBuyingPackage
      ? 0
      : computeTax(effectiveSubtotal, taxRate); // tax di DB pecahan (0.11) atau persen (11) — helper menangani keduanya
  const serviceFeeApplied =
    isPackagePay && !isBuyingPackage ? 0 : effectiveSubtotal > 0 ? serviceFee : 0;
  const total =
    isPackagePay && !isBuyingPackage ? 0 : effectiveSubtotal + tax + serviceFeeApplied;

  const canUsePackage =
    (bookingMode === "single" || bookingMode === "couple") &&
    packageAvailable !== null &&
    packageAvailable > 0;
  // 1 poin customer = Rp 1.000, dibulatkan ke atas (harus sama dengan server: Math.ceil(total / 1000)).
  const pointsNeeded = total > 0 ? idrToPoints(total) : 0;
  const canUseLoyalty = pointsNeeded > 0 && (loyaltyPoints ?? 0) >= pointsNeeded;

  // Poin tidak cukup lagi (mis. jumlah sesi bertambah) → kembali ke pembayaran online.
  useEffect(() => {
    if (pointsNeeded > 0 && loyaltyPoints !== null && loyaltyPoints < pointsNeeded) {
      if (payMode === "loyalty") setPayMode("online");
      if (buyWithPoints) setBuyWithPoints(false);
    }
  }, [pointsNeeded, loyaltyPoints, payMode, buyWithPoints]);

  const fromPackagePage = !!packageId;

  // Figma: kartu alamat membuka daftar alamat tersimpan (Choose Address),
  // bukan pemilih titik peta (`/customer/location-picker`) yang dipakai Gym Hub.
  const handleAddressPress = () => router.push("/customer/address");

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

    // Guard kedua: kalau trainer set Block Time / Vacation / Pause New
    // Bookings SETELAH customer buka layar calendarsessions (cache slot jadi
    // stale), tetap tolak di sini sebelum booking benar-benar dibuat.
    const blocks = (await fetchActiveScheduleBlocks([trainer_id]))[trainer_id];
    if (isTrainerCurrentlyBlocked(blocks, now)) {
      throw new Error("Coach sedang tidak menerima booking baru saat ini.");
    }
    for (const s of ss) {
      if (isSlotBlocked(blocks, s.date, normalizeHM(s.time))) {
        throw new Error(`Sesi ${s.date} ${normalizeHM(s.time)} sedang di-block oleh coach.`);
      }
    }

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

  // Ganti tipe sesi dari checkout (Figma). Beralih ke Single membuang anggota
  // supaya participantCount & harga tidak ikut menghitung orang yang sudah dibuang.
  const handleChangeBookingMode = async (mode: BookingModeKey) => {
    setBookingMode(mode);
    if (mode === "single") {
      setMemberIds([]);
      setMemberDetails([]);
      await AsyncStorage.setItem("booking_members", JSON.stringify({ mode, memberIds: [] }));
      return;
    }
    await AsyncStorage.setItem("booking_members", JSON.stringify({ mode, memberIds }));
  };

  /** Batas peserta per tipe sesi (owner ikut dihitung). */
  const MEMBER_LIMIT: Record<BookingModeKey, number> = {
    single: 0,
    couple: 1,
    group: 4,
    corporate: 9,
  };

  const persistMembers = async (codes: string[]) => {
    setMemberIds(codes);
    await AsyncStorage.setItem("booking_members", JSON.stringify({ mode: bookingMode, memberIds: codes }));
    await loadMemberDetails(codes);
  };

  const handleAddMemberByCode = async () => {
    const code = memberQuery.trim();
    if (!code || addingMember) return;

    if (code === ownerCustomerCode) {
      showAppAlert({ type: "info", title: "Info", message: "Kamu sudah termasuk sebagai pemesan." });
      return;
    }
    if (memberIds.includes(code)) {
      showAppAlert({ type: "info", title: "Info", message: "Member ini sudah ditambahkan." });
      return;
    }
    if (memberIds.length >= MEMBER_LIMIT[bookingMode]) {
      showAppAlert({
        type: "warning",
        title: "Kuota penuh",
        message: `Tipe sesi ini maksimal ${MEMBER_LIMIT[bookingMode] + 1} orang.`,
      });
      return;
    }

    try {
      setAddingMember(true);
      const { data: customer, error } = await resolveCustomerCode(code);

      if (error || !customer) {
        showAppAlert({ type: "error", title: "Tidak ditemukan", message: `User ID ${code} tidak ditemukan.` });
        return;
      }

      await persistMembers([...memberIds, code]);
      setMemberQuery("");
    } finally {
      setAddingMember(false);
    }
  };

  const handleRemoveMember = async (code: string) => {
    await persistMembers(memberIds.filter((c) => c !== code));
  };

  const handleRemoveSession = async (index: number) => {
    const next = sessions.filter((_, i) => i !== index);
    setSessions(next);
    if (next.length) await AsyncStorage.setItem("booking_sessions", JSON.stringify(next));
    else await AsyncStorage.removeItem("booking_sessions");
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

    // PIN mengotorisasi transaksi (sesuai tujuan fitur PIN customer). Lolos otomatis
    // kalau akun belum pernah membuat PIN.
    if (!(await requireCustomerPin())) return;

    const resolvedServiceCategoryId =
  (serviceCategoryId ? String(serviceCategoryId) : null) ??
  (selectedPackage?.service_category_id ?? null);


    // Mode paket tanpa paket aktif = membeli tier yang dipilih di layar ini
    // (Figma Checkout-1.png). Sesudah lunas, paket tampil di Package Sessions
    // dan booking-nya dibuat dari sana.
    if (payMode === "package" && !packageId) {
      if (!selectedTier) {
        showAppAlert({ type: "warning", title: "Pilih paket", message: "Pilih salah satu paket sesi terlebih dahulu." });
        return;
      }
      if (!coach?.id) return;

      try {
        setBuyingPackage(true);
        const { data: auth } = await supabase.auth.getUser();
        const user = auth?.user;
        if (!user) {
          showAppAlert({ type: "error", title: "Error", message: "Silakan login ulang." });
          return;
        }

        const { data, error } = await supabase.functions.invoke("create-pakasir-package-payment", {
          body: {
            customer_id: user.id,
            trainer_id: coach.id,
            service_category_id: resolvedServiceCategoryId,
            package_sessions: selectedTier,
            booking_type: bookingMode === "couple" ? "couple" : "single",
            pay_with_points: buyWithPoints,
          },
        });

        if (error || !(data?.redirect_url || data?.paid_with_points)) {
          showAppAlert({ type: "error", title: "Gagal", message: await paymentErrorMessage(error, "Tidak bisa membuat pembayaran paket.") });
          return;
        }

        if (data?.paid_with_points) {
          showAppAlert({ type: "success", title: "Berhasil", message: `Paket sesi dibeli dengan ${Number(data.points).toLocaleString("id-ID")} poin.` });
          router.replace("/customer/package-sessions");
          return;
        }

        setCurrentBookingId(String(data.package_session_id ?? ""));
        setPaymentUrl(String(data.redirect_url));
        setPaymentVisible(true);
      } finally {
        setBuyingPackage(false);
      }
      return;
    }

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

        // Kalau trainer pernah koreksi titik ini (kunjungan sebelumnya), pakai
        // titik yang sudah dikoreksi — lebih akurat dari titik mentah GPS/search.
        const corrected1 = await getCorrectedCoords(user.id, bookingAddress.latitude, bookingAddress.longitude);
        const finalBookingAddress = corrected1 ? { ...bookingAddress, ...corrected1 } : bookingAddress;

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
            p_address: finalBookingAddress,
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

        // RPC paket punya signature tetap tanpa `notes`; catatan ditulis
        // menyusul supaya tidak perlu mengubah fungsi DB yang sudah dipakai.
        if (bookingNote.trim() && bookingId) {
          await supabase.from("bookings").update({ notes: bookingNote.trim() }).eq("id", String(bookingId));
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

      // Kalau trainer pernah koreksi titik ini (kunjungan sebelumnya), pakai
      // titik yang sudah dikoreksi — lebih akurat dari titik mentah GPS/search.
      const corrected2 = await getCorrectedCoords(user.id, bookingAddress.latitude, bookingAddress.longitude);
      const finalBookingAddress = corrected2 ? { ...bookingAddress, ...corrected2 } : bookingAddress;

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
          address: finalBookingAddress,
          notes: bookingNote.trim() || null,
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
          pay_with_points: isLoyaltyPay,
          customer: {
            id: user.id,
            name: bookingAddress.name,
            phone: bookingAddress.phone,
            email: user.email ?? undefined,
          },
        },
      });

      if (fnErr || !(fnRes?.redirect_url || fnRes?.paid_with_points)) {
        showAppAlert({ type: "error", title: "Error", message: await paymentErrorMessage(fnErr, "Gagal memulai pembayaran. Silakan coba lagi.") });
        return;
      }

      // Dibayar dengan poin: langsung lunas di server, tidak ada halaman Pakasir.
      if (fnRes?.paid_with_points) {
        await AsyncStorage.removeItem("booking_sessions");
        await AsyncStorage.removeItem("booking_members");
        router.replace({ pathname: "/customer/booking/result", params: { bookingId: booking.id } });
        return;
      }

      // Notifikasi trainer (in-app + push) sekarang ditangani trigger DB
      // trg_notify_trainer_new_booking (lihat notify_trainer_new_booking.sql) -
      // insert manual di sini dihapus krn dobel & buggy (pakai bookingAddress.name
      // yaitu nama LOKASI gym, bukan nama customer).

      setCurrentBookingId(booking.id);
      setPaymentUrl(String(fnRes.redirect_url));
      setPaymentVisible(true);
    } catch (e: any) {
      showAppAlert({ type: "error", title: "Error", message: e?.message || "Terjadi kesalahan saat memulai pembayaran." });
    } finally {
      setProcessing(false);
    }
  };

  const addressName = workoutLoc?.placeName || "No address selected";
  const addressText = workoutLoc
    ? (workoutLoc.addressDetail || workoutLoc.fullAddress || `${workoutLoc.latitude?.toFixed(5)}, ${workoutLoc.longitude?.toFixed(5)}`)
    : "Tap to choose your training address";

  return (
    <LinearGradient colors={[C.bg, C.bg]} style={{ flex: 1 }}>
      <HeaderActions
        backTo={"back"}
        title="Checkout"
        forceDark
        onPressChat={() => router.push("/customer/message/CustomerChatList")}
      />

      {/* iOS: field Notes & pencarian member ada di tengah scroll dengan bar
          sticky di bawah — tanpa ini keyboard menutupinya. */}
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={headerTop}
      >
      <ScrollView
        showsVerticalScrollIndicator={false}
        className="px-6"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: headerTop, paddingBottom: hp("26%") }}
      >
        <AddressCard
          name={addressName}
          address={addressText}
          savedNote={workoutLoc?.note ?? null}
          note={bookingNote}
          onChangeNote={setBookingNote}
          isFar={isFar === "true"}
          onPress={handleAddressPress}
        />

        <CoachCard
          coach={coach}
          serviceCategoryName={serviceCategoryName}
          durationMinutes={selectedServiceDuration}
          priceFallback={pricePerSessionFallback}
        />

        {/* Reguler | Package Sessions (Figma Checkout.png / Checkout-1.png) */}
        <View
          style={{
            flexDirection: "row",
            backgroundColor: C.surface,
            borderRadius: cw(3),
            padding: cw(1.2),
            marginBottom: hp("1.6%"),
          }}
        >
          {([
            { key: "online", label: "Reguler" },
            { key: "package", label: "Package Sessions" },
          ] as const).map((opt) => {
            const active = opt.key === "package" ? payMode === "package" : payMode !== "package";
            // Mode paket tetap bisa dipilih walau belum punya paket: tier di
            // bawahnya dipakai untuk membeli (Figma Checkout-1.png).
            const disabled =
              opt.key === "package"
                ? !canUsePackage && packageTiers.length === 0
                : fromPackagePage || !regularAvailable;
            return (
              <TouchableOpacity
                key={opt.key}
                activeOpacity={0.85}
                disabled={disabled}
                onPress={() => setPayMode(opt.key === "package" ? "package" : "online")}
                style={{
                  flex: 1,
                  alignItems: "center",
                  paddingVertical: cw(2.6),
                  borderRadius: cw(2.4),
                  backgroundColor: active ? C.primary : "transparent",
                  opacity: disabled ? 0.4 : 1,
                }}
              >
                <Text
                  style={{
                    fontFamily: F.bodySemiBold,
                    fontSize: cw(3.4),
                    color: active ? C.bg : C.textSecondary,
                  }}
                >
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Tier paket (Figma Checkout-1.png) — hanya saat mode Package dan
            customer belum memakai paket yang sudah dibeli. Difilter ke tier tipe
            booking yang sedang aktif — harga tiap tipe sekarang berdiri sendiri
            (trainer set langsung), bukan hasil kali couple×2. */}
        {payMode === "package" && !packageId && packageTiers.some((t) => t.type === bookingMode) ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ marginBottom: hp("1.6%") }}
            contentContainerStyle={{ gap: cw(2.6) }}
          >
            {packageTiers.filter((t) => t.type === bookingMode).map((tier) => {
              const active = selectedTier === tier.sessions;
              const price = tier.price;
              return (
                <TouchableOpacity
                  key={tier.sessions}
                  activeOpacity={0.85}
                  onPress={() => setSelectedTier(active ? null : tier.sessions)}
                  style={{
                    minWidth: wp("34%"),
                    backgroundColor: active ? C.primary : C.surface,
                    borderWidth: 1,
                    borderColor: active ? C.primary : C.border,
                    borderRadius: cw(2.6),
                    paddingHorizontal: cw(3.4),
                    paddingVertical: cw(3),
                  }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: cw(1.6) }}>
                    <PackageSessionIcon size={cw(3.8)} color={active ? C.bg : C.primary} />
                    <Text
                      style={{ fontFamily: F.body, fontSize: cw(3.2), color: active ? C.bg : C.textPrimary }}
                    >
                      {tier.sessions} Session
                    </Text>
                  </View>
                  <Text
                    style={{
                      fontFamily: F.bodySemiBold,
                      fontSize: cw(4.2),
                      color: active ? C.bg : C.textPrimary,
                      marginTop: cw(1.4),
                    }}
                  >
                    {price != null ? `Rp ${price.toLocaleString("id-ID")}` : "-"}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        ) : null}

        {/* Session Type */}
        <View style={{ backgroundColor: C.surface, borderRadius: cw(3), padding: cw(3.5), marginBottom: hp("1.6%") }}>
          <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.6), color: C.textPrimary, marginBottom: cw(2.5) }}>
            Session Type
          </Text>

          {SESSION_TYPES.filter((t) => allowedTypes.includes(t.key)).map((t) => {
            const active = bookingMode === t.key;
            const disabled = payMode === "package" && t.key !== "single" && t.key !== "couple";
            return (
              <TouchableOpacity
                key={t.key}
                activeOpacity={0.85}
                disabled={disabled}
                onPress={() => handleChangeBookingMode(t.key)}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: cw(2.5),
                  borderWidth: 1,
                  borderColor: active ? C.primary : "transparent",
                  backgroundColor: active ? "transparent" : C.surfaceAlt,
                  borderRadius: cw(2.4),
                  paddingHorizontal: cw(3),
                  paddingVertical: cw(2.8),
                  marginBottom: cw(2),
                  opacity: disabled ? 0.4 : 1,
                }}
              >
                <t.Icon size={cw(4.4)} color={active ? C.primary : C.textSecondary} />
                <Text
                  style={{
                    flex: 1,
                    fontFamily: F.body,
                    fontSize: cw(3.4),
                    color: active ? C.primary : C.textPrimary,
                  }}
                >
                  {t.label}
                </Text>
                <Text style={{ fontFamily: F.body, fontSize: cw(2.9), color: C.textSecondary }}>{t.people}</Text>
              </TouchableOpacity>
            );
          })}

          {/* Add Session Members — pencarian User ID langsung di kartu ini
              (Figma Checkout/Couple.png & Group.png), bukan layar terpisah. */}
          {bookingMode !== "single" && (
            <View style={{ marginTop: cw(1), borderTopWidth: 1, borderTopColor: C.divider, paddingTop: cw(3) }}>
              <Text style={{ fontFamily: F.body, fontSize: cw(3.6), color: C.textPrimary }}>Add Session Members</Text>

              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  backgroundColor: C.bg,
                  borderWidth: 1,
                  borderColor: C.border,
                  borderRadius: cw(2.6),
                  paddingHorizontal: cw(3.4),
                  marginTop: cw(2.4),
                }}
              >
                <TextInput
                  value={memberQuery}
                  onChangeText={(text) => setMemberQuery(text.replace(/[^0-9]/g, "").slice(0, 6))}
                  placeholder="Search by User ID"
                  placeholderTextColor={C.placeholder}
                  keyboardType="number-pad"
                  onSubmitEditing={handleAddMemberByCode}
                  style={{
                    flex: 1,
                    fontFamily: F.body,
                    fontSize: cw(3.5),
                    color: C.textPrimary,
                    paddingVertical: cw(3),
                  }}
                />
                <TouchableOpacity
                  onPress={handleAddMemberByCode}
                  disabled={addingMember || !memberQuery.trim()}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <MagnifyingGlassIcon size={cw(4.4)} color={memberQuery.trim() ? C.primary : C.textMuted} />
                </TouchableOpacity>
              </View>

              {loadingMembers ? (
                <Text style={{ fontFamily: F.body, fontSize: cw(3), color: C.textSecondary, marginTop: cw(2.4) }}>
                  Loading members…
                </Text>
              ) : (
                memberDetails.map((m) => (
                  <View
                    key={m.customerCode}
                    style={{ flexDirection: "row", alignItems: "center", gap: cw(2.5), marginTop: cw(2.6) }}
                  >
                    <Image
                      source={{ uri: m.avatar }}
                      style={{ width: cw(7), height: cw(7), borderRadius: cw(3.5), backgroundColor: C.surfaceAlt }}
                    />
                    <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.body, fontSize: cw(3.4), color: C.textPrimary }}>
                      {m.name}
                    </Text>
                    <TouchableOpacity
                      onPress={() => handleRemoveMember(m.customerCode)}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                      <TrashIcon size={cw(4.2)} color={C.error} />
                    </TouchableOpacity>
                  </View>
                ))
              )}
            </View>
          )}
        </View>

        {/* Session */}
        <View style={{ backgroundColor: C.surface, borderRadius: cw(3), padding: cw(3.5), marginBottom: hp("1.6%") }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.6), color: C.textPrimary }}>Session</Text>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={handleEditSessions}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: cw(1.2),
                backgroundColor: C.primary,
                borderRadius: cw(2),
                paddingHorizontal: cw(3),
                paddingVertical: cw(1.8),
              }}
            >
              <PlusIcon size={cw(3.4)} color={C.bg} />
              <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3), color: C.bg }}>Add Session</Text>
            </TouchableOpacity>
          </View>

          {sessions.length === 0 ? (
            <Text style={{ fontFamily: F.body, fontSize: cw(3.1), color: C.textSecondary, marginTop: cw(3) }}>
              No sessions selected yet.
            </Text>
          ) : (
            sessions.map((sItem, i) => (
              <View
                key={`${sItem.date}-${sItem.time}-${i}`}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  backgroundColor: C.surfaceAlt,
                  borderRadius: cw(2.4),
                  paddingHorizontal: cw(3),
                  paddingVertical: cw(2.8),
                  marginTop: cw(2.5),
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: F.body, fontSize: cw(2.8), color: C.textSecondary }}>
                    Session {i + 1}
                  </Text>
                  <Text style={{ fontFamily: F.body, fontSize: cw(3.3), color: C.textPrimary, marginTop: cw(0.6) }}>
                    {formatSessionDate(sItem.date, sItem.time)}
                  </Text>
                </View>
                <TouchableOpacity onPress={handleEditSessions} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <PencilIcon size={cw(4.2)} color={C.primary} />
                </TouchableOpacity>
                <View style={{ width: cw(4) }} />
                <TouchableOpacity
                  onPress={() => handleRemoveSession(i)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <TrashIcon size={cw(4.2)} color={C.error} />
                </TouchableOpacity>
              </View>
            ))
          )}
        </View>

        {params.skipTnc !== "true" && <TncAgreementCard accepted={tncAccepted} onPress={openTnc} />}

        <BookingTncModal visible={tncVisible} onClose={closeTnc} onAccept={handleTncAccept} onDecline={handleTncDecline} />
      </ScrollView>
      </KeyboardAvoidingView>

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
              {isLoyaltyPay ? "Points" : isPackagePay && !isBuyingPackage ? "Package Sessions" : "Online Payment"}
            </Text>
            <Text style={{ fontFamily: F.body, fontSize: cw(2.8), color: C.textSecondary }}>
              {isLoyaltyPay ? `${pointsNeeded.toLocaleString("id-ID")} points. Tax & Service Fee Included` : "QRIS / others payment method. Tax & Service Fee Included"}
            </Text>
          </View>
          <ChevronRightIcon size={cw(4)} color={C.textSecondary} />
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.9}
          disabled={
            processing ||
            buyingPackage ||
            !tncAccepted ||
            (isBuyingPackage ? !selectedTier : sessions.length === 0)
          }
          onPress={handleConfirmPayment}
          style={{
            backgroundColor: C.primary,
            borderRadius: cw(3),
            paddingVertical: cw(4),
            alignItems: "center",
            opacity:
              processing ||
              buyingPackage ||
              !tncAccepted ||
              (isBuyingPackage ? !selectedTier : sessions.length === 0)
                ? 0.5
                : 1,
          }}
        >
          <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(4), color: C.bg }}>
            {processing || buyingPackage ? "Processing..." : isBuyingPackage ? "Buy Package" : "Book Now"}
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
              sessionsCount={isBuyingPackage ? selectedTier ?? 0 : sessions.length}
              isPackagePay={isPackagePay && !isBuyingPackage}
              isLoyaltyPay={isLoyaltyPay}
              serviceCategoryName={serviceCategoryName}
              packageAvailable={packageAvailable}
              subtotal={effectiveSubtotal}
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
              payMode={isBuyingPackage ? (buyWithPoints ? "loyalty" : "online") : payMode}
              onChange={(m) => {
                if (isBuyingPackage && (m === "loyalty" || m === "online")) {
                  // membeli paket: tetap di mode paket, hanya ganti cara bayar (Pakasir vs poin)
                  setBuyWithPoints(m === "loyalty");
                } else {
                  setPayMode(m);
                }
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
            // Pembelian paket tidak membuat booking — hasilnya dilihat di
            // layar Package Sessions, bukan layar hasil booking.
            if (isBuyingPackage) {
              router.replace("/customer/package-sessions");
              return;
            }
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
