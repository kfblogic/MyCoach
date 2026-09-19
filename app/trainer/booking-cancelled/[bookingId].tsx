// Cancelled booking detail — full-screen (bukan bottom sheet, sesuai Figma
// Bookings/Cancelled.png) khusus untuk booking yang statusnya cancelled.
// Ditrigger dari trainer/history saat tap kartu section "Cancelled".

import { resolveCustomerCode } from "@lib/customer/resolveCustomerCode";
import React, { useCallback, useEffect, useState } from "react";
import {
  View, Text, TouchableOpacity, ScrollView, ActivityIndicator, Image, RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { BackIconFigma as ArrowLeftIcon, LocationIcon as MapPinIcon } from "@lib/icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { useTheme } from "@hooks/useTheme";
import { supabase } from "@lib/supabase";
import { formatSessionDate } from "@lib/formatSessionDate";
import { C } from "@components/auth/AuthTokens";
import { openMapsNavigation } from "@lib/openMapsNavigation";

type SessionRow = { date: string; time: string; status?: string };

type Participant = { name: string; avatar: string };

type CancelledBooking = {
  categoryName: string;
  durationMinutes: number;
  bookingType: string;
  address: { name?: string; address?: string; latitude?: number; longitude?: number } | null;
  sessions: SessionRow[];
  totalAmount: number;
  participants: Participant[];
};

const getInitials = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("");

export default function CancelledBookingDetail() {
  const router = useRouter();
  const { colors } = useTheme();
  const { bookingId } = useLocalSearchParams<{ bookingId: string }>();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [data, setData] = useState<CancelledBooking | null>(null);

  const loadData = useCallback(async (silent = false) => {
      if (!bookingId) return;
      if (!silent) setLoading(true);
      try {
        const { data: booking } = await supabase
          .from("bookings")
          .select("id, trainer_id, customer_id, service_category_id, sessions, address, booking_type, members")
          .eq("id", bookingId)
          .maybeSingle();

        if (!booking) { setData(null); return; }

        const [{ data: category }, { data: avail }, { data: payment }] = await Promise.all([
          booking.service_category_id
            ? supabase.from("service_categories").select("name").eq("id", booking.service_category_id).maybeSingle()
            : Promise.resolve({ data: null }),
          booking.service_category_id
            ? supabase.from("trainer_availability").select("session_duration_minutes")
                .eq("trainer_id", booking.trainer_id).eq("service_category_id", booking.service_category_id)
                .maybeSingle()
            : Promise.resolve({ data: null }),
          supabase.from("payments").select("total_amount").eq("booking_id", bookingId)
            .order("created_at", { ascending: false }).limit(1).maybeSingle(),
        ]);

        let participants: Participant[] = [];
        const memberIds: string[] = booking.members?.member_ids ?? [];
        if (booking.booking_type && booking.booking_type !== "single" && memberIds.length) {
          for (const code of memberIds) {
            const { data: customerRow } = await resolveCustomerCode(code);
            if (!customerRow) continue;
            const { data: profile } = await supabase
              .from("profiles_public").select("full_name, avatar_url").eq("id", String(customerRow.id)).maybeSingle();
            const name = profile?.full_name || `Customer`;
            participants.push({
              name,
              avatar: profile?.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(getInitials(name))}`,
            });
          }
        }

        setData({
          categoryName: category?.name || "Training",
          durationMinutes: avail?.session_duration_minutes ?? 60, // ponytail: fallback 60m kalau trainer_availability belum ada row
          bookingType: booking.booking_type || "single",
          address: booking.address || null,
          sessions: (booking.sessions ?? []) as SessionRow[],
          totalAmount: Number(payment?.total_amount ?? 0),
          participants,
        });
      } finally {
        if (!silent) setLoading(false);
      }
  }, [bookingId]);

  useEffect(() => { loadData(); }, [loadData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadData(true);
    setRefreshing(false);
  }, [loadData]);

  return (
    <LinearGradient colors={[C.bg, C.bg]} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={{ paddingHorizontal: wp("5%"), paddingTop: hp("1%") }}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={{
              width: wp("11%"), height: wp("11%"), borderRadius: 999,
              backgroundColor: colors.iconSurface, borderWidth: 1, borderColor: colors.border,
              alignItems: "center", justifyContent: "center",
            }}
          >
            <ArrowLeftIcon size={wp("5.5%")} color={colors.text} />
          </TouchableOpacity>
        </View>

        {loading ? (
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
            <ActivityIndicator color="#E7CA66" />
          </View>
        ) : !data ? (
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24 }}>
            <Text style={{ color: colors.subtext }}>Booking tidak ditemukan.</Text>
          </View>
        ) : (
          <ScrollView
            contentContainerStyle={{ padding: wp("5%"), paddingTop: hp("2%") }}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#E7CA66" colors={["#E7CA66"]} />}
          >
            <View style={{
              alignSelf: "flex-start", backgroundColor: "#E5675722", borderRadius: 999,
              paddingHorizontal: 16, paddingVertical: 7, marginBottom: hp("2%"),
            }}>
              <Text style={{ color: "#EF4444", fontWeight: "700", fontSize: 13 }}>Cancelled</Text>
            </View>

            {!!data.address && (
              <View style={{
                backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.border,
                padding: 16, marginBottom: hp("1.5%"),
              }}>
                <Text style={{ color: colors.subtext, fontSize: 12, marginBottom: 4 }}>Address</Text>
                <Text style={{ color: colors.text, fontSize: 14, fontWeight: "600", lineHeight: 20 }}>
                  {data.address.address || "-"}
                </Text>
                {!!data.address.name && (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 8 }}>
                    <MapPinIcon size={14} color={colors.subtext} />
                    <Text style={{ color: colors.subtext, fontSize: 12 }}>{data.address.name}</Text>
                  </View>
                )}
                {data.address.latitude != null && data.address.longitude != null && (
                  <TouchableOpacity
                    onPress={() => openMapsNavigation(data.address!.latitude!, data.address!.longitude!, data.address!.name)}
                    style={{ alignSelf: "flex-end", flexDirection: "row", alignItems: "center", gap: 6, marginTop: 10, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 10, backgroundColor: "#E7CA6620" }}
                  >
                    <MapPinIcon size={13} color="#E7CA66" />
                    <Text style={{ color: "#E7CA66", fontSize: 12, fontWeight: "700" }}>Buka di Maps</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}

            <View style={{
              backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.border,
              padding: 16, marginBottom: hp("1.5%"),
            }}>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <Text style={{ color: "#E7CA66", fontWeight: "700", fontSize: 15 }}>{data.categoryName}</Text>
                <View style={{
                  backgroundColor: colors.surfaceMuted, borderRadius: 999,
                  paddingHorizontal: 10, paddingVertical: 4,
                }}>
                  <Text style={{ color: colors.subtext, fontSize: 12 }}>⏱ {data.durationMinutes} m</Text>
                </View>
              </View>

              {data.bookingType !== "single" && (
                <>
                  <Text style={{ color: colors.subtext, fontSize: 13, marginTop: 10, textTransform: "capitalize" }}>
                    {data.bookingType} · For {data.participants.length || "-"} people
                  </Text>
                  {data.participants.length > 0 && (
                    <View style={{ flexDirection: "row", gap: 16, marginTop: 10, flexWrap: "wrap" }}>
                      {data.participants.map((p, i) => (
                        <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                          <Image
                            source={{ uri: p.avatar }}
                            style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: colors.surfaceMuted }}
                          />
                          <Text style={{ color: colors.text, fontSize: 12 }}>{p.name}</Text>
                        </View>
                      ))}
                    </View>
                  )}
                </>
              )}
            </View>

            <View style={{
              backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.border,
              marginBottom: hp("1.5%"), overflow: "hidden",
            }}>
              {data.sessions.map((s, i) => (
                <View
                  key={i}
                  style={{
                    padding: 14,
                    borderBottomWidth: i < data.sessions.length - 1 ? 1 : 0,
                    borderBottomColor: colors.border,
                  }}
                >
                  <Text style={{ color: colors.subtext, fontSize: 12, marginBottom: 3 }}>Session {i + 1}</Text>
                  <Text style={{ color: colors.text, fontSize: 14, fontWeight: "600" }}>
                    {formatSessionDate(s.date, s.time)}
                  </Text>
                </View>
              ))}
            </View>

            <View style={{
              backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.border,
              padding: 16, flexDirection: "row", alignItems: "center", justifyContent: "space-between",
            }}>
              <Text style={{ color: colors.subtext, fontSize: 14 }}>Total</Text>
              <Text style={{ color: colors.text, fontWeight: "700", fontSize: 16 }}>
                Rp {data.totalAmount.toLocaleString("id-ID")}
              </Text>
            </View>
          </ScrollView>
        )}
      </SafeAreaView>
    </LinearGradient>
  );
}
