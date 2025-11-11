// app/customer/booking/result.tsx
import React, { useEffect, useState, useCallback } from "react";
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
  payment_method: string;
  subtotal_amount: number | null;
  total_amount: number;
  tax_amount: number;
  service_fee: number;
  sessions: { date: string; time: string }[];
  address: {
    name?: string;
    phone?: string;
    address?: string;
  };
  midtrans_order_id?: string | null;
  midtrans_status?: string | null;
  created_at: string;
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
    case "cancelled": // sinkron dengan webhook
      return { label: "Booking Dibatalkan", color: "#f97316" };
    case "refunded":
      return { label: "Pembayaran Direfund", color: "#38bdf8" };
    default:
      return {
        label: status || "Status Tidak Dikenal",
        color: "#e5e5e5",
      };
  }
};

export default function BookingResult() {
  const router = useRouter();
  const { bookingId } = useLocalSearchParams<{ bookingId?: string }>();

  const [booking, setBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(true);
  const [reloading, setReloading] = useState(false);

  const loadBooking = useCallback(async () => {
    if (!bookingId) {
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from("bookings")
        .select(
          `
          id,
          status,
          payment_method,
          subtotal_amount,
          total_amount,
          tax_amount,
          service_fee,
          sessions,
          address,
          midtrans_order_id,
          midtrans_status,
          created_at
        `
        )
        .eq("id", bookingId)
        .maybeSingle();

      if (error) {
        console.error("load booking result error", error);
      }

      setBooking(data as Booking | null);
    } catch (e) {
      console.error("booking result exception", e);
    } finally {
      setLoading(false);
      setReloading(false);
    }
  }, [bookingId]);

  useEffect(() => {
    loadBooking();
  }, [loadBooking]);

  const handleReload = async () => {
    setReloading(true);
    await loadBooking();
  };

  const goHome = () => {
    router.replace("/customer");
  };

  const goCoaches = () => {
    router.replace("/customer/coach");
  };

  if (loading) {
    return (
      <LinearGradient
        colors={["#000000", "#1C1B1B", "#0D0D0D"]}
        style={{ flex: 1, justifyContent: "center", alignItems: "center" }}
      >
        <ActivityIndicator color="#E7CA66" />
        <Text className="text-[#E7CA66] mt-3 text-sm">
          Memuat detail booking...
        </Text>
      </LinearGradient>
    );
  }

  if (!booking) {
    return (
      <LinearGradient
        colors={["#000000", "#1C1B1B", "#0D0D0D"]}
        style={{ flex: 1 }}
      >
        <HeaderActions
          backTo="/customer"
          showChatDot={false}
          onPressChat={() => {}}
        />
        <View className="flex-1 items-center justify-center px-6">
          <XCircleIcon color="#f87171" size={40} />
          <Text className="text-white mt-3 text-base font-semibold">
            Booking tidak ditemukan
          </Text>
          <TouchableOpacity
            onPress={goCoaches}
            className="mt-4 px-5 py-2 rounded-full bg-[#E7CA66]"
          >
            <Text className="text-black font-semibold">Cari Coach Lain</Text>
          </TouchableOpacity>
        </View>
      </LinearGradient>
    );
  }

  const s = statusLabel(booking.status);
  const isSuccess =
    booking.status === "paid" || booking.status === "cod_pending";
  const isPending = booking.status === "pending_payment";

  // fallback kalau subtotal_amount null (misal record lama)
  const subtotal =
    typeof booking.subtotal_amount === "number"
      ? booking.subtotal_amount
      : booking.total_amount - booking.tax_amount - booking.service_fee;

  return (
    <LinearGradient
      colors={["#000000", "#1C1B1B", "#0D0D0D"]}
      style={{ flex: 1 }}
    >
      <HeaderActions
        backTo="/customer"
        showChatDot={false}
        onPressChat={() => {}}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 120,
          paddingBottom: 40,
        }}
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

          <Text
            className="mt-3 text-lg font-semibold"
            style={{ color: s.color }}
          >
            {s.label}
          </Text>

          <Text className="text-neutral-400 text-xs mt-2 text-center">
            ID Booking: {booking.id}
          </Text>

          {booking.midtrans_order_id && (
            <Text className="text-neutral-500 text-[10px] mt-1">
              Order ID Midtrans: {booking.midtrans_order_id}
            </Text>
          )}

          {booking.midtrans_status && (
            <Text className="text-neutral-500 text-[10px] mt-1">
              Status Midtrans: {booking.midtrans_status}
            </Text>
          )}

          {isPending && (
            <Text className="text-neutral-400 text-xs mt-3 text-center">
              Jika kamu sudah menyelesaikan pembayaran, tap "Perbarui Status"
              untuk sinkron dengan sistem.
            </Text>
          )}
        </View>

        {/* Ringkasan Pembayaran */}
        <View className="bg-[#111111] rounded-3xl px-5 py-4 border border-[#272727] mb-4">
          <Text className="text-[#E7CA66] font-semibold text-sm mb-2">
            Ringkasan Pembayaran
          </Text>

          <Row label="Metode" value={booking.payment_method} />
          <Row label="Subtotal" value={subtotal} money />
          <Row label="Tax" value={booking.tax_amount} money />
          <Row label="Service Fee" value={booking.service_fee} money />

          <View className="flex-row justify-between mt-2 pt-2 border-t border-[#272727]">
            <Text className="text-[#E7CA66] font-semibold text-sm">
              Total
            </Text>
            <Text className="text-[#E7CA66] font-semibold text-sm">
              Rp {booking.total_amount.toLocaleString("id-ID")}
            </Text>
          </View>
        </View>

        {/* Detail Alamat */}
        <View className="bg-[#111111] rounded-3xl px-5 py-4 border border-[#272727] mb-4">
          <Text className="text-[#E7CA66] font-semibold text-sm mb-2">
            Lokasi & Kontak
          </Text>
          <Text className="text-white text-xs font-semibold">
            {booking.address?.name || "-"}
          </Text>
          <Text className="text-neutral-300 text-xs">
            {booking.address?.phone || "-"}
          </Text>
          <Text className="text-neutral-400 text-xs mt-1">
            {booking.address?.address || "-"}
          </Text>
        </View>

        {/* Jadwal Sesi */}
        <View className="bg-[#111111] rounded-3xl px-5 py-4 border border-[#272727] mb-6">
          <Text className="text-[#E7CA66] font-semibold text-sm mb-2">
            Jadwal Sesi ({booking.sessions?.length || 0})
          </Text>
          {booking.sessions && booking.sessions.length > 0 ? (
            booking.sessions.map((sesh, idx) => (
              <Text
                key={idx}
                className="text-neutral-300 text-xs mb-1"
              >
                • {sesh.date} — {sesh.time}
              </Text>
            ))
          ) : (
            <Text className="text-neutral-500 text-xs">
              Belum ada sesi terdaftar.
            </Text>
          )}
        </View>

        {/* Actions */}
        <View className="flex-row justify-between gap-3">
          <TouchableOpacity
            onPress={handleReload}
            disabled={reloading}
            className="flex-1 py-3 rounded-full border border-[#E7CA66] items-center"
          >
            <Text className="text-[#E7CA66] text-xs font-semibold">
              {reloading ? "Memuat..." : "Perbarui Status"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={goHome}
            className="flex-1 py-3 rounded-full bg-[#E7CA66] items-center"
          >
            <Text className="text-black text-xs font-semibold">
              Kembali ke Beranda
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </LinearGradient>
  );
}

const Row = ({
  label,
  value,
  money,
}: {
  label: string;
  value: any;
  money?: boolean;
}) => (
  <View className="flex-row justify-between mb-1">
    <Text className="text-neutral-400 text-xs">{label}</Text>
    <Text className="text-white text-xs">
      {typeof value === "number" && money
        ? `Rp ${value.toLocaleString("id-ID")}`
        : String(value ?? "-")}
    </Text>
  </View>
);
