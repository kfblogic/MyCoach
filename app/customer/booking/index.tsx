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
import {
    BanknotesIcon,
    CreditCardIcon,
    WalletIcon,
    BuildingLibraryIcon,
    XMarkIcon,
    CheckBadgeIcon,
} from "react-native-heroicons/solid";
import { supabase } from "@lib/supabase";
import { useCustomerLocations } from "@hooks/useCustomerLocations";
import { MidtransWebviewModal } from "components/modal/MidtransWebviewModal";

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

const pricePerSessionFallback = 175000;
const taxRate = 0.037;
const serviceFee = 22000;

const MIN_LEAD_HOURS = 2;
const DEFAULT_SLOT_MIN = 60;
const CATEGORY_SLOT_MIN: Record<string, number> = {
    // "Yoga & Flexibility": 90,
    // "Strength & Conditioning": 60,
    // ...
};

const BookingTrainer: React.FC = () => {
    const router = useRouter();
    const params = useLocalSearchParams<{
        coachId?: string;
        selectedName?: string;
        selectedPhone?: string;
        selectedAddress?: string;
        isFar?: string;
    }>();

    const { coachId, selectedName, selectedPhone, selectedAddress, isFar } =
        params;

    const [showDistanceModal, setShowDistanceModal] = useState(false);
    const [sessions, setSessions] = useState<Session[]>([]);
    const [subtotal, setSubtotal] = useState(0);
    const [coach, setCoach] = useState<CoachSummary | null>(null);
    const [loading, setLoading] = useState(true);
    const [processing, setProcessing] = useState(false);

    // Midtrans modal state
    const [midtransUrl, setMidtransUrl] = useState<string | null>(null);
    const [midtransVisible, setMidtransVisible] = useState(false);
    const [createdBookingId, setCreatedBookingId] = useState<string | null>(null);
    const [currentBookingId, setCurrentBookingId] = useState<string | null>(null);

    const { defaultAddress } = useCustomerLocations();

    useEffect(() => {
        if (isFar === "true") setShowDistanceModal(true);
    }, [isFar]);

    // Load sessions dari AsyncStorage
    const loadSessions = async () => {
        const data = await AsyncStorage.getItem("booking_sessions");
        if (data) {
            const parsed: Session[] = JSON.parse(data);
            setSessions(parsed);
            setSubtotal(
                parsed.length * (coach?.base_price || pricePerSessionFallback)
            );
        } else {
            setSessions([]);
            setSubtotal(0);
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
                    console.error("load trainer in booking error", tErr);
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
                console.error("booking load coach exception", e);
            } finally {
                setLoading(false);
            }
        })();
    }, [coachId]);

    // Recalc subtotal
    useEffect(() => {
        if (!sessions.length) {
            setSubtotal(0);
        } else {
            setSubtotal(
                sessions.length * (coach?.base_price || pricePerSessionFallback)
            );
        }
    }, [sessions, coach?.base_price]);

    const primaryCategory = useMemo(() => {
        if (!coach?.category_label) return undefined;
        const parts = coach.category_label.split("•").map((s) => s.trim()).filter(Boolean);
        return parts[0];
    }, [coach?.category_label]);

    const tax = Math.round(subtotal * taxRate);
    const total = subtotal + tax + serviceFee;

    const handleAddressPress = () => {
        router.push("/customer/address");
    };

    const handleEditSessions = () => {
        if (!coachId) {
            Alert.alert("Coach belum dipilih");
            return;
        }
        router.push({
            pathname: "/customer/booking/calendarsessions",
            params: {
                trainerId: coachId,
                ...(primaryCategory ? { category: primaryCategory } : {}),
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
    const validateSessionsOrThrow = async (trainer_id: string, ss: { date: string; time: string }[]) => {
        // 1) lead-time
        const now = new Date();
        for (const s of ss) {
            const hm = normalizeHM(s.time);
            const [h, m] = hm.split(":").map((n) => parseInt(n, 10));
            const dt = new Date(`${s.date}T00:00:00`);
            dt.setHours(h, m, 0, 0);
            const diffH = (dt.getTime() - now.getTime()) / (1000 * 60 * 60);
            if (diffH < MIN_LEAD_HOURS) throw new Error(`Slot ${s.date} ${hm} kurang dari ${MIN_LEAD_HOURS} jam dari sekarang`);
        }

        // 2) conflict dengan booking lain
        const { data: bookings, error } = await supabase
            .from("bookings")
            .select("id, sessions, status")
            .eq("trainer_id", trainer_id)
            .in("status", ["paid", "pending_payment", "cod_pending", "ongoing"]);
        if (error) throw error;

        const busy = new Map<string, Set<string>>(); // key=date → set(hm)
        (bookings || []).forEach((b: any) => {
            (Array.isArray(b.sessions) ? b.sessions : []).forEach((x: any) => {
                const d = String(x.date); const hm = normalizeHM(String(x.time || ""));
                if (!d || !hm) return;
                if (!busy.has(d)) busy.set(d, new Set()); busy.get(d)!.add(hm);
            });
        });

        for (const s of ss) {
            const d = s.date; const hm = normalizeHM(s.time);
            if (busy.get(d)?.has(hm)) throw new Error(`Slot ${d} ${hm} sudah terpakai`);
        }

        // 3) sesuai availability (ambil windows & cek)
        const { data: avs, error: aerr } = await supabase
            .from("trainer_availability")
            .select("days, start_time, end_time, category, duration_minutes")
            .eq("trainer_id", trainer_id);
        if (aerr) throw aerr;

        const dayOfWeek = (iso: string) => { const js = new Date(iso + "T00:00:00").getDay(); return js === 0 ? 7 : js; };
        const parseHM = (s: string) => { const [h, m] = s.split(":"); return { h: parseInt(h || "0", 10), m: parseInt((m || "0").slice(0, 2), 10) }; };
        const cmpHM = (a: string, b: string) => { const A = parseHM(a), B = parseHM(b); return A.h !== B.h ? A.h - B.h : A.m - B.m; };
        const addMin = (hm: string, mnt: number) => { const { h, m } = parseHM(hm); const d = new Date(); d.setHours(h, m, 0, 0); d.setMinutes(d.getMinutes() + mnt); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };

        const slotMinFor = (row: any) => row?.duration_minutes || (primaryCategory ? (CATEGORY_SLOT_MIN as any)[primaryCategory] : undefined) || DEFAULT_SLOT_MIN;

        for (const s of ss) {
            const dow = dayOfWeek(s.date);
            const hm = normalizeHM(s.time);
            const windows = (avs || []).filter((r: any) => (r.days || []).includes(dow) && (!primaryCategory || String(r.category || "").toLowerCase() === String(primaryCategory).toLowerCase()));
            if (windows.length === 0) throw new Error(`Tidak ada availability pada ${s.date}`);

            // slot harus persis salah satu titik grid
            const ok = windows.some((w: any) => {
                const start = String(w.start_time).slice(0, 5);
                const end = String(w.end_time).slice(0, 5);
                let cur = start;
                const step = slotMinFor(w);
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

    // ====== Midtrans finish handler (dipanggil dari WebView deep link) ======
    const handleMidtransFinish = async (orderId: string) => {
        try {
            let bookingIdFromOrder = orderId.replace(/^BOOK-/, "");
            if (!bookingIdFromOrder && createdBookingId) {
                bookingIdFromOrder = createdBookingId;
            }

            setMidtransVisible(false);
            setProcessing(false);
            await AsyncStorage.removeItem("booking_sessions");

            if (bookingIdFromOrder) {
                router.replace({
                    pathname: "/customer/booking/result",
                    params: { bookingId: bookingIdFromOrder },
                });
            } else {
                router.replace("/customer");
            }
        } catch (e) {
            console.error("handleMidtransFinish error", e);
            router.replace("/customer");
        }
    };

    const handleMidtransClose = () => {
        // User nutup modal sebelum selesai bayar
        setMidtransVisible(false);
        setProcessing(false);
        // Booking tetap ada di DB dengan status pending_payment.
        // User bisa cek di halaman riwayat atau booking/result manual.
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
                console.error(userErr);
                Alert.alert("Error", "Gagal memuat akun, silakan login ulang.");
                setProcessing(false);
                return;
            }
            const { data: booking, error: bErr } = await supabase
                .from("bookings")
                .insert({
                    customer_id: user.id,
                    trainer_id: coach.id,
                    status: "pending_payment",
                    sessions,
                    address: bookingAddress,
                })
                .select()
                .single();

            if (bErr || !booking) {
                console.error("insert booking error", bErr);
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
                console.error("midtrans error", midErr, mid);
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
            console.error(e);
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
                onPressChat={() => router.push("/customer/message/CustomerChatList")}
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
                    onFinish={(bookingId) => {
                        setMidtransVisible(false);
                        setMidtransUrl(null);
                        // hapus sesi lokal
                        AsyncStorage.removeItem("booking_sessions");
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
