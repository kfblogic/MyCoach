// app/customer/transactions/index.tsx — Figma_Customer/Profile/Transaction History.png
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { heightPercentageToDP as hp } from "react-native-responsive-screen";
import { svgIcon } from "@lib/icons";
import ChevronDownSvg from "@icons/chevron-down.svg";
import NotesSvg from "@icons/notes.svg";
import CoinsSvg from "@icons/coins.svg";

import HeaderActions, { useHeaderContentTop } from "@ui/BackChatHeader";
import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import { supabase } from "@lib/supabase";
import { logErrorToServer } from "@lib/errorLogger";
import { formatIdr, pointsToIdr } from "@lib/customer/points";

const ChevronDownIcon = svgIcon(ChevronDownSvg);
const BookingIcon = svgIcon(NotesSvg);
const PointsIcon = svgIcon(CoinsSvg);

const H_PAD = cw(4.3);

type Row = {
  id: string;
  title: string;
  at: string;
  /** Nilai rupiah; negatif = uang keluar. */
  amount: number;
  direction: "in" | "out";
  kind: "payment" | "points";
};

const RANGES = [
  { key: "all", label: "All time", days: null as number | null },
  { key: "30", label: "Last 30 days", days: 30 },
  { key: "90", label: "Last 90 days", days: 90 },
];

function formatWhen(iso: string): string {
  const d = new Date(iso);
  return `${d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })} ${d.toLocaleTimeString(
    "en-GB",
    { hour: "2-digit", minute: "2-digit" }
  )}`;
}

export default function CustomerTransactions() {
  const headerTop = useHeaderContentTop();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [range, setRange] = useState<string>("all");
  const [rangeOpen, setRangeOpen] = useState(false);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const { data: auth } = await supabase.auth.getUser();
      const uid = auth.user?.id;
      if (!uid) return;

      const { data: bookings } = await supabase.from("bookings").select("id, booking_type").eq("customer_id", uid);
      const bookingIds = (bookings ?? []).map((b: any) => b.id);
      const typeByBooking = new Map((bookings ?? []).map((b: any) => [b.id, b.booking_type ?? "single"]));

      const [{ data: pays }, { data: points }] = await Promise.all([
        bookingIds.length
          ? supabase
              .from("payments")
              .select("id, booking_id, total_amount, status, created_at")
              .in("booking_id", bookingIds)
              .order("created_at", { ascending: false })
          : Promise.resolve({ data: [] as any[] }),
        supabase
          .from("customer_points_history")
          .select("id, points, status, note, created_at")
          .eq("customer_id", uid)
          .order("created_at", { ascending: false }),
      ]);

      const payRows: Row[] = (pays ?? []).map((p: any) => {
        const t = String(typeByBooking.get(p.booking_id) ?? "single");
        const label = t.charAt(0).toUpperCase() + t.slice(1);
        return {
          id: `pay-${p.id}`,
          title: `Booking ${label}`,
          at: p.created_at,
          amount: Number(p.total_amount ?? 0),
          direction: "out",
          kind: "payment",
        };
      });

      const pointRows: Row[] = (points ?? []).map((r: any) => {
        const inbound = String(r.status ?? "").toLowerCase() === "in";
        return {
          id: `pt-${r.id}`,
          title: r.note || `${inbound ? "Points earned" : "Points used"} ${r.points}`,
          at: r.created_at,
          amount: pointsToIdr(Number(r.points ?? 0)),
          direction: inbound ? "in" : "out",
          kind: "points",
        };
      });

      setRows([...payRows, ...pointRows].sort((a, b) => +new Date(b.at) - +new Date(a.at)));
    } catch (e) {
      logErrorToServer({ error: e, tag: "CustomerTransactions:load" });
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load(true);
    setRefreshing(false);
  }, [load]);

  const visible = useMemo(() => {
    const days = RANGES.find((r) => r.key === range)?.days ?? null;
    if (!days) return rows;
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    return rows.filter((r) => +new Date(r.at) >= cutoff);
  }, [rows, range]);

  return (
    <View style={{ flex: 1 }}>
      <HeaderActions backTo="back" title="Transaction History" hideChat forceDark />

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: H_PAD, paddingTop: headerTop, paddingBottom: hp("6%") }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} colors={[C.primary]} />
        }
      >
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => setRangeOpen((v) => !v)}
          style={{
            // Figma: chip "Date" menempel di kanan, di atas daftar transaksi.
            alignSelf: "flex-end",
            flexDirection: "row",
            alignItems: "center",
            gap: cw(2),
            backgroundColor: C.surface,
            borderRadius: cw(2.4),
            paddingHorizontal: cw(3.5),
            paddingVertical: cw(2.4),
            marginBottom: hp("2%"),
          }}
        >
          <Text style={{ fontFamily: F.body, fontSize: cw(3.2), color: C.textPrimary }}>
            {range === "all" ? "Date" : RANGES.find((r) => r.key === range)?.label}
          </Text>
          <ChevronDownIcon size={cw(4)} color={C.textSecondary} />
        </TouchableOpacity>

        {rangeOpen ? (
          <View style={{ backgroundColor: C.surface, borderRadius: cw(2.4), marginBottom: hp("2%") }}>
            {RANGES.map((r) => (
              <TouchableOpacity
                key={r.key}
                activeOpacity={0.85}
                onPress={() => {
                  setRange(r.key);
                  setRangeOpen(false);
                }}
                style={{ paddingHorizontal: cw(3.5), paddingVertical: cw(3) }}
              >
                <Text
                  style={{
                    fontFamily: F.body,
                    fontSize: cw(3.2),
                    color: r.key === range ? C.primary : C.textPrimary,
                  }}
                >
                  {r.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        ) : null}

        {loading && rows.length === 0 ? (
          <ActivityIndicator color={C.primary} style={{ marginTop: hp("6%") }} />
        ) : visible.length === 0 ? (
          <Text
            style={{
              fontFamily: F.body,
              fontSize: cw(3.3),
              color: C.textSecondary,
              textAlign: "center",
              marginTop: hp("10%"),
            }}
          >
            No transactions yet.
          </Text>
        ) : (
          visible.map((r) => {
            const Icon = r.kind === "points" ? PointsIcon : BookingIcon;
            return (
              <View
                key={r.id}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: cw(3),
                  backgroundColor: C.surface,
                  borderRadius: cw(3),
                  padding: cw(3.5),
                  marginBottom: hp("1.3%"),
                }}
              >
                {/* Figma: badge kotak gold-tint, ikon sesuai jenis transaksi
                    (nota untuk booking, koin untuk poin) — bukan panah masuk/keluar. */}
                <View
                  style={{
                    width: cw(9),
                    height: cw(9),
                    borderRadius: cw(2.2),
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: C.primarySurface,
                  }}
                >
                  <Icon size={cw(4.6)} color={C.primary} />
                </View>

                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.4), color: C.textPrimary }}>
                    {r.title}
                  </Text>
                  <Text style={{ fontFamily: F.body, fontSize: cw(2.9), color: C.textSecondary, marginTop: cw(0.6) }}>
                    {formatWhen(r.at)}
                  </Text>
                </View>

                <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.5), color: C.textPrimary }}>
                  {formatIdr(r.amount)}
                </Text>
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}
