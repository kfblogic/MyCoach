// app/customer/booking/package/index.tsx
import React, { useEffect, useMemo, useState } from "react";
import { View, Text, TouchableOpacity, ScrollView, Alert, Image } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import HeaderActions from "@ui/BackChatHeader";
import { supabase } from "@lib/supabase";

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

const FALLBACK_PACKS = [5, 10, 20, 30];

// ✅ fallback total = sesi * harga per sesi (tanpa diskon)
function calcFallbackPackageTotal(pricePerSession: number, sessions: number) {
  const total = sessions * pricePerSession;
  const rounded = Math.round(total / 1000) * 1000;
  return { total: rounded };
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

function parseCountsFromCoachLike(session_packages: any): number[] {
  if (!session_packages) return [];
  if (!Array.isArray(session_packages)) return [];

  const out: number[] = [];
  for (const item of session_packages) {
    if (typeof item === "number") out.push(item);
    else if (typeof item === "string") {
      const n = parseInt(item.replace(/[^0-9]/g, ""), 10);
      if (!isNaN(n)) out.push(n);
    } else if (typeof item === "object" && item) {
      const candidates = [
        (item as any).sessions,
        (item as any).count,
        (item as any).qty,
        (item as any).session_count,
        (item as any).sessions_count,
        (item as any).total_sessions,
      ];
      for (const v of candidates) {
        if (typeof v === "number") out.push(v);
        if (typeof v === "string") {
          const n = parseInt(v.replace(/[^0-9]/g, ""), 10);
          if (!isNaN(n)) out.push(n);
        }
      }
    }
  }

  return Array.from(new Set(out))
    .filter((n) => Number.isFinite(n) && n > 0)
    .sort((a, b) => a - b);
}

export default function BuyPackageScreen() {
  const router = useRouter();

  const params = useLocalSearchParams<{
    coachId?: string;
    serviceCategoryId?: string;
    serviceCategoryName?: string;
    serviceDuration?: string;
    mode?: BookingModeKey;

    // demo/fallback
    demoCoach?: string; // JSON string
  }>();

  const { coachId, serviceCategoryId, serviceCategoryName, serviceDuration } = params;

  const demoCoachParsed = useMemo(() => {
    if (!params.demoCoach) return null;
    try {
      return JSON.parse(String(params.demoCoach));
    } catch {
      return null;
    }
  }, [params.demoCoach]);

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
        if (typeof data.tax === "number") setTaxRate(Number(data.tax));
        if (typeof data.service_fee === "number") setServiceFee(Number(data.service_fee));
      }
    };
    loadPaymentSettings();
  }, []);

  // ====== load coach ======
  useEffect(() => {
    (async () => {
      try {
        if (!coachId) {
          setLoadingCoach(false);
          return;
        }

        // DEMO COACH: skip DB fetch
        if (demoCoachParsed && String(coachId).startsWith("demo_pkg_")) {
          setLoadingCoach(true);

          const demo = demoCoachParsed;
          const pps = Number(demo?.price_per_session ?? demo?.base_price ?? pricePerSessionFallback);

          setPricePerSession(pps);
          setCoach({
            id: String(demo?.id ?? coachId),
            name: String(demo?.name ?? "Demo Coach"),
            avatar_url: demo?.avatar_url ?? null,
            rating: Number(demo?.rating ?? 4.8),
            category_label: String(demo?.category_label ?? "Personal Coach"),
            base_price: Number(demo?.base_price ?? pps),
          });

          setLoadingCoach(false);
          return;
        }

        setLoadingCoach(true);

        const { data: trainer } = await supabase
          .from("trainer")
          .select("id, rating")
          .eq("id", coachId)
          .maybeSingle();

        if (!trainer) {
          setCoach(null);
          setLoadingCoach(false);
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
        setLoadingCoach(false);
      }
    })();
  }, [coachId, serviceCategoryId, demoCoachParsed]);

  // ====== load packages (tanpa diskon/hemat) ======
  useEffect(() => {
    const loadPackages = async () => {
      try {
        setLoadingPackages(true);

        // 1) demoCoach membawa session_packages => opsi pembelian (total = sesi*pps)
        const coachSessionCounts = demoCoachParsed?.session_packages
          ? parseCountsFromCoachLike(demoCoachParsed.session_packages)
          : [];

        if (coachSessionCounts.length) {
          const rows: PackageRow[] = coachSessionCounts.map((s) => {
            const { total } = calcFallbackPackageTotal(pricePerSession, s);
            return {
              id: `coach-${s}`,
              sessions: s,
              total_price: total,
              source: "coach",
            };
          });

          const bestId = pickBestValue(rows);
          const decorated = rows.map((r) => ({ ...r, recommended: r.id === bestId }));

          setPackages(decorated);
          setSelectedPackageId(bestId ?? decorated[0]?.id ?? null);
          return;
        }

        // 2) coba dari tabel-tabel kandidat (kalau backend sudah punya)
        const tableCandidates = [
          "trainer_session_packages",
          "trainer_packages",
          "session_packages",
          "package_sessions",
          "service_packages",
        ];

        let loaded: PackageRow[] | null = null;

        for (const table of tableCandidates) {
          try {
            if (!coachId) continue;

            let q: any = supabase.from(table).select("*");

            try {
              q = q.eq("trainer_id", coachId);
            } catch {}
            try {
              q = q.eq("coach_id", coachId);
            } catch {}

            if (serviceCategoryId) {
              try {
                q = q.eq("service_category_id", serviceCategoryId);
              } catch {}
            }

            const { data, error } = await q;

            if (error || !Array.isArray(data) || data.length === 0) continue;

            const rows: PackageRow[] = [];
            for (const row of data) {
              const sessions =
                Number(row?.session_count ?? row?.sessions ?? row?.qty ?? row?.total_sessions ?? 0) || 0;

              const total_price =
                Number(row?.total_price ?? row?.amount ?? row?.price ?? row?.package_price ?? 0) || 0;

              if (!sessions || !total_price) continue;

              rows.push({
                id: String(row?.id ?? `${table}-${sessions}`),
                sessions,
                total_price,
                source: "backend",
              });
            }

            if (rows.length) {
              rows.sort((a, b) => a.sessions - b.sessions);
              const bestId = pickBestValue(rows);
              loaded = rows.map((r) => ({ ...r, recommended: r.id === bestId }));
              break;
            }
          } catch {
            // ignore & try next table
          }
        }

        if (loaded && loaded.length) {
          setPackages(loaded);
          setSelectedPackageId(pickBestValue(loaded) ?? loaded[0]?.id ?? null);
          return;
        }

        // 3) fallback default packs (UI-only)
        const fallbackRows: PackageRow[] = FALLBACK_PACKS.map((s) => {
          const { total } = calcFallbackPackageTotal(pricePerSession, s);
          return {
            id: `fallback-${s}`,
            sessions: s,
            total_price: total,
            source: "fallback",
          };
        });

        const bestId = pickBestValue(fallbackRows);
        const decorated = fallbackRows.map((r) => ({ ...r, recommended: r.id === bestId }));

        setPackages(decorated);
        setSelectedPackageId(bestId ?? decorated[0]?.id ?? null);
      } finally {
        setLoadingPackages(false);
      }
    };

    loadPackages();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coachId, demoCoachParsed, pricePerSession, serviceCategoryId]);

  const selectedPkg = useMemo(() => packages.find((p) => p.id === selectedPackageId) ?? null, [
    packages,
    selectedPackageId,
  ]);

  // ✅ derived TANPA diskon/hemat
  const derived = useMemo(() => {
    if (!selectedPkg) {
      return { tax: 0, serviceFeeApplied: 0, totalPay: 0, pps: 0 };
    }

    const totalPkg = selectedPkg.total_price;
    const tax = Math.round((totalPkg * taxRate) / 100);
    const serviceFeeApplied = serviceFee;

    const totalPay = totalPkg + tax + serviceFeeApplied;
    const pps = totalPkg / Math.max(1, selectedPkg.sessions);

    return { tax, serviceFeeApplied, totalPay, pps };
  }, [selectedPkg, taxRate, serviceFee]);

  const startPurchase = async () => {
    if (!tncAccepted) {
      Alert.alert("Persetujuan diperlukan", "Silakan baca & setujui Terms & Conditions sebelum membeli paket.");
      openTnc();
      return;
    }

    if (!coachId || !coach) {
      Alert.alert("Coach belum siap", "Data coach belum termuat.");
      return;
    }

    if (!selectedPkg) {
      Alert.alert("Pilih paket", "Silakan pilih salah satu paket sesi terlebih dahulu.");
      return;
    }

    try {
      setProcessing(true);

      const { data: auth } = await supabase.auth.getUser();
      const user = auth?.user;
      if (!user) {
        Alert.alert("Login diperlukan", "Silakan login ulang.");
        return;
      }

      const payload = {
        coach_id: coachId,
        trainer_id: coachId,
        service_category_id: serviceCategoryId ?? null,
        service_category_name: serviceCategoryName ?? null,
        duration_minutes: serviceDuration ? Number(serviceDuration) : null,

        package: {
          package_id: selectedPkg.id,
          sessions: selectedPkg.sessions,
          total_price: selectedPkg.total_price,
          currency: "IDR",
        },

        pricing: {
          price_per_session: pricePerSession || pricePerSessionFallback,
          tax: derived.tax,
          service_fee: derived.serviceFeeApplied,
          total_pay: derived.totalPay,
        },

        customer: {
          id: user.id,
          email: user.email ?? undefined,
        },
      };

      const fnCandidates = [
        "create-pakasir-package-payment",
        "create-package-payment",
        "create-package-pakasir-payment",
      ];

      let redirectUrl: string | null = null;
      let purchaseId: string | null = null;

      for (const fn of fnCandidates) {
        try {
          const { data, error } = await supabase.functions.invoke(fn, { body: payload });
          if (error) continue;

          const url = String((data as any)?.redirect_url ?? (data as any)?.payment_url ?? "");
          if (url && url.startsWith("http")) {
            redirectUrl = url;
            purchaseId = String(
              (data as any)?.purchase_id ??
                (data as any)?.order_id ??
                (data as any)?.package_order_id ??
                `pkg_${Date.now()}`
            );
            break;
          }
        } catch {
          // try next
        }
      }

      if (!redirectUrl) {
        Alert.alert(
          "Endpoint paket belum tersedia",
          "UI pembelian paket sudah siap. Backend perlu menyediakan edge function untuk membuat payment (misalnya: create-pakasir-package-payment) yang mengembalikan redirect_url."
        );
        return;
      }

      setCurrentPurchaseId(purchaseId);
      setPaymentUrl(redirectUrl);
      setPaymentVisible(true);
    } catch (e: any) {
      Alert.alert("Error", e?.message || "Gagal memulai pembelian paket.");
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
    <LinearGradient colors={["#000000", "#1C1B1B", "#0D0D0D"]} style={{ flex: 1 }}>
      <HeaderActions backTo={"back"} showChatDot={true} onPressChat={() => router.push("/customer/message/TrainerChatList")} />

      {/* HEADER PAKET */}
      <View className="pt-20 px-6">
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
                  {coach?.rating ? coach.rating.toFixed(1) : "—"}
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
                const pps = p.total_price / Math.max(1, p.sessions);

                return (
                  <TouchableOpacity
                    key={p.id}
                    activeOpacity={0.9}
                    onPress={() => setSelectedPackageId(p.id)}
                    className={`mr-3 rounded-2xl border p-4 w-[210px] ${
                      active ? "border-[#E7CA66] bg-[#E7CA66]/10" : "border-white/10 bg-[#131313]"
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
                          className={`w-9 h-9 rounded-xl items-center justify-center border ${
                            active ? "border-[#E7CA66]/40 bg-[#E7CA66]/20" : "border-white/10 bg-white/5"
                          }`}
                        >
                          <Ionicons name="ticket" size={16} color={active ? "#E7CA66" : "#D1D5DB"} />
                        </View>
                        <View className="ml-3">
                          <Text className="text-white font-semibold text-[15px]">{p.sessions} sesi</Text>
                          <Text className="text-gray-400 text-[11px]">{formatIDR(pps)}/sesi</Text>
                        </View>
                      </View>

                      {p.recommended && (
                        <View className="px-2 py-1 rounded-full bg-[#E7CA66]">
                          <Text className="text-black text-[10px] font-bold">BEST</Text>
                        </View>
                      )}
                    </View>

                    <View className="mt-3">
                      <Text className="text-[#E7CA66] font-semibold text-[16px]">{formatIDR(p.total_price)}</Text>
                      <Text className="text-gray-500 text-[10px] mt-2">Sumber: {p.source ?? "—"}</Text>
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
              <Text className="text-gray-400 text-[12px]">Harga paket</Text>
              <Text className="text-white text-[12px] font-semibold">{formatIDR(selectedPkg?.total_price ?? 0)}</Text>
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
          <LinearGradient colors={["#E7CA66", "#C79B44", "#B8860B"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
            <View className="py-4 items-center">
              <Text className="text-black font-semibold text-base">{processing ? "Memproses..." : "Beli Paket Sesi"}</Text>
            </View>
          </LinearGradient>
        </TouchableOpacity>
      </ScrollView>

      {currentPurchaseId && (
        <PaymentWebviewModal
          visible={paymentVisible}
          redirectUrl={paymentUrl}
          bookingId={currentPurchaseId}
          onFinish={async () => {
            setPaymentVisible(false);
            setPaymentUrl(null);
            Alert.alert("Berhasil", "Pembayaran paket selesai. Paket akan muncul di akun kamu (sesuai backend).");
            router.replace("/customer");
          }}
          onClose={() => {
            setPaymentVisible(false);
            setPaymentUrl(null);
          }}
        />
      )}
    </LinearGradient>
  );
}
