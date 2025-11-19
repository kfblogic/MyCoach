// app/customer/booking/index.tsx
import React, { useEffect, useMemo, useState } from "react";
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

type BookingModeKey = "single" | "couple" | "group" | "corporate";

type Session = {
    date: string;
    time: string;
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

const pricePerSessionFallback = 175000;
const taxRate = 0.037;
const serviceFee = 22000;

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
    const [processing, setProcessing] = useState(false);
    const [selectedServiceDuration, setSelectedServiceDuration] = useState<number | null>(null);

    const [bookingMode, setBookingMode] = useState<BookingModeKey>("single");
    const [memberIds, setMemberIds] = useState<string[]>([]);

    const [memberDetails, setMemberDetails] = useState<MemberPreview[]>([]);
    const [loadingMembers, setLoadingMembers] = useState(false);

    const [ownerCustomerCode, setOwnerCustomerCode] = useState<string | null>(null);
    const [loadingOwnerCode, setLoadingOwnerCode] = useState(false);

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
                        console.log("loadMemberDetails: error customer", cErr);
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
                        console.log("loadMemberDetails: error profile", pErr);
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
                    console.log("loadMemberDetails inner error", inner);
                }
            }

            setMemberDetails(results);
        } catch (e) {
            console.log("loadMemberDetails fatal", e);
            setMemberDetails([]);
        } finally {
            setLoadingMembers(false);
        }
    };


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
                console.log("Failed load booking_members", e);
                setMemberDetails([]);
            }
        };

        initMembers();
    }, [params.mode]);

    useEffect(() => {
        const loadOwnerCustomerCode = async () => {
            try {
                setLoadingOwnerCode(true);

                const { data: { user }, error } = await supabase.auth.getUser();
                if (error || !user) {
                    console.log("loadOwnerCustomerCode: no user / error", error);
                    return;
                }

                const { data, error: cErr } = await supabase
                    .from("customer")
                    .select("customer_id")
                    .eq("id", user.id)
                    .maybeSingle();

                if (cErr) {
                    console.log("loadOwnerCustomerCode: error fetch customer", cErr);
                    return;
                }

                if (data?.customer_id) {
                    setOwnerCustomerCode(String(data.customer_id));
                }
            } catch (e) {
                console.log("loadOwnerCustomerCode fatal", e);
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
            return;
        }
        const pricePerSession = coach?.base_price || pricePerSessionFallback;
        setSubtotal(sessions.length * pricePerSession * participantCount);
    }, [sessions, coach?.base_price, participantCount]);


    const labelMode = (mode: BookingModeKey) => {
        switch (mode) {
            case "single": return "Single";
            case "couple": return "Couple";
            case "group": return "Group";
            case "corporate": return "Corporate";
            default: return mode;
        }
    };


    const tax = Math.round(subtotal * taxRate);
    const total = subtotal + tax + serviceFee;

    const handleAddressPress = () => {
        router.push("/customer/address");
    };

    const handleEditSessions = () => {
        if (!coachId) { Alert.alert("Coach belum dipilih"); return; }
        router.push({
            pathname: "/customer/booking/calendarsessions",
            params: {
                trainerId: coachId,
                ...(serviceCategoryId ? { serviceCategoryId } : {}),
                ...(selectedServiceDuration ? { serviceDuration: String(selectedServiceDuration) } : {}),
            },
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

        // 1) Cek konflik booking
        const { data: bookings, error } = await supabase
            .from("bookings")
            .select("id, sessions, status")
            .eq("trainer_id", trainer_id)
            .in("status", ["paid", "pending_payment", "cod_pending", "ongoing"]);
        if (error) throw error;

        const busy = new Map<string, Set<string>>();
        (bookings || []).forEach((b: any) => {
            (Array.isArray(b.sessions) ? b.sessions : []).forEach((x: any) => {
                const d = String(x.date);
                const hm = normalizeHM(String(x.time || ""));
                if (!d || !hm) return;
                if (!busy.has(d)) busy.set(d, new Set());
                busy.get(d)!.add(hm);
            });
        });

        for (const s of ss) {
            const d = s.date;
            const hm = normalizeHM(s.time);
            if (busy.get(d)?.has(hm)) throw new Error(`Slot ${d} ${hm} sudah terpakai`);
        }

        // 2) Ambil availability (TANPA duration_minutes)
        const { data: avs, error: aerr } = await supabase
            .from("trainer_availability")
            .select("days, start_time, end_time, service_category_id")
            .eq("trainer_id", trainer_id);
        if (aerr) throw aerr;

        // 3) Ambil session_minutes per kategori yang muncul di availability
        const scIds = Array.from(
            new Set(
                (avs || [])
                    .map((r: any) => r.service_category_id)
                    .filter(Boolean)
            )
        ) as string[];

        const scMinutesMap = new Map<string, number>();
        if (scIds.length) {
            const { data: scRows, error: scErr } = await supabase
                .from("service_categories")
                .select("id, session_minutes")
                .in("id", scIds);
            if (scErr) throw scErr;
            (scRows || []).forEach((sc: any) => {
                const mins = Number(sc.session_minutes ?? NaN);
                if (Number.isFinite(mins) && mins > 0) scMinutesMap.set(sc.id, mins);
            });
        }

        // helpers waktu
        const dayOfWeek = (iso: string) => {
            const js = new Date(iso + "T00:00:00").getDay();
            return js === 0 ? 7 : js;
        };
        const parseHM = (s: string) => {
            const [h, m] = s.split(":");
            return { h: parseInt(h || "0", 10), m: parseInt((m || "0").slice(0, 2), 10) };
        };
        const cmpHM = (a: string, b: string) => {
            const A = parseHM(a), B = parseHM(b);
            return A.h !== B.h ? A.h - B.h : A.m - B.m;
        };
        const addMin = (hm: string, mnt: number) => {
            const { h, m } = parseHM(hm);
            const d = new Date();
            d.setHours(h, m, 0, 0);
            d.setMinutes(d.getMinutes() + mnt);
            return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
        };

        // fallback step: pakai param kategori (sudah diambil pada screen) atau 60
        const stepFallback = selectedServiceDuration ?? 60;

        // ambil step per-window dari kategori terkait; jika tidak ada, pakai fallback
        const slotMinFor = (row: any) => {
            const scId = row?.service_category_id as string | undefined;
            if (scId && scMinutesMap.has(scId)) return scMinutesMap.get(scId)!;
            return stepFallback;
        };

        // 4) Validasi setiap sesi mengikuti grid availability (dengan step per kategori)
        for (const s of ss) {
            const dow = dayOfWeek(s.date);
            const hm = normalizeHM(s.time);

            // 1) filter by hari
            const windowsRaw = (avs || []).filter((r: any) => (r.days || []).includes(dow));
            // 2) filter by kategori (anggap NULL sebagai "umum" yang selalu match)
            const matchCategory = (r: any) => {
                const want = serviceCategoryId ? String(serviceCategoryId).trim() : null;
                const have = r?.service_category_id ? String(r.service_category_id).trim() : null;
                if (have === null) return true;        // availability umum
                if (want === null) return true;        // user tidak spesifik kategori
                return have === want;                  // cocok spesifik
            };
            const windowsCat = windowsRaw.filter(matchCategory);
            // 3) fallback: kalau tidak ada yang match kategori, pakai yang umum (raw)
            const windows = windowsCat.length ? windowsCat : windowsRaw;

            if (windows.length === 0) {
                throw new Error(`Tidak ada availability pada ${s.date}`);
            }

            const ok = windows.some((w: any) => {
                const start = String(w.start_time).slice(0, 5);
                const end = String(w.end_time).slice(0, 5);
                let cur = start;
                const step = slotMinFor(w);

                // iterasi grid
                while (cmpHM(addMin(cur, step), end) <= 0) {
                    if (cur === hm) return true;
                    cur = addMin(cur, step);
                }
                return false;
            });

            if (!ok) throw new Error(`Jam ${hm} tidak sesuai grid ketersediaan pada ${s.date}`);
        }
    };


    const handleClearSessions = async () => {
        await AsyncStorage.removeItem("booking_sessions");
        setSessions([]);
    };

    // ========== KONFIRMASI & MIDTRANS ==========
    const handleConfirmPayment = async () => {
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
                        subtotal, tax, service_fee: serviceFee, total,  // NEW: kirim komponen biaya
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
    };

    return (
        <LinearGradient
            colors={["#000000", "#1C1B1B", "#0D0D0D"]}
            style={{ flex: 1 }}
        >
            <HeaderActions
                backTo="/customer/coach"
                showChatDot={true}
                onPressChat={() => console.log("chat clicked")}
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
                <View className="bg-[#1B1B1B] rounded-2xl p-4 border border-[#2C2C2C] mb-6">
                    <Text className="text-gray-300 text-sm mb-2">
                        Sesi: {sessions.length} kali
                    </Text>

                    <View className="flex-row justify-between mb-1">
                        <Text className="text-gray-400">Subtotal</Text>
                        <Text className="text-white">
                            Rp {subtotal.toLocaleString("id-ID")}
                        </Text>
                    </View>
                    <View className="flex-row justify-between mb-1">
                        <Text className="text-gray-400">Tax (3.7%)</Text>
                        <Text className="text-white">
                            Rp {tax.toLocaleString("id-ID")}
                        </Text>
                    </View>
                    <View className="flex-row justify-between mb-3">
                        <Text className="text-gray-400">Service Fee</Text>
                        <Text className="text-white">
                            Rp {serviceFee.toLocaleString("id-ID")}
                        </Text>
                    </View>
                    <View className="flex-row justify-between border-t border-[#2C2C2C] pt-3">
                        <Text className="text-[#E7CA66] font-semibold text-base">
                            Total
                        </Text>
                        <Text className="text-[#E7CA66] font-semibold text-base">
                            Rp {total.toLocaleString("id-ID")}
                        </Text>
                    </View>
                </View>

                {/* BUTTON CONFIRM */}
                <TouchableOpacity
                    activeOpacity={0.9}
                    disabled={processing}
                    onPress={handleConfirmPayment}
                    className={`flex-1 rounded-full overflow-hidden mb-8 ${processing ? "opacity-60" : ""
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
