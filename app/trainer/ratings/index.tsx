// app/trainer/ratings/index.tsx
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { View, Text, Image, ScrollView, ActivityIndicator, RefreshControl } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { StarIcon } from "react-native-heroicons/solid";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import HeaderActions, { useHeaderContentTop } from "@ui/BackChatHeader";
import { C, F } from "@components/auth/AuthTokens";
import { getGroupStyleByHash } from "@components/auth/categoryGroupStyle";
import { useAuthUserId } from "@hooks/useAuthUserId";
import { supabase } from "@lib/supabase";
import { logErrorToServer } from "@lib/errorLogger";
import { queryWithFallback } from "@lib/db/gracefulQuery";

type ReviewRow = {
  id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  customer_name: string;
  customer_avatar: string | null;
  category_name: string | null;
};

export default function MyRatingsScreen() {
  const headerTop = useHeaderContentTop();
  const { userId } = useAuthUserId();
  const [reviews, setReviews] = useState<ReviewRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!userId) return;
    // Sumber rating = training_feedbacks (diisi customer lewat layar Training Feedback saat
    // konfirmasi sesi selesai). Tabel trainer_reviews tidak pernah diisi alur mana pun,
    // jadi layar ini selalu kosong ketika membacanya.
    const COLS = "id, trainer_rating, trainer_feedback, created_at, customer_id, booking_id";
    // `hidden_at` baru ada setelah migrasi moderasi; tanpa jaring ini layar
    // rating jadi kosong di database yang belum dimigrasi.
    const { data, error } = await queryWithFallback<any[]>(
      "training_feedbacks.hidden_at",
      () =>
        supabase
          .from("training_feedbacks")
          .select(COLS)
          .is("hidden_at", null)
          .eq("trainer_id", userId)
          .order("created_at", { ascending: false }),
      () =>
        supabase
          .from("training_feedbacks")
          .select(COLS)
          .eq("trainer_id", userId)
          .order("created_at", { ascending: false })
    );
    if (error) { logErrorToServer({ error, tag: "MyRatingsScreen:load" }); setReviews([]); return; }

    const rows = data ?? [];
    const customerIds = Array.from(new Set(rows.map((r: any) => r.customer_id)));
    const bookingIds = Array.from(new Set(rows.map((r: any) => r.booking_id).filter(Boolean)));

    const [{ data: profiles }, { data: bookings }] = await Promise.all([
      customerIds.length ? supabase.from("profiles").select("id, full_name, avatar_url").in("id", customerIds) : Promise.resolve({ data: [] as any[] }),
      bookingIds.length ? supabase.from("bookings").select("id, service_category_id").in("id", bookingIds) : Promise.resolve({ data: [] as any[] }),
    ]);

    const categoryIds = Array.from(new Set((bookings ?? []).map((b: any) => b.service_category_id).filter(Boolean)));
    const { data: cats } = categoryIds.length
      ? await supabase.from("service_categories").select("id, name").in("id", categoryIds)
      : { data: [] as any[] };

    const profileMap = new Map((profiles ?? []).map((p: any) => [p.id, p]));
    const catByBooking = new Map(
      (bookings ?? []).map((b: any) => [b.id, (cats ?? []).find((c: any) => c.id === b.service_category_id)?.name ?? null])
    );

    setReviews(rows.map((r: any) => ({
      id: r.id,
      rating: r.trainer_rating,
      comment: r.trainer_feedback,
      created_at: r.created_at,
      customer_name: profileMap.get(r.customer_id)?.full_name ?? "Customer",
      customer_avatar: profileMap.get(r.customer_id)?.avatar_url ?? null,
      category_name: r.booking_id ? catByBooking.get(r.booking_id) ?? null : null,
    })));
  }, [userId]);

  useEffect(() => {
    (async () => {
      try {
        await load();
      } finally {
        setLoading(false);
      }
    })();
  }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const avgRating = useMemo(() => {
    if (!reviews.length) return 0;
    return reviews.reduce((s, r) => s + r.rating, 0) / reviews.length;
  }, [reviews]);

  return (
    <LinearGradient colors={[C.bg, C.bg]} style={{ flex: 1, paddingHorizontal: wp(5) }}>
      <HeaderActions backTo="/trainer/profile" title="My Ratings" hideChat forceDark />

      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: headerTop, marginBottom: hp(2.5) }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <StarIcon size={28} color={C.primary} />
          <Text style={{ color: C.textPrimary, fontSize: 26, fontWeight: "800" }}>{Math.round(avgRating)}</Text>
        </View>
        <Text style={{ color: C.textSecondary }}>{reviews.length} Ratings</Text>
      </View>

      {loading ? (
        <ActivityIndicator color={C.primary} />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: hp(4) }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} colors={[C.primary]} />}
        >
          {reviews.length === 0 ? (
            <Text style={{ color: C.textMuted, textAlign: "center", marginTop: hp(4) }}>
              Belum ada rating dari customer.
            </Text>
          ) : (
            reviews.map((r) => {
              const gs = r.category_name ? getGroupStyleByHash(r.category_name) : null;
              return (
                <View key={r.id} style={{ backgroundColor: C.surface, borderRadius: 16, padding: 14, marginBottom: 12 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <Image
                        source={{ uri: r.customer_avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(r.customer_name)}&background=2b2b2b&color=facc15` }}
                        style={{ width: 32, height: 32, borderRadius: 16 }}
                      />
                      <View>
                        <Text style={{ color: C.textPrimary, fontWeight: "600" }}>{r.customer_name}</Text>
                        <Text style={{ color: C.textMuted, fontSize: 11 }}>
                          {new Date(r.created_at).toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "2-digit" })}
                        </Text>
                      </View>
                    </View>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                      <StarIcon size={14} color={C.primary} />
                      <Text style={{ color: C.textPrimary, fontWeight: "700" }}>{r.rating}</Text>
                    </View>
                  </View>
                  {!!r.comment && <Text style={{ color: C.textSecondary, fontSize: 13, lineHeight: 18, marginBottom: 8 }}>{r.comment}</Text>}
                  {!!r.category_name && gs && (
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", backgroundColor: gs.bg, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 }}>
                      <gs.Icon size={12} color={gs.fg} />
                      <Text style={{ color: gs.fg, fontSize: 11 }}>{r.category_name}</Text>
                    </View>
                  )}
                </View>
              );
            })
          )}
        </ScrollView>
      )}
    </LinearGradient>
  );
}
