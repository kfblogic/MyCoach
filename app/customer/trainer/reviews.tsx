// app/customer/trainer/reviews.tsx — Figma_Customer/Home/Review.png
import React from "react";
import { View, Text, ScrollView, Image, TouchableOpacity, RefreshControl } from "react-native";
import { useLocalSearchParams } from "expo-router";

import HeaderActions, { useHeaderContentTop } from "@ui/BackChatHeader";
import { CategoryLoader } from "@ui/CategoryLoader";
import { useCoachReviews, getReportPhotoUrl } from "@hooks/useCoachReviews";
import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import { heightPercentageToDP as hp } from "react-native-responsive-screen";
import { CategoryIcon, getCategoryAccent } from "@lib/icons/categoryIcon";
import { svgIcon } from "@lib/icons";
import StarSvg from "@icons/star.svg";

const StarIcon = svgIcon(StarSvg);
const H_PAD = cw(4.3);
const DEFAULT_AVATAR = "https://ui-avatars.com/api/?background=1C1C1C&color=EFD36A&name=U";

function formatReviewDate(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const sameDay = d.toDateString() === today.toDateString();
  if (sameDay) return "Today";
  const yesterday = new Date(today.getTime() - 86400000);
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yy = String(d.getFullYear()).slice(2);
  return `${dd}/${mm}/${yy}`;
}

export default function CoachReviews() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const headerTop = useHeaderContentTop();
  const { reviews, total, loading, loadingMore, loadMore, reload } = useCoachReviews(id);
  const [refreshing, setRefreshing] = React.useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <HeaderActions backTo="back" title="Review" forceDark hideChat />

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: H_PAD, paddingTop: headerTop, paddingBottom: hp("6%") }}
        showsVerticalScrollIndicator={false}
        onScroll={({ nativeEvent }) => {
          const nearEnd =
            nativeEvent.layoutMeasurement.height + nativeEvent.contentOffset.y >=
            nativeEvent.contentSize.height - 80;
          if (nearEnd) void loadMore();
        }}
        scrollEventThrottle={200}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} colors={[C.primary]} />
        }
      >
        {loading && reviews.length === 0 ? (
          <View style={{ paddingVertical: hp("6%") }}>
            <CategoryLoader size={150} label="Memuat review…" />
          </View>
        ) : reviews.length === 0 ? (
          <Text
            style={{
              fontFamily: F.body,
              fontSize: cw(3.4),
              color: C.textSecondary,
              textAlign: "center",
              marginTop: hp("8%"),
            }}
          >
            No reviews yet.
          </Text>
        ) : (
          reviews.map((review) => {
            const accent = getCategoryAccent(review.category_name);
            return (
              <View
                key={review.id}
                style={{
                  backgroundColor: C.surface,
                  borderRadius: cw(3.2),
                  padding: cw(3.6),
                  marginBottom: hp("1.4%"),
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <Image
                    source={{ uri: review.customer_avatar || DEFAULT_AVATAR }}
                    style={{ width: cw(8.4), height: cw(8.4), borderRadius: cw(4.2), backgroundColor: C.surfaceAlt }}
                  />
                  <Text
                    numberOfLines={1}
                    style={{ fontFamily: F.bodyMedium, fontSize: cw(3.9), color: C.textPrimary, marginLeft: cw(2.4) }}
                  >
                    {review.customer_name}
                  </Text>
                  <Text style={{ fontFamily: F.body, fontSize: cw(2.9), color: C.textMuted, marginLeft: cw(2), flex: 1 }}>
                    {formatReviewDate(review.created_at)}
                  </Text>
                  <StarIcon size={cw(3.6)} color={C.primary} />
                  <Text style={{ fontFamily: F.bodyMedium, fontSize: cw(3.4), color: C.textPrimary, marginLeft: cw(1) }}>
                    {review.rating}
                  </Text>
                </View>

                {review.comment ? (
                  <Text
                    style={{
                      fontFamily: F.body,
                      fontSize: cw(3.4),
                      color: C.textSecondary,
                      lineHeight: cw(5),
                      marginTop: cw(2.4),
                    }}
                  >
                    {review.comment}
                  </Text>
                ) : null}

                {review.category_name ? (
                  <View
                    style={{
                      alignSelf: "flex-start",
                      flexDirection: "row",
                      alignItems: "center",
                      gap: cw(1.2),
                      backgroundColor: accent.surface,
                      borderRadius: cw(2),
                      paddingHorizontal: cw(2.4),
                      paddingVertical: cw(1.2),
                      marginTop: cw(2.4),
                    }}
                  >
                    <CategoryIcon name={review.category_name} size={cw(3.8)} />
                    <Text style={{ fontFamily: F.body, fontSize: cw(2.9), color: accent.main }}>
                      {review.category_name}
                    </Text>
                  </View>
                ) : null}

                {review.photos.length ? (
                  <View style={{ flexDirection: "row", gap: cw(2), marginTop: cw(2.6) }}>
                    {review.photos.slice(0, 4).map((path) => (
                      <Image
                        key={path}
                        source={{ uri: getReportPhotoUrl(path) }}
                        style={{
                          width: cw(13),
                          height: cw(13),
                          borderRadius: cw(2),
                          backgroundColor: C.surfaceAlt,
                        }}
                      />
                    ))}
                  </View>
                ) : null}
              </View>
            );
          })
        )}

        {loadingMore ? (
          <Text style={{ fontFamily: F.body, fontSize: cw(3.2), color: C.textMuted, textAlign: "center" }}>
            Memuat…
          </Text>
        ) : reviews.length > 0 && reviews.length < total ? (
          <TouchableOpacity onPress={() => void loadMore()} style={{ paddingVertical: cw(3) }}>
            <Text style={{ fontFamily: F.bodyMedium, fontSize: cw(3.4), color: C.primary, textAlign: "center" }}>
              Load more
            </Text>
          </TouchableOpacity>
        ) : null}
      </ScrollView>
    </View>
  );
}
