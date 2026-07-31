// app/customer/booking/package-session/index.tsx
import React, { useEffect, useMemo, useState } from "react";
import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import { View, Text, TouchableOpacity, ScrollView, Image } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import HeaderActions, { useHeaderContentTop } from "@ui/BackChatHeader";
import { supabase } from "@lib/supabase";
import { showAppAlert } from "@components/ui/AppAlert";

import { PaymentWebviewModal } from "@components/modal/PaymentWebviewModal";
import BookingTncModal from "@components/modal/BookingTncModal";
import TncAgreementCard from "@components/customer/booking/TncAgreementCard";

type BookingModeKey = "single" | "couple" | "group" | "corporate";

type CoachSummary = {
  id: string;
  name: string;
  avatar_url: string | null;
  category_label: string;
  rating: number;
  base_price: number | null;
};

type PackageRow = {
  id: string;
  sessions: number;
  total_price: number; // harga total paket
  recommended?: boolean;
  source?: "backend" | "coach" | "fallback";
};

const pricePerSessionFallback = 175000;
const DEFAULT_TAX_RATE = 3.7;
const DEFAULT_SERVICE_FEE = 22000;

const toNumber = (v: any, fallback = 0) => {
  if (typeof v === "number") return Number.isFinite(v) ? v : fallback;
  if (typeof v === "string") {
    const n = parseFloat(v);
    return Number.isFinite(n) ? n : fallback;
  }
  return fallback;
};

const pickMin = (arr: number[]) => {
  const xs = arr.filter((n) => Number.isFinite(n) && n > 0);
  return xs.length ? Math.min(...xs) : null;
};


const formatIDR = (n: number) => {
  const safe = Number.isFinite(n) ? n : 0;
  return `Rp ${safe.toLocaleString("id-ID")}`;
};

function getInitials(name: string) {
  if (!name) return "U";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0][0]?.toUpperCase() ?? "U";
  return ((parts[0][0] ?? "U") + (parts[1][0] ?? "U")).toUpperCase();
}

// best value = per-session termurah
function pickBestValue(packs: PackageRow[]) {
  let best: PackageRow | null = null;
  let bestPps = Number.POSITIVE_INFINITY;
  for (const p of packs) {
    const pps = p.total_price / Math.max(1, p.sessions);
    if (pps < bestPps) {
      bestPps = pps;
      best = p;
    }
  }
  return best?.id ?? null;
}

export default function BuyPackageScreen() {
  const headerTop = useHeaderContentTop();
  const router = useRouter();

  const params = useLocalSearchParams<{
    coachId?: string;
    serviceCategoryId?: string;
    serviceCategoryName?: string;
    serviceDuration?: string;
    mode?: BookingModeKey;
    selectedPackage?: string;
  }>();

  const bookingMode: BookingModeKey = (params.mode as BookingModeKey) ?? "single";
  const priceMultiplier = bookingMode === "couple" ? 2 : 1;

  const multiplierLabel =
    bookingMode === "couple" ? " (Couple x2)" : "";

  const { coachId, serviceCategoryId, serviceCategoryName, serviceDuration } = params;

  const [coach, setCoach] = useState<CoachSummary | null>(null);
  const [loadingCoach, setLoadingCoach] = useState(true);

  const [pricePerSession, setPricePerSession] = useState<number>(pricePerSessionFallback);

  const [taxRate, setTaxRate] = useState<number>(DEFAULT_TAX_RATE);
  const [serviceFee, setServiceFee] = useState<number>(DEFAULT_SERVICE_FEE);

  const [packages, setPackages] = useState<PackageRow[]>([]);
  const [loadingPackages, setLoadingPackages] = useState(true);

  const [selectedPackageId, setSelectedPackageId] = useState<string | null>(null);

  const [tncAccepted, setTncAccepted] = useState(false);
  const [tncVisible, setTncVisible] = useState(false);

  const [processing, setProcessing] = useState(false);
  const [paymentUrl, setPaymentUrl] = useState<string | null>(null);
  const [paymentVisible, setPaymentVisible] = useState(false);
  const [currentPurchaseId, setCurrentPurchaseId] = useState<string | null>(null);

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

  // ====== load payment settings (tax/service fee) ======
  useEffect(() => {
    const loadPaymentSettings = async () => {
      const { data, error } = await supabase
        .from("payment_settings")
        .select("tax, service_fee")
        .order("id", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!error && data) {
        // tax = numeric (bisa string), service_fee = bigint (biasanya number)
        const dbTax = toNumber(data.tax, DEFAULT_TAX_RATE);
        const dbServiceFee = toNumber(data.service_fee, DEFAULT_SERVICE_FEE);

        setTaxRate(dbTax);
        setServiceFee(dbServiceFee);
      }
    };
    loadPaymentSettings();
  }, []);

  function normalizeSessionPackages(input: any): { sessions: number; price?: number | null }[] {
    if (!Array.isArray(input)) return [];
    const out: { sessions: number; price?: number | null }[] = [];

    for (const p of input) {
      if (!p) continue;

      if (typeof p === "number") {
        out.push({ sessions: p, price: null });
        continue;
      }

      if (typeof p === "string") {
        const n = parseInt(p.replace(/[^0-9]/g, ""), 10);
        if (!isNaN(n)) out.push({ sessions: n, price: null });
        continue;
      }

      if (typeof p === "object") {
        const sRaw = (p as any).sessions ?? (p as any).count ?? (p as any).qty;
        const priceRaw = (p as any).price ?? (p as any).total_price ?? (p as any).amount;

        const sessions =
          typeof sRaw === "number"
            ? sRaw
            : typeof sRaw === "string"
              ? parseInt(String(sRaw).replace(/[^0-9]/g, ""), 10)
              : NaN;

        const price =
          typeof priceRaw === "number"
            ? priceRaw
            : typeof priceRaw === "string"
              ? parseInt(String(priceRaw).replace(/[^0-9]/g, ""), 10)
              : null;

        if (Number.isFinite(sessions) && sessions > 0) out.push({ sessions, price });
      }
    }

    // dedupe by sessions (keep cheapest)
    const m = new Map<number, { sessions: number; price?: number | null }>();
    for (const it of out) {
      const prev = m.get(it.sessions);
      if (!prev) m.set(it.sessions, it);
      else {
        const prevP = Number(prev.price ?? Infinity);
        const curP = Number(it.price ?? Infinity);
        if (curP < prevP) m.set(it.sessions, it);
      }
    }

    return Array.from(m.values()).sort((a, b) => a.sessions - b.sessions);
  }


  // ====== load coach ======
  useEffect(() => {
    (async () => {
      try {
        if (!coachId) {
          setCoach(null);
          setLoadingCoach(false);
          setPricePerSession(pricePerSessionFallback);
          return;
        }

        setLoadingCoach(true);

        // 1) trainer (rating)
        const { data: trainer, error: tErr } = await supabase
          .from("trainer")
          .select("id, rating")
          .eq("id", coachId)
          .maybeSingle();

        if (tErr || !trainer) {
          setCoach(null);
          setPricePerSession(pricePerSessionFallback);
          return;
        }

        // 2) profile (name + avatar)
        const { data: profile } = await supabase
          .from("profiles")
          .select("full_name, avatar_url")
          .eq("id", coachId)
          .maybeSingle();

        // 3) specializations approved + join category (name + price_per_session)
        const { data: specs } = await supabase
          .from("trainer_specializations")
          .select(
            `
          id,
          status,
          price,
          service_categories (
            id,
            name,
            price_per_session
          )
        `
          )
          .eq("trainer_id", coachId);

        const approved = (specs ?? []).filter(
          (s: any) => s?.status === "approved" && s?.service_categories
        );

        // kumpulin label kategori untuk display
        const categoryNames = Array.from(
          new Set(
            approved
              .map((s: any) => String(s?.service_categories?.name ?? ""))
              .filter(Boolean)
          )
        );

        // helper ambil price per sesi dari satu row spec
        const specPricePerSession = (row: any) => {
          // prioritas: trainer_specializations.price, fallback: service_categories.price_per_session
          const p1 = toNumber(row?.price, 0);
          if (p1 > 0) return p1;

          const p2 = toNumber(row?.service_categories?.price_per_session, 0);
          if (p2 > 0) return p2;

          return null;
        };

        // tentukan active pricePerSession:
        let activePrice: number | null = null;

        if (serviceCategoryId) {
          // cari yang cocok kategori yang dipilih
          const match = approved.find(
            (s: any) => String(s?.service_categories?.id ?? "") === String(serviceCategoryId)
          );
          activePrice = match ? specPricePerSession(match) : null;
        }

        if (!activePrice) {
          // kalau tidak ada kategori dipilih / tidak ketemu match: pakai harga termurah dari semua kategori approved
          const prices = approved
            .map((s: any) => specPricePerSession(s))
            .filter((n: any) => typeof n === "number" && n > 0) as number[];

          activePrice = pickMin(prices);
        }

        // fallback terakhir
        if (!activePrice) activePrice = pricePerSessionFallback;

        setPricePerSession(activePrice);

        // base_price untuk “start from” (bisa sama activePrice atau termurah)
        const allPrices = approved
          .map((s: any) => specPricePerSession(s))
          .filter((n: any) => typeof n === "number" && n > 0) as number[];
        const base_price = pickMin(allPrices) ?? activePrice;

        setCoach({
          id: String(trainer.id),
          name: String(profile?.full_name ?? "Unknown Coach"),
          avatar_url: profile?.avatar_url ?? null,
          rating: toNumber(trainer.rating, 0),
          category_label: categoryNames.join(" • ") || "Personal Coach",
          base_price: base_price,
        });
      } finally {
        setLoadingCoach(false);
      }
    })();
  }, [coachId, serviceCategoryId]);

  useEffect(() => {
    const loadPackages = async () => {
      try {
        setLoadingPackages(true);
        if (!coachId) {
          setPackages([]);
          setSelectedPackageId(null);
          return;
        }

        // ambil availability rows milik trainer ini
        const { data: rows, error } = await supabase
          .from("trainer_availability")
          .select("id, trainer_id, service_category_id, session_packages")
          .eq("trainer_id", coachId);

        if (error) {
          setPackages([]);
          setSelectedPackageId(null);
          return;
        }

        const arr = Array.isArray(rows) ? rows : [];

        // prefer yang cocok category dulu
        const preferred =
          serviceCategoryId
            ? arr.filter((r: any) => String(r.service_category_id ?? "") === String(serviceCategoryId))
            : arr;

        const sourceRows = preferred.length ? preferred : arr;

        // merge semua session_packages
        const merged: any[] = [];
        sourceRows.forEach((r: any) => {
          if (Array.isArray(r.session_packages)) merged.push(...r.session_packages);
        });

        const normalized = normalizeSessionPackages(merged);

        // map ke PackageRow (total_price = price dari jsonb, kalau kosong → fallback)
        const mapped: PackageRow[] = normalized.map((p) => {
          const totalFromDb = typeof p.price === "number" && p.price > 0 ? p.price : null;
          const total = totalFromDb ?? Math.round((p.sessions * (pricePerSession || pricePerSessionFallback)) / 1000) * 1000;

          return {
            id: `pkg-${p.sessions}`,
            sessions: p.sessions,
            total_price: total,
            source: "backend",
          };
        });

        if (!mapped.length) {
          setPackages([]);
          setSelectedPackageId(null);
          return;
        }

        const bestId = pickBestValue(mapped);
        const decorated = mapped.map((r) => ({ ...r, recommended: r.id === bestId }));

        setPackages(decorated);

        // auto select: param selectedPackage > best > first
        const wantedSessions = params.selectedPackage ? parseInt(String(params.selectedPackage), 10) : NaN;
        const wantedId = Number.isFinite(wantedSessions) ? `pkg-${wantedSessions}` : null;

        const finalSelected =
          (wantedId && decorated.some((d) => d.id === wantedId) ? wantedId : null) ??
          bestId ??
          decorated[0].id;

        setSelectedPackageId(finalSelected);
      } finally {
        setLoadingPackages(false);
      }
    };

    loadPackages();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coachId, serviceCategoryId, pricePerSession, params.selectedPackage]);


  const selectedPkg = useMemo(() => packages.find((p) => p.id === selectedPackageId) ?? null, [
    packages,
    selectedPackageId,
  ]);

  // ✅ derived TANPA diskon/hemat
  const derived = useMemo(() => {
    if (!selectedPkg) {
      return { tax: 0, serviceFeeApplied: 0, totalPay: 0, pps: 0, subtotal: 0 };
    }

    const subtotal = (selectedPkg.total_price * priceMultiplier);
    const tax = Math.round((subtotal * taxRate) / 100);
    const serviceFeeApplied = serviceFee;

    const totalPay = subtotal + tax + serviceFeeApplied;
    const pps = subtotal / Math.max(1, selectedPkg.sessions);

    return { tax, serviceFeeApplied, totalPay, pps, subtotal };
  }, [selectedPkg, taxRate, serviceFee, priceMultiplier]);



  const startPurchase = async () => {
    if (!tncAccepted) {
      showAppAlert({ type: "warning", title: "Persetujuan diperlukan", message: "Silakan baca & setujui Terms & Conditions sebelum membeli paket." });
      openTnc();
      return;
    }

    if (!coachId || !coach) {
      showAppAlert({ type: "warning", title: "Coach belum siap", message: "Data coach belum termuat." });
      return;
    }

    if (!selectedPkg) {
      showAppAlert({ type: "warning", title: "Pilih paket", message: "Silakan pilih salah satu paket sesi terlebih dahulu." });
      return;
    }

    try {
      setProcessing(true);

      const { data: auth } = await supabase.auth.getUser();
      const user = auth?.user;
      if (!user) {
        showAppAlert({ type: "warning", title: "Login diperlukan", message: "Silakan login ulang." });
        return;
      }

      const subtotal = selectedPkg.total_price * priceMultiplier; // ✅ couple x2
      const tax = Math.round((subtotal * taxRate) / 100);
      const serviceFeeApplied = serviceFee;
      const totalPay = subtotal + tax + serviceFeeApplied;
      console.log(serviceCategoryId);

      const { data, error } = await supabase.functions.invoke("create-pakasir-package-payment", {
        body: {
          customer_id: user.id,
          trainer_id: coachId,
          service_category_id: serviceCategoryId ?? null,
          package_sessions: selectedPkg.sessions,

          booking_type: bookingMode, // ✅ kirim mode (single/couple)

          subtotal,
          tax,
          service_fee: serviceFeeApplied,
          total: totalPay,
        },
      });

      console.log(error);
      if (error || !data?.redirect_url || !data?.package_session_id) {
        showAppAlert({ type: "error", title: "Error", message: "Gagal memulai pembayaran paket. Silakan coba lagi." });
        return;
      }

      setCurrentPurchaseId(String(data.package_session_id));
      setPaymentUrl(String(data.redirect_url));
      setPaymentVisible(true);

    } catch (e: any) {
      showAppAlert({ type: "error", title: "Error", message: e?.message || "Gagal memulai pembelian paket." });
    } finally {
      setProcessing(false);
    }
  };

  const Avatar = ({ name, url }: { name: string; url: string | null }) => {
    if (url) return <Image source={{ uri: url }} className="w-11 h-11 rounded-2xl bg-[#222]" />;
    const initials = getInitials(name);
    return (
      <View className="w-11 h-11 rounded-2xl bg-[#222] border border-white/10 items-center justify-center">
        <Text className="text-white font-bold">{initials}</Text>
      </View>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <HeaderActions backTo={"back"} showChatDot={true} onPressChat={() => router.push("/customer/message/CustomerChatList")} />

      {/* HEADER PAKET */}
      {/* pakai tinggi header sebenarnya — `pt-20` tetap membuat judul tertutup
          bar header di layar bernotch/status bar tinggi. */}
      <View className="px-6" style={{ paddingTop: headerTop }}>
        <View className="flex-row items-center justify-center">
          <View className="px-3 py-1 rounded-full bg-[#E7CA66]/15 border border-[#E7CA66]/25 mr-2">
            <Text className="text-[#E7CA66] text-[11px] font-bold tracking-wider">PAKET</Text>
          </View>
          <Text className="text-[#E7CA66] text-2xl font-semibold text-center">Beli Paket Sesi</Text>
        </View>

        <Text className="text-gray-500 text-center text-[12px] mt-2">
          Pembelian paket tidak membuat booking otomatis — paket bisa dipakai nanti saat checkout.
        </Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} className="px-6 mt-4 pb-10">
        {/* COACH HEADER MINI */}
        <View className="rounded-2xl bg-[#141414] border border-white/10 p-4 mb-4">
          <View className="flex-row items-center">
            <Avatar name={coach?.name ?? "Coach"} url={coach?.avatar_url ?? null} />
            <View className="ml-3 flex-1">
              <Text className="text-white font-semibold text-[14px]" numberOfLines={1}>
                {loadingCoach ? "Memuat coach..." : coach?.name ?? "Coach"}
              </Text>
              <Text className="text-gray-400 text-[11px]" numberOfLines={1}>
                {serviceCategoryName ? `${serviceCategoryName}` : coach?.category_label ?? "Personal Coach"}
                {serviceDuration ? ` • ${serviceDuration} menit` : ""}
              </Text>

              <View className="flex-row items-center mt-1">
                <Ionicons name="star" size={14} color="#E7CA66" />
                <Text className="text-gray-300 text-[11px] ml-1">
                  {coach?.rating ? coach.rating.toFixed(1) : "0"}
                </Text>

                <View className="ml-3 px-2 py-1 rounded-full bg-white/5 border border-white/10">
                  <Text className="text-gray-200 text-[10px]">
                    {formatIDR(pricePerSession || pricePerSessionFallback)}/sesi
                  </Text>
                </View>
              </View>
            </View>
          </View>
        </View>

        {/* PILIH PAKET */}
        <View className="rounded-2xl bg-[#1B1B1B] border border-[#2C2C2C] p-4 mb-4">
          <View className="flex-row items-center justify-between">
            <View>
              <Text className="text-[#E7CA66] font-semibold">Pilih Paket</Text>
              <Text className="text-gray-500 text-[11px] mt-0.5">Pilih yang paling cocok buat target kamu.</Text>
            </View>

            {loadingPackages ? (
              <View className="px-2 py-1 rounded-full bg-white/5 border border-white/10">
                <Text className="text-gray-300 text-[10px]">memuat…</Text>
              </View>
            ) : (
              <View className="px-2 py-1 rounded-full bg-white/5 border border-white/10">
                <Text className="text-gray-300 text-[10px]">{packages.length} opsi</Text>
              </View>
            )}
          </View>

          <View className="mt-3">
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {packages.map((p) => {
                const active = p.id === selectedPackageId;

                return (
                  <TouchableOpacity
                    key={p.id}
                    activeOpacity={0.9}
                    onPress={() => setSelectedPackageId(p.id)}
                    className={`mr-3 rounded-2xl border p-4 w-[210px] ${active ? "border-[#E7CA66] bg-[#E7CA66]/10" : "border-white/10 bg-[#131313]"
                      }`}
                    style={{
                      shadowColor: active ? "#E7CA66" : "transparent",
                      shadowOpacity: active ? 0.2 : 0,
                      shadowRadius: active ? 10 : 0,
                      elevation: active ? 3 : 0,
                      transform: [{ scale: active ? 1.02 : 1 }],
                    }}
                  >
                    <View className="flex-row items-center justify-between">
                      <View className="flex-row items-center">
                        <View
                          className={`w-9 h-9 rounded-xl items-center justify-center border ${active ? "border-[#E7CA66]/40 bg-[#E7CA66]/20" : "border-white/10 bg-white/5"
                            }`}
                        >
                          <Ionicons name="ticket" size={16} color={active ? "#E7CA66" : "#D1D5DB"} />
                        </View>
                        <View className="ml-3">
                          <Text className="text-white font-semibold text-[15px]">{p.sessions} sesi</Text>
                        </View>
                      </View>

                      {p.recommended && (
                        <View className="px-2 py-1 rounded-full bg-[#E7CA66]">
                          <Text className="text-black text-[10px] font-bold">BEST</Text>
                        </View>
                      )}
                    </View>

                    <View className="mt-3">
                      <Text className="text-[#E7CA66] font-semibold text-[16px]">
                        {formatIDR(p.total_price * priceMultiplier)}
                      </Text>

                      {bookingMode === "couple" && (
                        <Text className="text-gray-500 text-[10px] mt-1">
                          Harga Couple = x2
                        </Text>
                      )}

                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          {/* quick hint */}
          <View className="mt-3 p-3 rounded-xl bg-[#121212] border border-white/10">
            <View className="flex-row items-start">
              <View className="w-8 h-8 rounded-xl bg-white/5 border border-white/10 items-center justify-center mr-3 mt-0.5">
                <Ionicons name="information-circle" size={16} color="#E7CA66" />
              </View>
              <Text className="text-gray-300 text-[11px] leading-4" style={{ flex: 1 }}>
                Setelah membeli paket, kamu bisa pakai paket saat checkout booking (Single, 1 orang, sesuai kategori layanan).
              </Text>
            </View>
          </View>
        </View>

        {/* RINGKASAN PEMBELIAN */}
        <View className="rounded-2xl bg-[#1B1B1B] border border-[#2C2C2C] p-4 mb-4">
          <View className="flex-row items-center justify-between">
            <Text className="text-[#E7CA66] font-semibold">Ringkasan Pembelian</Text>

            {selectedPkg ? (
              <View className="px-2 py-1 rounded-full bg-white/5 border border-white/10">
                <Text className="text-gray-200 text-[10px]">{selectedPkg.sessions} sesi</Text>
              </View>
            ) : (
              <View className="px-2 py-1 rounded-full bg-white/5 border border-white/10">
                <Text className="text-gray-400 text-[10px]">belum dipilih</Text>
              </View>
            )}
          </View>

          <View className="mt-3">
            <View className="flex-row justify-between mb-2">
              <Text className="text-gray-400 text-[12px]">Harga paket{multiplierLabel}</Text>
              <Text className="text-white text-[12px] font-semibold">
                {formatIDR((selectedPkg?.total_price ?? 0) * priceMultiplier)}
              </Text>

            </View>

            <View className="flex-row justify-between mb-2">
              <Text className="text-gray-400 text-[12px]">Pajak ({taxRate}%)</Text>
              <Text className="text-gray-200 text-[12px]">{formatIDR(derived.tax)}</Text>
            </View>

            <View className="flex-row justify-between mb-3">
              <Text className="text-gray-400 text-[12px]">Biaya layanan</Text>
              <Text className="text-gray-200 text-[12px]">{formatIDR(derived.serviceFeeApplied)}</Text>
            </View>

            <View className="h-[1px] bg-white/10 mb-3" />

            <View className="flex-row justify-between items-center">
              <Text className="text-gray-200 font-semibold">Total bayar</Text>
              <Text className="text-[#E7CA66] text-[16px] font-bold">{formatIDR(derived.totalPay)}</Text>
            </View>

            <Text className="text-gray-500 text-[11px] mt-2">
              * Harga final mengikuti aturan pembayaran di backend saat transaksi dibuat.
            </Text>
          </View>
        </View>

        {/* T&C */}
        <TncAgreementCard accepted={tncAccepted} onPress={openTnc} />
        <BookingTncModal visible={tncVisible} onClose={closeTnc} onAccept={handleTncAccept} onDecline={handleTncDecline} />

        {/* CTA */}
        <TouchableOpacity
          activeOpacity={0.9}
          disabled={processing || !tncAccepted || !selectedPkg}
          onPress={startPurchase}
          className={`rounded-full overflow-hidden mb-10 ${processing || !tncAccepted || !selectedPkg ? "opacity-60" : ""}`}
        >
          <View style={{ backgroundColor: C.primary }}>
            <View className="py-4 items-center">
              <Text className="text-black font-semibold text-base">{processing ? "Memproses..." : "Beli Paket Sesi"}</Text>
            </View>
          </View>
        </TouchableOpacity>
      </ScrollView>

      {currentPurchaseId && (
        <PaymentWebviewModal
          visible={paymentVisible}
          redirectUrl={paymentUrl}
          bookingId={currentPurchaseId} // masih pakai prop yang sama
          onFinish={async () => {
            try {
              setPaymentVisible(false);
              if (!currentPurchaseId) return;

              // konfirmasi server-side (cek status payment di DB)
              const { data, error } = await supabase.functions.invoke("confirm-package-payment", {
                body: { package_session_id: currentPurchaseId },
              });

              if (error || !data?.ok) {
                showAppAlert({
                  type: "info",
                  title: "Menunggu Konfirmasi",
                  message: "Pembayaran kamu sedang diproses. Jika sudah sukses, paket akan otomatis aktif.",
                });
              } else {
                showAppAlert({ type: "success", title: "Berhasil", message: "Pembayaran paket selesai. Paket aktif di akun kamu." });
              }

              setPaymentUrl(null);
              router.replace("/customer");
            } catch {
              setPaymentVisible(false);
              setPaymentUrl(null);
              router.replace("/customer");
            }
          }}
          onClose={() => {
            setPaymentVisible(false);
            setPaymentUrl(null);
          }}
        />

      )}
    </View>
  );
}
