// app/trainer/ratings/index.tsx
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { View, Text, Image, ScrollView, ActivityIndicator, RefreshControl } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { StarIcon } from "react-native-heroicons/solid";
import HeaderActions from "@ui/BackChatHeader";
import { useTheme } from "@hooks/useTheme";
import { useAuthUserId } from "@hooks/useAuthUserId";
import { supabase } from "@lib/supabase";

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
  const { colors } = useTheme();
  const { userId } = useAuthUserId();
  const [reviews, setReviews] = useState<ReviewRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!userId) return;
    // Sumber rating = training_feedbacks (diisi customer lewat layar Training Feedback saat
    // konfirmasi sesi selesai). Tabel trainer_reviews tidak pernah diisi alur mana pun,
    // jadi layar ini selalu kosong ketika membacanya.
    const { data, error } = await supabase
      .from("training_feedbacks")
      .select("id, trainer_rating, trainer_feedback, created_at, customer_id, booking_id")
      .eq("trainer_id", userId)
      .order("created_at", { ascending: false });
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
    <LinearGradient colors={colors.gradient} style={{ flex: 1, paddingTop: 50, paddingHorizontal: 16 }}>
      <HeaderActions backTo="/trainer/profile" />
      <Text style={{ color: colors.text, fontSize: 20, fontWeight: "700", textAlign: "center", marginTop: 40, marginBottom: 24 }}>
        My Ratings
      </Text>

      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <StarIcon size={26} color="#E7CA66" />
          <Text style={{ color: colors.text, fontSize: 24, fontWeight: "800" }}>{avgRating.toFixed(1)}</Text>
        </View>
        <Text style={{ color: colors.subtext }}>{reviews.length} Ratings</Text>
      </View>

      {loading ? (
        <ActivityIndicator color="#E7CA66" />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#E7CA66" colors={["#E7CA66"]} />}
        >
          {reviews.length === 0 ? (
            <Text style={{ color: colors.subtext, fontStyle: "italic", textAlign: "center", marginTop: 20 }}>
              Belum ada rating dari customer.
            </Text>
          ) : (
            reviews.map((r) => (
              <View key={r.id} style={{ backgroundColor: colors.surface, borderRadius: 14, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: colors.border }}>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <Image
                      source={{ uri: r.customer_avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(r.customer_name)}&background=2b2b2b&color=facc15` }}
                      style={{ width: 32, height: 32, borderRadius: 16 }}
                    />
                    <View>
                      <Text style={{ color: colors.text, fontWeight: "600" }}>{r.customer_name}</Text>
                      <Text style={{ color: colors.subtext, fontSize: 11 }}>
                        {new Date(r.created_at).toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "2-digit" })}
                      </Text>
                    </View>
                  </View>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                    <StarIcon size={14} color="#E7CA66" />
                    <Text style={{ color: colors.text, fontWeight: "700" }}>{r.rating}</Text>
                  </View>
                </View>
                {!!r.comment && <Text style={{ color: colors.subtext, fontSize: 13, lineHeight: 18, marginBottom: 8 }}>{r.comment}</Text>}
                {!!r.category_name && (
                  <View style={{ alignSelf: "flex-start", backgroundColor: colors.iconSurface, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 }}>
                    <Text style={{ color: "#E7CA66", fontSize: 11 }}>{r.category_name}</Text>
                  </View>
                )}
              </View>
            ))
          )}
        </ScrollView>
      )}
    </LinearGradient>
  );
}
