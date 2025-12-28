// app/customer/booking/index.tsx
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
    View,
    Text,
    TouchableOpacity,
    Image,
    ScrollView,
    Modal,
    Pressable,
    Alert,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import {
    useLocalSearchParams,
    useRouter,
    useFocusEffect,
} from "expo-router";
import HeaderActions from "@ui/BackChatHeader";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "@lib/supabase";
import { useCustomerLocations } from "@hooks/useCustomerLocations";
import { MidtransWebviewModal } from "@components/modal/MidtransWebviewModal";
import BookingTncModal from "@components/modal/BookingTncModal";

type BookingModeKey = "single" | "couple" | "group" | "corporate";

type Session = {
    date: string;
    time: string;
    status: string,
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

function getInitials(name: string) {
    if (!name) return "User";
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0][0].toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function toDateTime(dateStr: string, timeStr: string): Date {
    if (!dateStr || !timeStr) {
        throw new Error("Invalid date or time value.");
    }

    // Pastikan HH:mm normal
    const hm = timeStr.includes(":") ? timeStr : `${timeStr}:00`;

    // Format: YYYY-MM-DDTHH:mm (local)
    const isoLike = `${dateStr}T${hm}`;

    const d = new Date(isoLike);

    if (isNaN(d.getTime())) {
        throw new Error(`Failed to parse datetime: ${isoLike}`);
    }

    return d;
}

type PackageInfo = {
    id: string;
    session_count: number;
    service_category_id: string | null;
};

// ====== TNC state ======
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

const pricePerSessionFallback = 175000;
const DEFAULT_TAX_RATE = 0.037;
const DEFAULT_SERVICE_FEE = 22000;

const MIN_LEAD_HOURS = 2;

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
        coachId, selectedName, selectedPhone, selectedAddress, isFar,
        serviceCategoryId, serviceCategoryName, serviceDuration,
    } = params;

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

    const [payMode, setPayMode] = useState<"midtrans" | "package" | "loyalty">("midtrans");
    const [packageAvailable, setPackageAvailable] = useState<number | null>(null); // sisa sesi
    const [loyaltyPoints, setLoyaltyPoints] = useState<number | null>(null);
    const [pointsNeeded, setPointsNeeded] = useState(0);

    const [pricePerSession, setPricePerSession] = useState<number>(pricePerSessionFallback);


    // Midtrans modal state
    const [midtransUrl, setMidtransUrl] = useState<string | null>(null);
    const [midtransVisible, setMidtransVisible] = useState(false);
    const [createdBookingId, setCreatedBookingId] = useState<string | null>(null);
    const [currentBookingId, setCurrentBookingId] = useState<string | null>(null);

    const { defaultAddress } = useCustomerLocations();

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
                    // 1. cari customer by customer_id
                    const { data: customer, error: cErr } = await supabase
                        .from("customer")
                        .select("id, customer_id")
                        .eq("customer_id", code)
                        .maybeSingle();

                    if (cErr) {
                        logErrorToServer({
                            error: cErr,
                            tag: "BookingTrainer:loadMemberDetails(error customer)"
                        })
                        continue;
                    }
                    if (!customer) continue;

                    const userId = String(customer.id);

                    // 2. ambil profil
                    const { data: profile, error: pErr } = await supabase
                        .from("profiles")
                        .select("full_name, avatar_url")
                        .eq("id", userId)
                        .maybeSingle();

                    if (pErr) {
                        logErrorToServer({
                            error: pErr,
                            tag: "BookingTrainer:loadMemberDetails(error profile)"
                        });
                    }

                    const name = profile?.full_name || `Customer ${code}`;
                    const initials = getInitials(name);
                    const avatar =
                        profile?.avatar_url ||
                        `https://ui-avatars.com/api/?name=${encodeURIComponent(initials)}`;

                    results.push({
                        customerCode: code,
                        name,
                        avatar,
                    });
                } catch (inner) {
                    logErrorToServer({
                        error: inner,
                        tag: "BookingTrainer:loadMemberDetails(inner)"
                    });
                }
            }

            setMemberDetails(results);
        } catch (e) {
            logErrorToServer({
                error: e,
                tag: "BookingTrainer:loadMemberDetails(fatal)"
            });
            setMemberDetails([]);
        } finally {
            setLoadingMembers(false);
        }
    };

    useEffect(() => {
        const loadPaymentSettings = async () => {
            try {
                const { data, error } = await supabase
                    .from("payment_settings")
                    .select("tax, service_fee")
                    .order("id", { ascending: false })
                    .limit(1)
                    .maybeSingle();

                if (error) {
                    logErrorToServer({
                        error: error,
                        tag: "BookingTrainer:loadPaymentSettings"
                    })
                    return;
                }

                if (data) {
                    // diasumsikan tax disimpan seperti 0.037 (3.7%)
                    if (typeof data.tax === "number") {
                        setTaxRate(data.tax);
                    }
                    if (typeof data.service_fee === "number") {
                        setServiceFee(Number(data.service_fee));
                    }
                }
            } catch (e) {
                logErrorToServer({
                    error: e,
                    tag: "BookingTrainer:loadPaymentSettings(catch)"
                })
            }
        };

        loadPaymentSettings();
    }, []);


    useEffect(() => {
        const initMembers = async () => {
            // mode dari param
            const modeParam = params.mode as BookingModeKey | undefined;
            if (
                modeParam &&
                ["single", "couple", "group", "corporate"].includes(modeParam)
            ) {
                setBookingMode(modeParam);
            }

            // fallback: baca dari AsyncStorage
            try {
                const raw = await AsyncStorage.getItem("booking_members");
                if (raw) {
                    const parsed = JSON.parse(raw);
                    if (
                        parsed.mode &&
                        ["single", "couple", "group", "corporate"].includes(parsed.mode)
                    ) {
                        setBookingMode(parsed.mode);
                    }
                    if (Array.isArray(parsed.memberIds)) {
                        const codes = parsed.memberIds.map((x: any) => String(x));
                        setMemberIds(codes);
                        // 🔥 load detail member berdasarkan customerCode
                        await loadMemberDetails(codes);
                    } else {
                        setMemberDetails([]);
                    }
                } else {
                    setMemberDetails([]);
                }
            } catch (e) {
                logErrorToServer({
                    error: e,
                    tag: "BookingTrainer:load booking_members"
                });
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

                // 1) ambil loyalty points dari customer.points
                const { data: customerRow, error: cErr } = await supabase
                    .from("customer")
                    .select("points")
                    .eq("id", userId)
                    .maybeSingle();

                if (!cErr && customerRow) {
                    setLoyaltyPoints(Number(customerRow.points ?? 0));
                } else {
                    setLoyaltyPoints(null);
                }

                // 2) kalau tidak ada kategori layanan, berarti tidak ada paket yg relevan
                if (!serviceCategoryId) {
                    setPackageInfo(null);
                    setPackageAvailable(null);
                    setMaxSessionsAllowed(3);
                    return;
                }

                // 3) cari paket sesi aktif dan masih ada sisa sesi di view v_customer_package_sessions
                const { data: pkg, error: pErr } = await supabase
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

                if (pErr || !pkg) {
                    // tidak ada paket aktif untuk kategori ini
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

                // sisa sesi paket saat ini
                setPackageAvailable(pkg.remaining_sessions);
                // maksimal sesi yg boleh dipakai booking ini = sisa paket
                setMaxSessionsAllowed(pkg.remaining_sessions);
            } catch (e) {
                logErrorToServer({
                    error: e,
                    tag: "BookingTrainer:loadPackageAndPoints"
                });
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

                const { data: { user }, error } = await supabase.auth.getUser();
                if (error || !user) {
                    logErrorToServer({
                        error: error,
                        tag: "BookingTrainer:loadOwnerCustomerCode"
                    });
                    return;
                }

                const { data, error: cErr } = await supabase
                    .from("customer")
                    .select("customer_id")
                    .eq("id", user.id)
                    .maybeSingle();

                if (cErr) {
                    logErrorToServer({
                        error: cErr,
                        tag: "BookingTrainer:loadOwnerCustomerCode(error fetch customer)"
                    });
                    return;
                }

                if (data?.customer_id) {
                    setOwnerCustomerCode(String(data.customer_id));
                }
            } catch (e) {
                logErrorToServer({
                    error: e,
                    tag: "BookingTrainer:loadOwnerCustomerCode(fatal)"
                });
            } finally {
                setLoadingOwnerCode(false);
            }
        };

        loadOwnerCustomerCode();
    }, []);


    useEffect(() => {
        // Prioritas: param -> fetch
        const init = async () => {
            if (serviceDuration) {
                const m = parseInt(String(serviceDuration), 10);
                if (Number.isFinite(m) && m > 0) { setSelectedServiceDuration(m); return; }
            }
            if (serviceCategoryId) {
                const { data, error } = await supabase
                    .from("service_categories")
                    .select("id, name, session_minutes")
                    .eq("id", serviceCategoryId)
                    .maybeSingle();
                if (!error && data) {
                    setSelectedServiceDuration(Number(data.session_minutes ?? 60));
                } else {
                    setSelectedServiceDuration(60); // fallback aman sesuai schema
                }
            } else {
                setSelectedServiceDuration(60); // fallback
            }
        };
        init();
    }, [serviceCategoryId, serviceDuration]);

    useEffect(() => {
        if (isFar === "true") setShowDistanceModal(true);
    }, [isFar]);


    const participantCount =
        bookingMode === "single" ? 1 : 1 + memberIds.length;

    useEffect(() => {
        if (
            participantCount > 1 &&
            (payMode === "package" || payMode === "loyalty")
        ) {
            setPayMode("midtrans");
        }
    }, [participantCount, payMode]);



    // Load sessions dari AsyncStorage
    const loadSessions = async () => {
        const data = await AsyncStorage.getItem("booking_sessions");
        if (data) {
            const parsed: Session[] = JSON.parse(data);
            setSessions(parsed);
        } else {
            setSessions([]);
        }
    };


    useFocusEffect(
        React.useCallback(() => {
            loadSessions();
        }, [coach?.base_price])
    );

    // Load coach summary
    useEffect(() => {
        (async () => {
            try {
                if (!coachId) {
                    setLoading(false);
                    return;
                }

                setLoading(true);

                const { data: trainer, error: tErr } = await supabase
                    .from("trainer")
                    .select("id, rating")
                    .eq("id", coachId)
                    .maybeSingle();

                if (tErr || !trainer) {
                    logErrorToServer({
                        error: tErr,
                        tag: "BookingTrainer:loadtrainer"
                    })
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
                    (specs || []).filter(
                        (s: any) => s.status === "approved" && s.service_categories
                    ) ?? [];

                const prices = approved
                    .map((s: any) => s.price)
                    .filter((p: any) => typeof p === "number");

                const base_price = prices.length
                    ? Math.min(...prices)
                    : pricePerSessionFallback;

                // 🔥 cari spesialisasi yg cocok dgn serviceCategoryId utk harga per sesi
                let activePrice = base_price;
                if (serviceCategoryId) {
                    const match = approved.find(
                        (s: any) => s.service_categories?.id === serviceCategoryId
                    );
                    if (match?.price && typeof match.price === "number") {
                        activePrice = match.price;
                    }
                }
                setPricePerSession(activePrice);

                const categories = Array.from(
                    new Set(
                        approved.map((s: any) => s.service_categories.name as string)
                    )
                );

                setCoach({
                    id: trainer.id,
                    name: profile?.full_name || "Unknown Coach",
                    avatar_url: profile?.avatar_url ?? null,
                    rating: Number(trainer.rating ?? 0),
                    category_label: categories.join(" • ") || "Personal Coach",
                    base_price,
                });

            } catch (e) {
                logErrorToServer({
                    error: e,
                    tag: "BookingTrainer:loadbooking"
                })
            } finally {
                setLoading(false);
            }
        })();
    }, [coachId]);

    // Recalc subtotal
    useEffect(() => {
        if (!sessions.length) {
            setSubtotal(0);
            setPointsNeeded(0);
            return;
        }

        const perSession = pricePerSession || pricePerSessionFallback;
        const rawSubtotal = sessions.length * perSession * participantCount;
        setSubtotal(rawSubtotal);

        // poin loyalty butuh: jumlah sesi * (price_per_session / 100)
        const pts = Math.floor((sessions.length * perSession) / 100);
        setPointsNeeded(pts);
    }, [sessions, pricePerSession, participantCount]);



    const labelMode = (mode: BookingModeKey) => {
        switch (mode) {
            case "single": return "Single";
            case "couple": return "Couple";
            case "group": return "Group";
            case "corporate": return "Corporate";
            default: return mode;
        }
    };


    const isPackagePay = payMode === "package";
    const isLoyaltyPay = payMode === "loyalty";

    const tax = isPackagePay || isLoyaltyPay ? 0 : Math.round(subtotal * taxRate);
    const serviceFeeApplied = isPackagePay || isLoyaltyPay ? 0 : serviceFee;
    const total = isPackagePay ? 0 : subtotal + tax + serviceFeeApplied;



    const handleAddressPress = () => {
        router.push("/customer/address");
    };

    const handleEditSessions = () => {
        if (!coachId) {
            Alert.alert("Coach belum dipilih");
            return;
        }

        // 🔥 Logic limit sesi:
        // - Midtrans: maks 3 sesi
        // - Paket sesi: maks sisa paket
        // - Lainnya: tanpa limit eksplisit (dibatasi di server)
        let maxForCalendar: number | undefined;

        if (payMode === "midtrans") {
            maxForCalendar = 3;
        } else if (payMode === "package" && packageAvailable && packageAvailable > 0) {
            maxForCalendar = packageAvailable;
        } else {
            maxForCalendar = undefined; // tidak kirim param -> bebas, validasi di backend
        }

        const params: Record<string, string> = {
            trainerId: coachId,
        };

        if (serviceCategoryId) {
            params.serviceCategoryId = String(serviceCategoryId);
        }

        if (selectedServiceDuration) {
            params.serviceDuration = String(selectedServiceDuration);
        }

        if (typeof maxForCalendar === "number") {
            params.maxSessions = String(maxForCalendar);
        }

        router.push({
            pathname: "/customer/booking/calendarsessions",
            params,
        });
    };

    // Utility untuk normalisasi jam "HH:MM"/"AMPM"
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

    // Validasi server-side ringan sebelum create booking
    const validateSessionsOrThrow = async (
        trainer_id: string,
        ss: { date: string; time: string }[]
    ) => {
        const now = new Date();

        // validasi lead time per sesi
        for (const s of ss) {
            const hm = normalizeHM(s.time);
            const [h, m] = hm.split(":").map((n) => parseInt(n, 10));
            const dt = new Date(`${s.date}T00:00:00`);
            dt.setHours(h, m, 0, 0);
            const diffH = (dt.getTime() - now.getTime()) / (1000 * 60 * 60);
            if (diffH < MIN_LEAD_HOURS) {
                throw new Error(
                    `Slot ${s.date} ${hm} kurang dari ${MIN_LEAD_HOURS} jam dari sekarang`
                );
            }
        }

        // 1) Cek konflik booking ─ SESUAI SCHEMA: tidak pakai kolom status
        const { data, error } = await supabase
            .from("bookings")
            .select("id, sessions") // 🟢 HANYA id & sessions
            .eq("trainer_id", trainer_id);

        if (error) throw error;

        const existing: Session[] =
            data?.flatMap((b: any) =>
                Array.isArray(b.sessions) ? b.sessions : []
            ) ?? [];

        const busy = new Set<string>();

        existing.forEach((s) => {
            if (!s?.date || !s?.time) return;
            const st = (s as any).status ?? "upcoming";

            // slot yang sudah dibatalkan diabaikan
            if (st === "cancelled" || st === "cancel_pending") return;

            busy.add(`${s.date}__${normalizeHM(s.time)}`);
        });

        // pakai parameter ss, bukan state global sessions
        for (const s of ss) {
            if (!s.date || !s.time) {
                throw new Error("Tanggal & jam setiap sesi wajib diisi.");
            }

            const slotKey = `${s.date}__${normalizeHM(s.time)}`;

            const dt = toDateTime(s.date, s.time);
            const diffHours = (dt.getTime() - now.getTime()) / (1000 * 60 * 60);
            if (diffHours < MIN_LEAD_HOURS) {
                throw new Error(
                    `Sesi ${s.date} ${s.time} terlalu dekat dengan waktu sekarang.`
                );
            }

            if (busy.has(slotKey)) {
                throw new Error(
                    `Terdapat bentrok jadwal di ${s.date} ${normalizeHM(s.time)}.`
                );
            }
        }

        // ... bagian cek availability (trainer_availability) biarkan seperti sudah kamu tulis,
        // tidak perlu menyentuh kolom status booking di schema
    };



    const handleClearSessions = async () => {
        await AsyncStorage.removeItem("booking_sessions");
        setSessions([]);
    };

    // ========== KONFIRMASI & MIDTRANS ==========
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
            await handleConfirmPaymentWithPoints();
        } else {
            await handleConfirmPaymentWithMidtrans();
        }
    };



    const handleConfirmPaymentWithMidtrans = async () => {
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
                ? {
                    name: selectedName,
                    phone: selectedPhone,
                    address: selectedAddress,
                }
                : defaultAddress
                    ? {
                        name: defaultAddress.raw.label,
                        phone: defaultAddress.raw.phone,
                        address: defaultAddress.raw.address,
                    }
                    : null;

            if (!bookingAddress) {
                Alert.alert(
                    "Alamat belum dipilih",
                    "Silakan pilih atau isi alamat terlebih dahulu."
                );
                return;
            }

            setProcessing(true);

            const {
                data: { user },
                error: userErr,
            } = await supabase.auth.getUser();

            if (userErr || !user) {
                logErrorToServer({
                    error: userErr,
                    tag: "BookingTrainer:handleConfirmPayment(select user)"
                })
                Alert.alert("Error", "Gagal memuat akun, silakan login ulang.");
                setProcessing(false);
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
                logErrorToServer({
                    error: bErr,
                    tag: "BookingTrainer:handleConfirmPayment(insert)"
                })
                Alert.alert("Error", "Gagal membuat booking.");
                setProcessing(false);
                return;
            }

            setCreatedBookingId(booking.id);

            // 3. Non-COD → invoke Edge Function Midtrans
            const { data: mid, error: midErr } = await supabase.functions.invoke(
                "create-midtrans-transaction",
                {
                    body: {
                        booking_id: booking.id,
                        amount: total,               // backward comp
                        subtotal, tax, service_fee: serviceFeeApplied, total,  // NEW: kirim komponen biaya
                        customer: {
                            id: user.id,
                            name: bookingAddress.name,
                            phone: bookingAddress.phone,
                            email: user.email ?? undefined,
                        },
                    },
                }
            );

            if (midErr || !mid?.redirect_url) {
                logErrorToServer({
                    error: midErr,
                    tag: "BookingTrainer:handleConfirmPayment(midtransError)"
                })
                Alert.alert(
                    "Error",
                    "Gagal memulai pembayaran. Silakan coba metode lain."
                );
                setProcessing(false);
                return;
            }
            setCurrentBookingId(booking.id);
            setMidtransUrl(mid.redirect_url);
            setMidtransVisible(true);
            setProcessing(false);
            // jangan clear sessions dulu, clear setelah finish
        } catch (e) {
            logErrorToServer({
                error: e,
                tag: "BookingTrainer:handleConfirmPayment"
            })
            Alert.alert("Error", "Terjadi kesalahan saat membuat pembayaran.");
            setProcessing(false);
        }
    }

    const handleConfirmPaymentWithPoints = async () => {
        try {
            if (!sessions.length) {
                Alert.alert("Jadwal kosong", "Tambahkan minimal 1 sesi terlebih dahulu.");
                return;
            }
            if (bookingMode !== "single" || participantCount > 1) {
                Alert.alert(
                    "Tidak bisa pakai poin",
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
            if (!sessions.length) {
                Alert.alert("Jadwal kosong", "Tambahkan minimal 1 sesi terlebih dahulu.");
                return;
            }

            // ==== cabang per mode ====
            if (payMode === "package") {
                // wajib punya paket dan sisa sesi cukup
                if (!packageInfo || packageAvailable === null || packageAvailable <= 0) {
                    Alert.alert(
                        "Paket tidak ditemukan",
                        "Kamu belum punya paket aktif atau sisa sesi habis."
                    );
                    return;
                }
                if (sessions.length > packageAvailable) {
                    Alert.alert(
                        "Melebihi kuota paket",
                        `Kamu hanya boleh memilih maksimal ${packageAvailable} sesi dari paket ini.`
                    );
                    return;
                }
            } else if (payMode === "loyalty") {
                // loyalty nanti dipakai kalau sudah diaktifkan lagi
                if (pointsNeeded <= 0) {
                    Alert.alert("Error", "Perhitungan poin salah, coba lagi.");
                    return;
                }

                const { data: auth } = await supabase.auth.getUser();
                const userId = auth?.user?.id;
                if (!userId) {
                    Alert.alert("Error", "Gagal memuat akun, silakan login ulang.");
                    return;
                }

                const { data: cust, error: cErr } = await supabase
                    .from("customer")
                    .select("points")
                    .eq("id", userId)
                    .maybeSingle();

                if (cErr || !cust) {
                    Alert.alert("Error", "Gagal memuat data poin.");
                    return;
                }

                const currentPoints = Number(cust.points ?? 0);
                if (currentPoints < pointsNeeded) {
                    Alert.alert(
                        "Poin tidak cukup",
                        `Poin kamu hanya ${currentPoints.toLocaleString(
                            "id-ID"
                        )}, butuh ${pointsNeeded.toLocaleString(
                            "id-ID"
                        )} poin untuk membayar full dengan poin.`
                    );
                    return;
                }
            } else {
                // fallback protect
                return;
            }

            // validasi slot ke server
            await validateSessionsOrThrow(coachId, sessions);

            const bookingAddress = selectedAddress
                ? {
                    name: selectedName,
                    phone: selectedPhone,
                    address: selectedAddress,
                }
                : defaultAddress
                    ? {
                        name: defaultAddress.raw.label,
                        phone: defaultAddress.raw.phone,
                        address: defaultAddress.raw.address,
                    }
                    : null;

            if (!bookingAddress) {
                Alert.alert(
                    "Alamat belum dipilih",
                    "Silakan pilih atau isi alamat terlebih dahulu."
                );
                return;
            }

            setProcessing(true);

            const {
                data: { user },
                error: userErr,
            } = await supabase.auth.getUser();

            if (userErr || !user) {
                Alert.alert("Error", "Gagal memuat akun, silakan login ulang.");
                setProcessing(false);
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
            const sessionsPayload = sessions.map((s) => ({
                ...s,
                status: s.status ?? "upcoming",
            }));
            // 1) buat booking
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

            // 2) panggil edge function -> akan memanggil RPC pay_booking_with_points_or_package
            const { data: fnRes, error: fnErr } = await supabase.functions.invoke(
                "book_with_points_or_package",
                {
                    body: {
                        booking_id: booking.id,
                        mode: payMode === "package" ? "package" : "loyalty",
                    },
                }
            );

            if (fnErr || !fnRes?.ok) {
                logErrorToServer({
                    error: fnErr ?? fnRes,
                    tag: "BookingTrainer:book_with_points_or_package",
                });
                Alert.alert(
                    "Error",
                    fnRes?.error || "Gagal memproses pembayaran dengan paket/poin."
                );
                setProcessing(false);
                return;
            }

            await AsyncStorage.removeItem("booking_sessions");
            await AsyncStorage.removeItem("booking_members");

            router.replace({
                pathname: "/customer/booking/result",
                params: { bookingId: booking.id },
            });
        } catch (e: any) {
            logErrorToServer({
                error: e,
                tag: "BookingTrainer:handleConfirmPaymentWithPoints(book_with_points_or_package)",
            });
            Alert.alert(
                "Error",
                e?.message || "Terjadi kesalahan saat pembayaran dengan paket/poin."
            );
        } finally {
            setProcessing(false);
        }
    };


    const canUsePackage =
        bookingMode === "single" &&
        participantCount === 1 &&
        packageAvailable !== null &&
        packageAvailable > 0;
    const canUseLoyalty = false; // sementara dinonaktifkan sesuai permintaan

    // ====== TNC (Terms & Conditions) state ======
    const [tncAccepted, setTncAccepted] = useState(false);
    const [tncVisible, setTncVisible] = useState(false);
    const [tncAtBottom, setTncAtBottom] = useState(false);

    const tncScrollRef = useRef<ScrollView>(null);

    const openTnc = () => {
        setTncVisible(true);
        setTncAtBottom(false);
    };

    const closeTnc = () => {
        setTncVisible(false);
    };

    const handleTncDecline = () => {
        setTncAccepted(false);
        setTncVisible(false);
    };

    const handleTncAccept = () => {
        setTncAccepted(true);
        setTncVisible(false);
    };

    const onTncScroll = (e: any) => {
        const { layoutMeasurement, contentOffset, contentSize } = e.nativeEvent;
        const paddingToBottom = 24;
        const isEndReached =
            layoutMeasurement.height + contentOffset.y >= contentSize.height - paddingToBottom;

        if (isEndReached) setTncAtBottom(true);
    };

    // reset scroll ke atas setiap modal dibuka
    useEffect(() => {
        if (!tncVisible) return;
        requestAnimationFrame(() => {
            try {
                tncScrollRef.current?.scrollTo({ y: 0, animated: false });
            } catch { }
        });
    }, [tncVisible]);

    return (
        <LinearGradient
            colors={["#000000", "#1C1B1B", "#0D0D0D"]}
            style={{ flex: 1 }}
        >
            <HeaderActions
                backTo={"back"}
                showChatDot={true}
                onPressChat={() => router.push("/customer/message/TrainerChatList")}
            />

            <Text className="text-[#E7CA66] text-2xl font-semibold text-center pt-20 mb-4">
                Checkout
            </Text>

            <ScrollView
                showsVerticalScrollIndicator={false}
                className="px-6 mb-10 pt-3"
            >
                {/* ADDRESS CARD */}
                <TouchableOpacity
                    onPress={handleAddressPress}
                    activeOpacity={0.8}
                    className="bg-[#1B1B1B] rounded-2xl px-4 py-4 mb-4 border border-[#2C2C2C]"
                >
                    <View className="flex-row items-center justify-between">
                        <View className="flex-1 pr-3">
                            <Text className="text-white text-base font-semibold">
                                {selectedName ||
                                    defaultAddress?.raw.label ||
                                    "Pilih alamat"}
                            </Text>
                            <Text className="text-gray-400 text-sm">
                                {selectedPhone ||
                                    defaultAddress?.raw.phone ||
                                    "+62"}
                            </Text>
                            <Text className="text-gray-400 text-sm w-[90%]">
                                {selectedAddress ||
                                    defaultAddress?.raw.address ||
                                    "Belum ada alamat, tap untuk pilih."}
                            </Text>
                            {isFar === "true" && (
                                <View className="bg-[#C79B44]/20 mt-2 p-2 rounded-xl border border-[#E7CA66]/40">
                                    <Text className="text-[#E7CA66] text-xs text-center">
                                        ⚠️ Lokasi cukup jauh, mungkin dikenakan biaya tambahan.
                                    </Text>
                                </View>
                            )}
                        </View>
                        <Ionicons name="chevron-forward" size={22} color="#E7CA66" />
                    </View>
                </TouchableOpacity>

                {/* COACH CARD */}
                <View className="bg-[#1B1B1B] rounded-2xl p-4 mb-4 border border-[#2C2C2C] flex-row items-center">
                    <Image
                        source={{
                            uri:
                                coach?.avatar_url ||
                                "https://ui-avatars.com/api/?name=" +
                                encodeURIComponent(coach?.name || "Coach"),
                        }}
                        className="w-16 h-16 rounded-full bg-[#222]"
                    />
                    <View className="ml-4 flex-1">
                        <Text className="text-white font-semibold text-base">
                            {coach?.name || "Coach"}
                        </Text>
                        <Text className="text-gray-400 text-sm">
                            {coach?.category_label || "Personal Coach"}
                        </Text>
                        {(serviceCategoryName || selectedServiceDuration) && (
                            <View className="flex-row gap-2 mt-1">
                                {serviceCategoryName ? (
                                    <View className="px-2 py-1 rounded-full bg-[#E7CA66]/15 border border-[#E7CA66]/30">
                                        <Text className="text-[#E7CA66] text-[10px] font-semibold">{serviceCategoryName}</Text>
                                    </View>
                                ) : null}
                                {selectedServiceDuration ? (
                                    <View className="px-2 py-1 rounded-full bg-[#E7CA66]">
                                        <Text className="text-black text-[10px] font-semibold">⏱ {selectedServiceDuration} m</Text>
                                    </View>
                                ) : null}
                            </View>
                        )}

                        <View className="flex-row items-center mt-1">
                            <Ionicons name="star" size={14} color="#E7CA66" />
                            <Text className="text-[#E7CA66] text-sm ml-1">
                                {coach ? coach.rating.toFixed(1) : "-"}
                            </Text>
                        </View>
                    </View>
                    <Text className="text-[#E7CA66] font-semibold text-lg">
                        Rp{" "}
                        {(coach?.base_price || pricePerSessionFallback).toLocaleString(
                            "id-ID"
                        )}
                    </Text>
                </View>

                {/* DETAIL BOOKING */}
                <View className="bg-[#1B1B1B] rounded-2xl p-4 mb-4 border border-[#2C2C2C]">
                    <View className="flex-row justify-between items-center mb-2">
                        <Text className="text-[#E7CA66] font-semibold">
                            Informasi Detail
                        </Text>
                        {sessions.length > 0 && (
                            <TouchableOpacity onPress={handleClearSessions}>
                                <Text className="text-red-400 text-xs">Hapus Semua</Text>
                            </TouchableOpacity>
                        )}
                    </View>

                    <Text className="text-gray-300 text-sm mb-1">
                        Pesanan: Jasa Coach
                    </Text>

                    <Text className="text-gray-300 text-sm mb-2">
                        Tipe Booking: {labelMode(bookingMode)} ({participantCount} orang)
                    </Text>

                    {bookingMode !== "single" && (
                        <View className="bg-[#151515] rounded-xl p-3 mb-3 border border-[#E7CA66]/20">
                            <View className="flex-row justify-between items-center mb-2">
                                <View>
                                    <Text className="text-gray-200 text-xs font-semibold">
                                        Peserta Booking
                                    </Text>
                                    <Text className="text-gray-400 text-[11px]">
                                        Termasuk kamu sebagai owner
                                    </Text>
                                </View>
                                <View className="px-2 py-1 rounded-full bg-[#2A2A2A] border border-[#444]">
                                    <Text className="text-gray-200 text-[10px]">
                                        {participantCount} orang
                                    </Text>
                                </View>
                            </View>

                            {/* Owner */}
                            <View className="flex-row items-center py-2 px-2 rounded-lg bg-[#1F1F1F] mb-2 border border-[#2A2A2A]">
                                <View className="w-8 h-8 rounded-full bg-[#E7CA66]/20 items-center justify-center mr-3">
                                    <Ionicons name="person" size={16} color="#E7CA66" />
                                </View>
                                <View className="flex-1">
                                    <Text className="text-white text-xs font-semibold">
                                        Kamu (Owner)
                                    </Text>
                                    <Text className="text-gray-400 text-[11px]">
                                        {loadingOwnerCode
                                            ? "ID Customer: ..."
                                            : `ID Customer: ${ownerCustomerCode ?? "-"}`}
                                    </Text>
                                </View>
                            </View>


                            {/* Members tambahan */}
                            {loadingMembers ? (
                                <Text className="text-gray-400 text-[11px] mt-1">
                                    Memuat data peserta...
                                </Text>
                            ) : memberDetails.length > 0 ? (
                                memberDetails.map((m) => (
                                    <View
                                        key={m.customerCode}
                                        className="flex-row items-center py-2 px-2 rounded-lg bg-[#1F1F1F] mb-2 border border-[#2A2A2A]"
                                    >
                                        <Image
                                            source={{ uri: m.avatar }}
                                            className="w-8 h-8 rounded-full mr-3 bg-[#333]"
                                        />
                                        <View className="flex-1">
                                            <Text className="text-white text-xs font-semibold">
                                                {m.name}
                                            </Text>
                                            <Text className="text-[#E7CA66] text-[11px]">
                                                ID Customer: {m.customerCode}
                                            </Text>
                                        </View>
                                    </View>
                                ))
                            ) : (
                                <Text className="text-gray-400 text-[11px] mt-1">
                                    Belum ada anggota tambahan.
                                </Text>
                            )}
                        </View>
                    )}

                    {/* Kalau ada paket tapi booking pakai member, kasih info aja */}
                    {packageInfo && bookingMode !== "single" && (
                        <View className="mb-3 p-3 rounded-2xl bg-[#151515] border border-[#E7CA66]/20">
                            <Text className="text-[#E7CA66] text-sm font-semibold">
                                Paket tidak bisa dipakai untuk booking dengan anggota
                            </Text>
                            <Text className="text-gray-400 text-xs mt-1">
                                Untuk sekarang, pembayaran pakai poin hanya tersedia untuk booking single
                                (tanpa member tambahan).
                            </Text>
                        </View>
                    )}


                    {sessions.length > 0 ? (
                        <>
                            <Text className="text-gray-300 text-sm mb-2">
                                Sesi: {sessions.length} kali
                            </Text>
                            {sessions.map((s, i) => (
                                <TouchableOpacity
                                    key={i}
                                    onPress={handleEditSessions}
                                    className="flex-row justify-between items-center bg-[#1B1B1B]/60 p-2 rounded-lg mb-1 border border-[#E7CA66]/20"
                                >
                                    <Text className="text-gray-400 text-xs">
                                        {s.date} — {s.time}
                                    </Text>
                                    <Ionicons
                                        name="create-outline"
                                        size={14}
                                        color="#E7CA66"
                                    />
                                </TouchableOpacity>
                            ))}
                            <TouchableOpacity
                                onPress={handleEditSessions}
                                className="mt-2"
                            >
                                <Text className="text-[#E7CA66] text-sm">
                                    ✚ Tambah atau Edit Sesi
                                </Text>
                            </TouchableOpacity>
                        </>
                    ) : (
                        <TouchableOpacity onPress={handleEditSessions}>
                            <Text className="text-[#E7CA66] text-sm mt-1">
                                Tambahkan sesi & jadwal →
                            </Text>
                        </TouchableOpacity>
                    )}
                </View>

                {/* RINGKASAN */}
                {/* RINGKASAN */}
                <View className="bg-[#1B1B1B] rounded-2xl p-4 border border-[#2C2C2C] mb-6">
                    <Text className="text-gray-300 text-sm mb-2">
                        Sesi: {sessions.length} kali
                    </Text>

                    {/* BADGE INFO PEMBAYARAN */}
                    {isPackagePay && packageInfo && (
                        <View className="self-start mb-2 px-2 py-1 rounded-full bg-[#E7CA66]/15 border border-[#E7CA66]/40">
                            <Text className="text-[#E7CA66] text-[10px] font-semibold">
                                Sesi ini mengurangi paket{" "}
                                {serviceCategoryName || "latihan"} · {sessions.length} sesi
                            </Text>
                        </View>
                    )}

                    {isLoyaltyPay && pointsNeeded > 0 && (
                        <View className="self-start mb-2 px-2 py-1 rounded-full bg-[#E7CA66]/15 border border-[#E7CA66]/40">
                            <Text className="text-[#E7CA66] text-[10px] font-semibold">
                                Dibayar full pakai poin loyalty {pointsNeeded.toLocaleString("id-ID")}
                            </Text>
                        </View>
                    )}

                    {/* MODE PAKET: tidak ada rincian uang, hanya info paket */}
                    {isPackagePay ? (
                        <>
                            <Text className="text-gray-400 text-xs mb-1">
                                Booking ini dibayar penuh menggunakan paket sesi yang sudah kamu beli.
                            </Text>
                            <Text className="text-gray-300 text-xs">
                                {sessions.length} sesi akan dipotong dari paket kategori{" "}
                                {serviceCategoryName || "-"}.
                            </Text>
                            {typeof packageAvailable === "number" && sessions.length > 0 && (
                                <Text className="text-gray-400 text-[11px] mt-1">
                                    Perkiraan sisa paket setelah booking ini:{" "}
                                    {Math.max(packageAvailable - sessions.length, 0)} sesi.
                                </Text>
                            )}
                        </>
                    ) : (
                        <>
                            {/* MODE MIDTRANS / LOYALTY: tampilkan rincian uang */}
                            <View className="flex-row justify-between mb-1">
                                <Text className="text-gray-400">Subtotal</Text>
                                <Text className="text-white">
                                    Rp {subtotal.toLocaleString("id-ID")}
                                </Text>
                            </View>
                            <View className="flex-row justify-between mb-1">
                                <Text className="text-gray-400">
                                    Tax ({(taxRate).toFixed(1)}%)
                                </Text>
                                <Text className="text-white">
                                    Rp {tax.toLocaleString("id-ID")}
                                </Text>
                            </View>

                            <View className="flex-row justify-between mb-3">
                                <Text className="text-gray-400">Service Fee</Text>
                                <Text className="text-white">
                                    Rp {serviceFeeApplied.toLocaleString("id-ID")}
                                </Text>
                            </View>
                            <View className="flex-row justify-between border-t border-[#2C2C2C] pt-3">
                                <Text className="text-[#E7CA66] font-semibold text-base">
                                    Total{" "}
                                    {isLoyaltyPay ? "(dibayar dengan poin loyalty)" : ""}
                                </Text>
                                <Text className="text-[#E7CA66] font-semibold text-base">
                                    Rp {total.toLocaleString("id-ID")}
                                </Text>
                            </View>

                            {isLoyaltyPay && pointsNeeded > 0 && (
                                <Text className="text-gray-400 text-[11px] mt-1">
                                    Poin yang akan dipotong:{" "}
                                    {pointsNeeded.toLocaleString("id-ID")} poin.
                                </Text>
                            )}
                        </>
                    )}
                </View>


                {/* PILIH METODE PEMBAYARAN */}
                <View className="bg-[#1B1B1B] rounded-2xl p-4 border border-[#2C2C2C] mb-6">
                    <Text className="text-[#E7CA66] font-semibold mb-2">
                        Metode Pembayaran
                    </Text>

                    {/* Midtrans (default) */}
                    <TouchableOpacity
                        onPress={() => setPayMode("midtrans")}
                        className={`flex-row items-center justify-between mb-3 p-3 rounded-xl border ${payMode === "midtrans"
                            ? "border-[#E7CA66] bg-[#E7CA66]/10"
                            : "border-[#2C2C2C]"
                            }`}
                    >
                        <View>
                            <Text className="text-white font-semibold text-sm">
                                Bayar Online (Midtrans)
                            </Text>
                            <Text className="text-gray-400 text-xs mt-1">
                                Bisa pakai VA, QRIS, e-wallet, dll. Ada pajak & service fee.
                            </Text>
                        </View>
                        <View
                            className={`w-5 h-5 rounded-full border items-center justify-center ${payMode === "midtrans"
                                ? "border-[#E7CA66]"
                                : "border-gray-500"
                                }`}
                        >
                            {payMode === "midtrans" && (
                                <View className="w-3 h-3 rounded-full bg-[#E7CA66]" />
                            )}
                        </View>
                    </TouchableOpacity>

                    {/* Bayar dengan Paket (jika ada) */}
                    <TouchableOpacity
                        disabled={!canUsePackage}
                        onPress={() => setPayMode("package")}
                        className={`flex-row items-center justify-between mb-3 p-3 rounded-xl border ${payMode === "package"
                            ? "border-[#E7CA66] bg-[#E7CA66]/10"
                            : "border-[#2C2C2C]"
                            } ${!canUsePackage ? "opacity-40" : ""}`}
                    >
                        <View>
                            <Text className="text-white font-semibold text-sm">
                                Bayar dengan Paket Sesi
                            </Text>
                            <Text className="text-gray-400 text-xs mt-1">
                                Sisa paket kategori ini: {packageAvailable ?? 0} sesi.
                            </Text>

                            {packageAvailable !== null && sessions.length > 0 && (
                                <Text className="text-gray-500 text-[11px] mt-1">
                                    Booking ini butuh {sessions.length} sesi.
                                </Text>
                            )}

                            {/* 🔥 Helper text ketika belum pilih sesi */}
                            {sessions.length === 0 && (
                                <Text className="text-gray-500 text-[11px] mt-1">
                                    ⚠️ Silakan pilih jadwal dulu sebelum konfirmasi pembayaran.
                                </Text>
                            )}
                        </View>

                        <View
                            className={`w-5 h-5 rounded-full border items-center justify-center ${payMode === "package" ? "border-[#E7CA66]" : "border-gray-500"
                                }`}
                        >
                            {payMode === "package" && (
                                <View className="w-3 h-3 rounded-full bg-[#E7CA66]" />
                            )}
                        </View>
                    </TouchableOpacity>


                    {/* Bayar pakai Poin Loyalty */}
                    <TouchableOpacity
                        disabled={!canUseLoyalty}
                        onPress={() => {
                            /* sementara tidak bisa dipakai */
                        }}
                        className={`flex-row items-center justify-between p-3 rounded-xl border ${payMode === "loyalty"
                            ? "border-[#E7CA66] bg-[#E7CA66]/10"
                            : "border-[#2C2C2C]"
                            } ${!canUseLoyalty ? "opacity-40" : ""}`}
                    >
                        <View>
                            <Text className="text-white font-semibold text-sm">
                                Bayar pakai Poin Loyalty
                            </Text>
                            <Text className="text-gray-400 text-xs mt-1">
                                (Akan hadir segera — untuk sekarang belum bisa dipakai)
                            </Text>
                            <Text className="text-gray-500 text-[11px] mt-1">
                                Poin kamu: {loyaltyPoints ?? 0} · Butuh: {pointsNeeded ?? 0} poin.
                            </Text>
                        </View>
                        <View
                            className={`w-5 h-5 rounded-full border items-center justify-center ${payMode === "loyalty" ? "border-[#E7CA66]" : "border-gray-500"
                                }`}
                        >
                            {payMode === "loyalty" && (
                                <View className="w-3 h-3 rounded-full bg-[#E7CA66]" />
                            )}
                        </View>
                    </TouchableOpacity>

                </View>

                {/* TNC AGREEMENT */}
                {/* TNC AGREEMENT */}
                <View className="bg-[#1B1B1B] rounded-2xl p-4 border border-[#2C2C2C] mb-4">
                    <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={openTnc}
                        className="flex-row items-center"
                    >
                        <View className="mr-3">
                            <Ionicons
                                name={tncAccepted ? "checkbox" : "square-outline"}
                                size={24}
                                color={tncAccepted ? "#E7CA66" : "#9CA3AF"}
                            />
                        </View>

                        <View className="flex-1">
                            <Text className="text-white font-semibold text-sm">
                                Saya menyetujui Terms & Conditions Booking
                            </Text>
                            <Text className="text-gray-400 text-[11px] mt-0.5">
                                Tap untuk membaca T&C (wajib scroll sampai bawah untuk Accept).
                            </Text>
                        </View>

                        <Ionicons name="chevron-forward" size={18} color="#E7CA66" />
                    </TouchableOpacity>

                    {!tncAccepted && (
                        <View className="mt-3 p-3 rounded-xl border border-[#E7CA66]/25 bg-[#E7CA66]/10">
                            <Text className="text-white/80 text-[11px] leading-4">
                                Persetujuan T&C wajib sebelum kamu bisa melakukan{" "}
                                <Text className="text-[#E7CA66] font-bold">Confirm Payment</Text>.
                            </Text>
                        </View>
                    )}
                </View>
                <BookingTncModal
                    visible={tncVisible}
                    onClose={closeTnc}
                    onAccept={handleTncAccept}
                    onDecline={handleTncDecline}
                />


                {/* BUTTON CONFIRM */}
                <TouchableOpacity
                    activeOpacity={0.9}
                    disabled={processing || !tncAccepted}
                    onPress={handleConfirmPayment}
                    className={`flex-1 rounded-full overflow-hidden mb-8 ${processing || !tncAccepted ? "opacity-60" : ""
                        }`}
                >

                    <LinearGradient
                        colors={["#E7CA66", "#C79B44", "#B8860B"]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                    >
                        <View className="py-4 items-center">
                            <Text className="text-black font-semibold text-base">
                                {processing ? "Processing..." : "Confirm Payment"}
                            </Text>
                        </View>
                    </LinearGradient>
                </TouchableOpacity>
            </ScrollView>

            {/* Distance Modal */}
            <Modal visible={showDistanceModal} transparent animationType="fade">
                <View className="flex-1 items-center justify-center bg-black/70 px-5">
                    <View className="bg-[#1C1C1C] rounded-2xl p-6 border border-[#E7CA66]/30 w-full">
                        <Text className="text-[#E7CA66] text-lg font-semibold text-center mb-3">
                            Remote Location
                        </Text>
                        <Text className="text-gray-300 text-center mb-5">
                            Lokasi yang kamu pilih cukup jauh, mungkin ada biaya tambahan.
                        </Text>
                        <TouchableOpacity
                            onPress={() => setShowDistanceModal(false)}
                            className="bg-[#E7CA66] rounded-full py-2"
                        >
                            <Text className="text-black font-semibold text-center">
                                Mengerti
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>

            {/* Midtrans WebView Modal */}
            {currentBookingId && (
                <MidtransWebviewModal
                    visible={midtransVisible}
                    redirectUrl={midtransUrl}
                    bookingId={currentBookingId}
                    onFinish={async (bookingId) => {
                        setMidtransVisible(false);
                        setMidtransUrl(null);
                        // hapus sesi lokal
                        await AsyncStorage.removeItem("booking_sessions");
                        await AsyncStorage.removeItem("booking_members");
                        // ke halaman result, status dibaca dari DB (yang diupdate webhook)
                        router.replace({
                            pathname: "/customer/booking/result",
                            params: { bookingId },
                        });
                    }}
                    onClose={() => {
                        // treat sama seperti selesai: user mungkin udah bayar, mungkin belum.
                        // Kita tetap arahkan ke result supaya dia bisa lihat status / refresh.
                        if (currentBookingId) {
                            setMidtransVisible(false);
                            setMidtransUrl(null);
                            router.replace({
                                pathname: "/customer/booking/result",
                                params: { bookingId: currentBookingId },
                            });
                        } else {
                            setMidtransVisible(false);
                            setMidtransUrl(null);
                        }
                    }}
                />
            )}

        </LinearGradient>
    );
};

export default BookingTrainer;