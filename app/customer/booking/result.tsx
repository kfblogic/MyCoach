// app/customer/booking/result.tsx
import React, { useEffect, useState, useCallback, useRef } from "react";
import {
  View,
  Text,
  ActivityIndicator,
  TouchableOpacity,
  ScrollView,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { supabase } from "@lib/supabase";
import HeaderActions from "@ui/BackChatHeader";
import {
  CheckCircleIcon,
  XCircleIcon,
  ClockIcon,
} from "react-native-heroicons/solid";

type Booking = {
  id: string;
  status: string;
  sessions: { date: string; time: string }[];
  address: { name?: string; phone?: string; address?: string };
  notes?: string | null;
  created_at: string;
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

const statusLabel = (status: string) => {
  switch (status) {
    case "paid":
      return { label: "Pembayaran Berhasil", color: "#22c55e" };
    case "pending_payment":
      return { label: "Menunggu Pembayaran", color: "#facc15" };
    case "cod_pending":
      return { label: "Booking COD dibuat", color: "#38bdf8" };
    case "expired":
      return { label: "Pembayaran Kedaluwarsa", color: "#f97316" };
    case "cancelled":
      return { label: "Booking Dibatalkan", color: "#f97316" };
    case "refunded":
      return { label: "Pembayaran Direfund", color: "#38bdf8" };
    default:
      return { label: status || "Status Tidak Dikenal", color: "#e5e5e5" };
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
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<number | null>(null);
  const isMounted = useRef(true);

  const loadBookingAndPayment = useCallback(async () => {
    if (!bookingId) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);

      const [{ data: bData, error: bErr }, { data: pData, error: pErr }] =
        await Promise.all([
          supabase
            .from("bookings")
            .select("id, status, sessions, address, notes, created_at")
            .eq("id", bookingId)
            .maybeSingle(),
          supabase
            .from("payments")
            .select(
              [
                "id",
                "booking_id",
                "method",
                "status",
                "subtotal_amount",
                "tax_amount",
                "service_fee",
                "total_amount",
                "provider",
                "order_id",
                "token",
                "redirect_url",
                "transaction_id",
                "payment_type",
                "provider_status",
                "bank",
                "va_number",
                "bill_key",
                "biller_code",
                "created_at",
                "updated_at",
              ].join(",")
            )
            .eq("booking_id", bookingId)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle(),
        ]);

      if (bErr) console.error("load booking error", bErr);
      if (pErr) console.error("load payment error", pErr);

      if (isMounted.current) {
        setBooking(isBooking(bData) ? bData : null);
        setPayment(isPayment(pData) ? pData : null);
        setLastUpdated(Date.now());
      }
    } catch (e) {
      console.error("booking result exception", e);
    } finally {
      if (isMounted.current) setLoading(false);
    }
  }, [bookingId]);

  useEffect(() => {
    isMounted.current = true;
    loadBookingAndPayment();

    if (bookingId) {
      // Realtime: update booking ini
      const chBooking = supabase
        .channel(`booking:${bookingId}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "bookings",
            filter: `id=eq.${bookingId}`,
          },
          (payload) => {
            setBooking((prev) => ({ ...(prev || ({} as Booking)), ...(payload.new as any) }));
            setLastUpdated(Date.now());
          }
        )
        .subscribe();

      // Realtime: update payment untuk booking ini
      const chPayment = supabase
        .channel(`payment:booking:${bookingId}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "payments",
            filter: `booking_id=eq.${bookingId}`,
          },
          async () => {
            // Ambil payment terbaru (kalau ada lebih dari satu record)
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
        supabase.removeChannel(chBooking);
        supabase.removeChannel(chPayment);
      };
    }

    return () => {
      isMounted.current = false;
    };
  }, [bookingId, loadBookingAndPayment]);

  const goHome = () => router.replace("/customer");
  const goCoaches = () => router.replace("/customer/coach");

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
        <HeaderActions backTo="/customer" showChatDot={false} onPressChat={() => { }} />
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

  // Sumber status utama tetap dari bookings.status (disinkronkan webhook)
  const s = statusLabel(booking.status);
  const isSuccess = booking.status === "paid" || booking.status === "cod_pending";
  const isPending = booking.status === "pending_payment";

  // Pembayaran mungkin belum ada (misal user batal sebelum Snap)
  const subtotal = payment?.subtotal_amount ?? 0;
  const tax = payment?.tax_amount ?? 0;
  const fee = payment?.service_fee ?? 0;
  const total = payment?.total_amount ?? subtotal + tax + fee;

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
      >
        {/* Status Card */}
        <View className="bg-[#111111] rounded-3xl px-5 py-6 border border-[#272727] items-center mb-6">
          {isSuccess ? (
            <CheckCircleIcon color="#22c55e" size={40} />
          ) : isPending ? (
            <ClockIcon color="#facc15" size={40} />
          ) : (
            <XCircleIcon color={s.color} size={40} />
          )}

          <Text className="mt-3 text-lg font-semibold" style={{ color: s.color }}>
            {s.label}
          </Text>

          <Text className="text-neutral-400 text-xs mt-2 text-center">ID Booking: {booking.id}</Text>

          {/* Detail Midtrans diambil dari payments */}
          {payment?.order_id && (
            <Text className="text-neutral-500 text-[10px] mt-1">
              Order ID Midtrans: {payment.order_id}
            </Text>
          )}
          {payment?.provider_status && (
            <Text className="text-neutral-500 text-[10px] mt-1">
              Status Midtrans: {payment.provider_status}
            </Text>
          )}

          {/* Info auto update */}
          <Text className="text-neutral-500 text-[10px] mt-3">
            Status akan diperbarui otomatis
            {lastUpdated ? ` • Terakhir: ${new Date(lastUpdated).toLocaleTimeString()}` : ""}
          </Text>
        </View>

        {/* Ringkasan Pembayaran */}
        <View className="bg-[#111111] rounded-3xl px-5 py-4 border border-[#272727] mb-4">
          <Text className="text-[#E7CA66] font-semibold text-sm mb-2">Ringkasan Pembayaran</Text>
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
                <Row label="VA Number" value={`${payment.bank?.toUpperCase() ?? ""} ${payment.va_number}`} />
              )}
              {payment?.bill_key && (
                <Row label="Bill Key" value={`${payment.bill_key} (${payment.biller_code ?? "-"})`} />
              )}
            </View>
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
