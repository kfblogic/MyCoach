// app/customer/booking/result.tsx
import React, { useEffect, useState, useCallback, useRef } from "react";
import {
  View,
  Text,
  ActivityIndicator,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { supabase } from "@lib/supabase";
import HeaderActions from "@ui/BackChatHeader";
import { SafeAreaView } from "react-native-safe-area-context";
// Ikon paket Figma; nama lama dipertahankan sebagai alias agar JSX tak berubah.
import { AssessmentIcon as ClipboardDocumentCheckIcon } from "@lib/icons";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import {
  CheckIcon as CheckCircleIcon,
  CrossIcon as XCircleIcon,
  ClockIcon,
} from "@lib/icons";

type Booking = {
  id: string;
  sessions: { date: string; time: string }[];
  address: { name?: string; phone?: string; address?: string };
  notes?: string | null;
  created_at: string;
  trainer_id: string;
};

type Payment = {
  id: string;
  booking_id: string;
  method: string | null;          // ex: "Snap" atau "Bank Transfer - BCA"
  status: string;                 // paid / pending_payment / expired / cancelled / refunded / ...
  subtotal_amount: number;
  tax_amount: number;
  service_fee: number;
  total_amount: number;
  provider: string;               // "midtrans"
  order_id: string | null;        // "BOOK-<uuid>"
  token?: string | null;
  redirect_url?: string | null;
  transaction_id?: string | null;
  payment_type?: string | null;
  provider_status?: string | null; // "settlement" / "pending" / ...
  bank?: string | null;
  va_number?: string | null;
  bill_key?: string | null;
  biller_code?: string | null;
  created_at: string;
  updated_at: string;
};

type PackageUsageInfo = {
  sessions_used: number;
  service_category_name: string | null;
  used_at: string | null;
};


// ganti statusLabel agar fokus ke payments.status
const paymentStatusLabel = (status?: string) => {
  switch ((status || "").toLowerCase()) {
    case "paid":
    case "settlement":
    case "success":
    case "succeeded":
    case "completed":
    case "complete":
      return { label: "Pembayaran Berhasil", color: "#22c55e", kind: "success" };

    case "pending":
    case "pending_payment":
      return { label: "Menunggu Pembayaran", color: "#facc15", kind: "pending" };

    case "expired":
      return { label: "Pembayaran Kedaluwarsa", color: "#f97316", kind: "expired" };

    case "cancelled":
    case "canceled":
      return { label: "Pembayaran Dibatalkan", color: "#f97316", kind: "cancelled" };

    case "refunded":
      return { label: "Pembayaran Direfund", color: "#38bdf8", kind: "refunded" };

    default:
      return { label: status || "Status Tidak Dikenal", color: "#e5e5e5", kind: "unknown" };
  }
};



const isPayment = (v: any): v is Payment =>
  v && typeof v === "object" &&
  "id" in v && "booking_id" in v && "total_amount" in v;

const isBooking = (v: any): v is Booking =>
  v && typeof v === "object" &&
  "id" in v && "status" in v && "sessions" in v && "address" in v;

export default function BookingResult() {
  const router = useRouter();
  const { bookingId } = useLocalSearchParams<{ bookingId?: string }>();

  const [booking, setBooking] = useState<Booking | null>(null);
  const [payment, setPayment] = useState<Payment | null>(null);
  const [packageUsage, setPackageUsage] = useState<PackageUsageInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<number | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const isMounted = useRef(true);

  const loadBookingAndPayment = useCallback(async (silent = false) => {
    if (!bookingId) { setLoading(false); return; }
    try {
      if (!silent) setLoading(true);

      // 0) AUTH: pastikan user login
      const { data: auth } = await supabase.auth.getUser();
      const userId = auth?.user?.id;
      if (!userId) { throw new Error("UNAUTHENTICATED"); }

      // 1) Ambil booking
      const { data: bData, error: bErr } = await supabase
        .from("bookings")
        .select("id, customer_id, sessions, address, notes, created_at, trainer_id")
        .eq("id", bookingId)
        .maybeSingle();

      if (bErr) throw bErr;
      if (!bData) throw new Error("BOOKING_NOT_FOUND");
      if (bData.customer_id !== userId) {
        throw new Error("FORBIDDEN");
      }

      // 2) Ambil payment terbaru
      const { data: pData, error: pErr } = await supabase
        .from("payments")
        .select(`
        id, booking_id, method, status,
        subtotal_amount, tax_amount, service_fee, total_amount,
        provider, order_id, token, redirect_url, transaction_id,
        payment_type, provider_status, bank, va_number, bill_key, biller_code,
        created_at, updated_at
      `)
        .eq("booking_id", bookingId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (pErr) throw pErr;

      // 2a) Kalau metode pembayaran = paket sesi, ambil info dari view usage history
      // 2a) Ambil info paket (kalau ada) dari usage history (SELALU cek)
let pkgUsage: PackageUsageInfo | null = null;

const { data: uRow, error: uErr } = await supabase
  .from("v_customer_package_usage_history")
  .select("sessions_used, service_category_name, used_at")
  .eq("booking_id", bookingId)
  .order("used_at", { ascending: true })
  .limit(1)
  .maybeSingle();

if (!uErr && uRow) {
  pkgUsage = {
    sessions_used: Number(uRow.sessions_used ?? 0),
    service_category_name: uRow.service_category_name ?? null,
    used_at: uRow.used_at ?? null,
  };
}


      // 3) Safety check
      if (pData && pData.booking_id !== bData.id) {
        console.warn("Payment-Booking mismatch; hiding payment");
      }

      if (isMounted.current) {
        setBooking({
          id: bData.id,
          sessions: bData.sessions ?? [],
          address: bData.address ?? {},
          notes: bData.notes ?? null,
          created_at: bData.created_at,
          trainer_id: bData.trainer_id,
        });

        setPayment(pData && pData.booking_id === bData.id ? pData : null);
        setPackageUsage(pkgUsage);
        setLastUpdated(Date.now());
      }
    } catch (e) {
      logErrorToServer({
        error: e,
        tag: "BookingResult(bookingcustomer):handleConfirmPayment(midtransError)",
      });
      if (isMounted.current) {
        setBooking(null);
      }
    } finally {
      if (isMounted.current) setLoading(false);
    }
  }, [bookingId]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadBookingAndPayment(true);
    setRefreshing(false);
  }, [loadBookingAndPayment]);

  useEffect(() => {
    isMounted.current = true;
    loadBookingAndPayment();

    if (!bookingId) return () => { isMounted.current = false; };

    // realtime payments utk booking ini
    const chPayment = supabase
      .channel(`payment:booking:${bookingId}:${Math.random()}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "payments", filter: `booking_id=eq.${bookingId}` },
        async () => {
          const { data: pLatest } = await supabase
            .from("payments")
            .select(`
            id, booking_id, method, status,
            subtotal_amount, tax_amount, service_fee, total_amount,
            provider, order_id, token, redirect_url, transaction_id,
            payment_type, provider_status, bank, va_number, bill_key, biller_code,
            created_at, updated_at
          `)
            .eq("booking_id", bookingId)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();

          if (isMounted.current) {
            setPayment(isPayment(pLatest) ? pLatest : null);
            setLastUpdated(Date.now());
          }
        }
      )
      .subscribe();

    return () => {
      isMounted.current = false;
      supabase.removeChannel(chPayment);
    };
  }, [bookingId, loadBookingAndPayment]);


  const goHome = () => router.replace("/customer");
  const goCoaches = () => router.replace("/customer/trainer");

  if (loading) {
    return (
      <LinearGradient
        colors={["#000000", "#1C1B1B", "#0D0D0D"]}
        style={{ flex: 1, justifyContent: "center", alignItems: "center" }}
      >
        <ActivityIndicator color="#E7CA66" />
        <Text className="text-[#E7CA66] mt-3 text-sm">Memuat detail booking...</Text>
      </LinearGradient>
    );
  }

  if (!booking) {
    return (
      <LinearGradient colors={["#000000", "#1C1B1B", "#0D0D0D"]} style={{ flex: 1 }}>
        <HeaderActions backTo="/customer" showChatDot={false} onPressChat={() => router.push("/customer/message/CustomerChatList")} />
        <View className="flex-1 items-center justify-center px-6">
          <XCircleIcon color="#f87171" size={40} />
          <Text className="text-white mt-3 text-base font-semibold">Booking tidak ditemukan</Text>
          <TouchableOpacity onPress={goCoaches} className="mt-4 px-5 py-2 rounded-full bg-[#E7CA66]">
            <Text className="text-black font-semibold">Cari Coach Lain</Text>
          </TouchableOpacity>
        </View>
      </LinearGradient>
    );
  }

  // UTAMA: status dari payments (fallback: unknown kalau belum ada payment record)
  const isPackagePayment =
  payment?.method === "package_sessions" || !!packageUsage;

const isZeroInternal =
  payment?.provider === "internal" && (payment?.total_amount ?? 0) === 0;

// ✅ kalau paket sesi (atau internal zero) → paksa status sukses
const pStat = (isPackagePayment || isZeroInternal)
  ? { label: "Booking Berhasil (Paket Sesi)", color: "#22c55e", kind: "success" as const }
  : paymentStatusLabel(payment?.status || payment?.provider_status || "");

  const isLoyaltyPayment = payment?.method === "loyalty_points";

  const isSuccess = pStat.kind === "success";
  const isPending = pStat.kind === "pending";

  // nilai uang juga murni dari payments
const subtotal = isPackagePayment || isZeroInternal ? 0 : (payment?.subtotal_amount ?? 0);
const tax = isPackagePayment || isZeroInternal ? 0 : (payment?.tax_amount ?? 0);
const fee = isPackagePayment || isZeroInternal ? 0 : (payment?.service_fee ?? 0);
const total = isPackagePayment || isZeroInternal ? 0 : (payment?.total_amount ?? (subtotal + tax + fee));




  // Figma "Booking Succesful.png": begitu pembayaran beres, booking menunggu
  // konfirmasi coach — layar ini yang ditampilkan. Status pending/expired tetap
  // memakai tampilan rinci di bawah karena di situ user butuh detail VA.
  if (isSuccess) {
    return (
      <LinearGradient colors={["#000000", "#1C1B1B", "#0D0D0D"]} style={{ flex: 1 }}>
        <SafeAreaView style={{ flex: 1, justifyContent: "center", paddingHorizontal: wp("7%") }}>
          <View style={{ alignItems: "center" }}>
            <ClipboardDocumentCheckIcon size={cw(20)} color={C.primary} />
          </View>

          <Text
            style={{
              fontFamily: F.heading,
              fontSize: cw(7),
              color: C.textPrimary,
              textAlign: "center",
              letterSpacing: 0.5,
              marginTop: hp("2.5%"),
            }}
          >
            YOUR BOOKING SUCCESFUL
          </Text>

          <Text
            style={{
              fontFamily: F.body,
              fontSize: cw(3.3),
              color: C.textSecondary,
              textAlign: "center",
              lineHeight: cw(5),
              marginTop: hp("1.2%"),
            }}
          >
            Your booking has been submitted and is awaiting the coach&apos;s confirmation.
            We&apos;ll notify you as soon as the schedule is confirmed.
          </Text>

          <View style={{ flexDirection: "row", gap: wp("3%"), marginTop: hp("4%") }}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => router.replace("/customer")}
              style={{
                flex: 1,
                borderWidth: 1,
                borderColor: C.primary,
                borderRadius: cw(3),
                paddingVertical: cw(3.6),
                alignItems: "center",
              }}
            >
              <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.5), color: C.primary }}>Back to Home</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() =>
                router.replace({
                  pathname: "/customer/message",
                  params: { trainerId: booking.trainer_id, meRole: "customer", otherName: "Coach" },
                })
              }
              style={{
                flex: 1,
                backgroundColor: C.primary,
                borderRadius: cw(3),
                paddingVertical: cw(3.6),
                alignItems: "center",
              }}
            >
              <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.5), color: C.bg }}>Chat Coach</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </LinearGradient>
    );
  }

  return (
    <LinearGradient colors={["#000000", "#1C1B1B", "#0D0D0D"]} style={{ flex: 1 }}>
      <HeaderActions
        backTo="/customer"
        showChatDot={true}
        onPressChat={() => router.push("/customer/message/CustomerChatList")}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 120, paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#E7CA66" colors={["#E7CA66"]} />}
      >
        {/* Status Card */}
        <View className="bg-[#111111] rounded-3xl px-5 py-6 border border-[#272727] items-center mb-6">
          {isSuccess ? (
            <CheckCircleIcon color="#22c55e" size={40} />
          ) : isPending ? (
            <ClockIcon color="#facc15" size={40} />
          ) : (
            <XCircleIcon color={pStat.color} size={40} />
          )}

          <Text className="mt-3 text-lg font-semibold" style={{ color: pStat.color }}>
            {pStat.label}
          </Text>

          <Text className="text-neutral-400 text-xs mt-2 text-center">ID Booking: {booking.id}</Text>

          {payment?.order_id ? (
            <Text className="text-neutral-500 text-[10px] mt-1">Order ID: {payment.order_id}</Text>
          ) : null}
          {payment?.provider_status ? (
            <Text className="text-neutral-500 text-[10px] mt-1">Provider: {payment.provider_status}</Text>
          ) : null}

          <Text className="text-neutral-500 text-[10px] mt-3">
            Status akan diperbarui otomatis
            {lastUpdated ? ` • Terakhir: ${new Date(lastUpdated).toLocaleTimeString()}` : ""}
          </Text>
        </View>


        {/* Ringkasan Pembayaran */}
        {/* Ringkasan Pembayaran */}
        <View className="bg-[#111111] rounded-3xl px-5 py-4 border border-[#272727] mb-4">
          <Text className="text-[#E7CA66] font-semibold text-sm mb-2">
            Ringkasan Pembayaran
          </Text>

          {/* MODE: Paket Sesi (dibayar full pakai poin paket) */}
          {isPackagePayment || isZeroInternal ? (
            <>
              <Row
                label="Metode"
                value="Paket Sesi (dipotong dari saldo sesi paket)"
              />

              {packageUsage && (
                <>
                  <Row
                    label="Kategori Paket"
                    value={packageUsage.service_category_name || "-"}
                  />
                  <Row
                    label="Sesi Terpakai"
                    value={`${packageUsage.sessions_used} sesi`}
                  />
                </>
              )}

              <View className="mt-3">
                <Text className="text-neutral-300 text-xs">
                  Booking ini dibayar penuh menggunakan poin dari paket sesi yang
                  sudah kamu beli. Tidak ada pembayaran tunai / transfer untuk
                  booking ini.
                </Text>
                <Text className="text-neutral-500 text-[10px] mt-2">
                  Total yang dibayar: Rp 0 (seluruhnya diambil dari saldo paket sesi).
                </Text>
              </View>
            </>
          ) : (
            <>
              {/* MODE: Midtrans / pembayaran biasa */}
              <Row label="Metode" value={payment?.method || "-"} />
              <Row label="Subtotal" value={subtotal} money />
              <Row label="Tax" value={tax} money />
              <Row label="Service Fee" value={fee} money />
              <View className="flex-row justify-between mt-2 pt-2 border-t border-[#272727]">
                <Text className="text-[#E7CA66] font-semibold text-sm">Total</Text>
                <Text className="text-[#E7CA66] font-semibold text-sm">
                  Rp {Number(total ?? 0).toLocaleString("id-ID")}
                </Text>
              </View>

              {/* Info VA / Bill (jika ada) */}
              {(payment?.va_number || payment?.bill_key) && (
                <View className="mt-3">
                  {payment?.va_number && (
                    <Row
                      label="VA Number"
                      value={`${payment.bank?.toUpperCase() ?? ""} ${payment.va_number
                        }`}
                    />
                  )}
                  {payment?.bill_key && (
                    <Row
                      label="Bill Key"
                      value={`${payment.bill_key} (${payment.biller_code ?? "-"})`}
                    />
                  )}
                </View>
              )}

              {/* (opsional) kalau nanti aktifkan loyalty full-pay */}
              {isLoyaltyPayment && (
                <Text className="text-neutral-500 text-[10px] mt-2">
                  Booking ini dibayar penuh menggunakan poin loyalty kamu.
                </Text>
              )}
            </>
          )}
        </View>


        {/* Detail Alamat */}
        <View className="bg-[#111111] rounded-3xl px-5 py-4 border border-[#272727] mb-4">
          <Text className="text-[#E7CA66] font-semibold text-sm mb-2">Lokasi & Kontak</Text>
          <Text className="text-white text-xs font-semibold">{booking.address?.name || "-"}</Text>
          <Text className="text-neutral-300 text-xs">{booking.address?.phone || "-"}</Text>
          <Text className="text-neutral-400 text-xs mt-1">{booking.address?.address || "-"}</Text>
        </View>

        {/* Catatan (opsional) */}
        {booking.notes?.trim() ? (
          <View className="bg-[#111111] rounded-3xl px-5 py-4 border border-[#272727] mb-4">
            <Text className="text-[#E7CA66] font-semibold text-sm mb-2">Catatan</Text>
            <Text className="text-neutral-300 text-xs">{booking.notes}</Text>
          </View>
        ) : null}

        {/* Jadwal Sesi */}
        <View className="bg-[#111111] rounded-3xl px-5 py-4 border border-[#272727] mb-6">
          <Text className="text-[#E7CA66] font-semibold text-sm mb-2">
            Jadwal Sesi ({booking.sessions?.length || 0})
          </Text>
          {booking.sessions && booking.sessions.length > 0 ? (
            booking.sessions.map((sesh, idx) => (
              <Text key={idx} className="text-neutral-300 text-xs mb-1">
                • {sesh.date} — {sesh.time}
              </Text>
            ))
          ) : (
            <Text className="text-neutral-500 text-xs">Belum ada sesi terdaftar.</Text>
          )}
        </View>

        {/* Actions */}
        <View className="flex-row justify-between gap-3">
          <TouchableOpacity onPress={goHome} className="flex-1 py-3 rounded-full bg-[#E7CA66] items-center">
            <Text className="text-black text-xs font-semibold">Kembali ke Beranda</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </LinearGradient>
  );
}

const Row = ({ label, value, money }: { label: string; value: any; money?: boolean }) => (
  <View className="flex-row justify-between mb-1">
    <Text className="text-neutral-400 text-xs">{label}</Text>
    <Text className="text-white text-xs">
      {typeof value === "number" && money ? `Rp ${value.toLocaleString("id-ID")}` : String(value ?? "-")}
    </Text>
  </View>
);
