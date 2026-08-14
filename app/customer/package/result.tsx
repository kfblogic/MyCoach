// app/customer/package/result.tsx
import React, { useEffect, useState, useCallback, useRef } from "react";
import { View, Text, ActivityIndicator, TouchableOpacity, ScrollView, RefreshControl } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { supabase } from "@lib/supabase";
import HeaderActions from "@ui/BackChatHeader";
// Ikon paket Figma; nama lama dipertahankan sebagai alias agar JSX tak berubah.
import { CheckIcon as CheckCircleIcon, CrossIcon as XCircleIcon, ClockIcon } from "@lib/icons";
import { logErrorToServer } from "@lib/errorLogger";

type PackageOrder = {
  id: string;
  status: string;
  session_count: number;
  subtotal_amount: number;
  tax_amount: number;
  service_fee: number;
  total_amount: number;
  created_at: string;
};

type PackagePayment = {
  id: string;
  status: string;
  subtotal_amount: number;
  tax_amount: number;
  service_fee: number;
  total_amount: number;
  method: string | null;
  provider_status: string | null;
  order_id: string | null;
  provider: string | null;
  bank: string | null;
  va_number: string | null;
  bill_key: string | null;
  biller_code: string | null;
  created_at: string;
  updated_at: string;
};

const statusLabel = (status?: string) => {
  switch ((status || "").toLowerCase()) {
    case "paid":
    case "settlement":
      return { label: "Pembayaran Berhasil", color: "#22c55e", kind: "success" as const };
    case "pending":
    case "pending_payment":
      return { label: "Menunggu Pembayaran", color: "#facc15", kind: "pending" as const };
    case "expired":
      return { label: "Pembayaran Kedaluwarsa", color: "#f97316", kind: "expired" as const };
    case "cancelled":
    case "canceled":
      return { label: "Pembayaran Dibatalkan", color: "#f97316", kind: "cancelled" as const };
    default:
      return { label: status || "Status Tidak Dikenal", color: "#e5e5e5", kind: "unknown" as const };
  }
};

const isPackagePayment = (v: any): v is PackagePayment =>
  v &&
  typeof v === "object" &&
  "id" in v &&
  "status" in v &&
  "total_amount" in v;

export default function PackageResult() {
  const router = useRouter();
  const { packageOrderId } = useLocalSearchParams<{ packageOrderId?: string }>();

  const [order, setOrder] = useState<PackageOrder | null>(null);
  const [payment, setPayment] = useState<PackagePayment | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<number | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const isMounted = useRef(true);

  const loadData = useCallback(async (silent = false) => {
    if (!packageOrderId) {
      setLoading(false);
      return;
    }

    try {
      if (!silent) setLoading(true);

      const { data: auth } = await supabase.auth.getUser();
      const userId = auth?.user?.id;
      if (!userId) throw new Error("UNAUTHENTICATED");

      // 1) Ambil order dan cek kepemilikan
      const { data: oData, error: oErr } = await supabase
        .from("package_orders")
        .select(
          "id, customer_id, session_count, subtotal_amount, tax_amount, service_fee, total_amount, status, created_at"
        )
        .eq("id", packageOrderId)
        .maybeSingle();

      if (oErr) throw oErr;
      if (!oData) throw new Error("NOT_FOUND");
      if (oData.customer_id !== userId) throw new Error("FORBIDDEN");

      // 2) Ambil payment terbaru untuk order ini
      const { data: pData, error: pErr } = await supabase
        .from("package_payments")
        .select(
          `
          id, status,
          subtotal_amount, tax_amount, service_fee, total_amount,
          method, provider_status, order_id,
          provider, bank, va_number, bill_key, biller_code,
          created_at, updated_at
        `
        )
        .eq("package_order_id", packageOrderId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (pErr) throw pErr;

      if (isMounted.current) {
        setOrder(oData);
        setPayment(pData ?? null);
        setLastUpdated(Date.now());
      }
    } catch (e) {
      logErrorToServer({
        error: e,
        tag: "PackageResult:loadData",
      });
      if (isMounted.current) {
        setOrder(null);
      }
    } finally {
      if (isMounted.current) setLoading(false);
    }
  }, [packageOrderId]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadData(true);
    setRefreshing(false);
  }, [loadData]);

  useEffect(() => {
    isMounted.current = true;
    loadData();

    if (!packageOrderId) {
      return () => {
        isMounted.current = false;
      };
    }

    // Realtime updates, mirip booking/result.tsx (tapi untuk package_payments)
    const ch = supabase
      .channel(`package_payments:order:${packageOrderId}:${Math.random()}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "package_payments",
          filter: `package_order_id=eq.${packageOrderId}`,
        },
        async () => {
          // setiap ada perubahan, ambil payment terbaru
          const { data: pLatest } = await supabase
            .from("package_payments")
            .select(
              `
              id, status,
              subtotal_amount, tax_amount, service_fee, total_amount,
              method, provider_status, order_id,
              provider, bank, va_number, bill_key, biller_code,
              created_at, updated_at
            `
            )
            .eq("package_order_id", packageOrderId)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();

          if (isMounted.current) {
            setPayment(isPackagePayment(pLatest) ? pLatest : null);
            setLastUpdated(Date.now());
          }
        }
      )
      .subscribe();

    return () => {
      isMounted.current = false;
      supabase.removeChannel(ch);
    };
  }, [packageOrderId, loadData]);

  const goHome = () => router.replace("/customer");
  const pStat = statusLabel(payment?.status || payment?.provider_status || "");

  if (loading) {
    return (
      <LinearGradient
        colors={["#000000", "#1C1B1B", "#0D0D0D"]}
        style={{ flex: 1, justifyContent: "center", alignItems: "center" }}
      >
        <ActivityIndicator color="#E7CA66" />
        <Text className="text-[#E7CA66] mt-3 text-sm">Memuat detail paket...</Text>
      </LinearGradient>
    );
  }

  if (!order) {
    return (
      <LinearGradient colors={["#000000", "#1C1B1B", "#0D0D0D"]} style={{ flex: 1 }}>
        <HeaderActions backTo="/customer" showChatDot={false} onPressChat={() => router.push("/customer/message/CustomerChatList")} />
        <View className="flex-1 items-center justify-center px-6">
          <XCircleIcon color="#f87171" size={40} />
          <Text className="text-white mt-3 text-base font-semibold">
            Order paket tidak ditemukan
          </Text>
          <TouchableOpacity
            onPress={goHome}
            className="mt-4 px-5 py-2 rounded-full bg-[#E7CA66]"
          >
            <Text className="text-black font-semibold">Kembali ke Beranda</Text>
          </TouchableOpacity>
        </View>
      </LinearGradient>
    );
  }

  const isSuccess = pStat.kind === "success";
  const isPending = pStat.kind === "pending";

  const subtotal = payment?.subtotal_amount ?? order.subtotal_amount ?? 0;
  const tax = payment?.tax_amount ?? order.tax_amount ?? 0;
  const fee = payment?.service_fee ?? order.service_fee ?? 0;
  const total = payment?.total_amount ?? order.total_amount ?? subtotal + tax + fee;

  return (
    <LinearGradient colors={["#000000", "#1C1B1B", "#0D0D0D"]} style={{ flex: 1 }}>
      <HeaderActions backTo="/customer" showChatDot={false} onPressChat={() => router.push("/customer/message/CustomerChatList")} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 120, paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#E7CA66" colors={["#E7CA66"]} />}
      >
        {/* Status */}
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

          <Text className="text-neutral-400 text-xs mt-2 text-center">
            ID Order: {order.id}
          </Text>
          {payment?.order_id && (
            <Text className="text-neutral-500 text-[10px] mt-1">
              Payment Order ID: {payment.order_id}
            </Text>
          )}
          {payment?.provider_status && (
            <Text className="text-neutral-500 text-[10px] mt-1">
              Provider Status: {payment.provider_status}
            </Text>
          )}

          <Text className="text-neutral-500 text-[10px] mt-3">
            Status akan diperbarui otomatis
            {lastUpdated ? ` • Terakhir: ${new Date(lastUpdated).toLocaleTimeString()}` : ""}
          </Text>
        </View>

        {/* Ringkasan Pembayaran */}
        <View className="bg-[#111111] rounded-3xl px-5 py-4 border border-[#272727] mb-4">
          <Text className="text-[#E7CA66] font-semibold text-sm mb-2">
            Ringkasan Pembayaran
          </Text>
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
                  value={`${payment.bank?.toUpperCase() ?? ""} ${payment.va_number}`}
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
        </View>

        {/* Info sesi paket */}
        <View className="bg-[#111111] rounded-3xl px-5 py-4 border border-[#272727] mb-6">
          <Text className="text-[#E7CA66] font-semibold text-sm mb-2">Detail Paket</Text>
          <Row label="Jumlah Sesi" value={`${order.session_count} sesi`} />
          <Row
            label="Dibuat"
            value={new Date(order.created_at).toLocaleString("id-ID")}
          />
        </View>

        {/* Actions */}
        <View className="flex-row justify-between gap-3">
          <TouchableOpacity
            onPress={goHome}
            className="flex-1 py-3 rounded-full bg-[#E7CA66] items-center"
          >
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
      {typeof value === "number" && money
        ? `Rp ${value.toLocaleString("id-ID")}`
        : String(value ?? "-")}
    </Text>
  </View>
);
