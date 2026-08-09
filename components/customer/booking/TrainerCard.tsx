// components/customer/booking/TrainerCard.tsx — Figma_Customer/Home/Checkout*.png
// Figma memisahkan dua kartu: identitas coach, lalu kategori + durasi.
import React from "react";
import { View, Text, Image } from "react-native";

import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import { heightPercentageToDP as hp } from "react-native-responsive-screen";
import { CategoryIcon, getCategoryAccent } from "@lib/icons/categoryIcon";
import { svgIcon } from "@lib/icons";
import StarSvg from "@icons/star.svg";
import ClockSvg from "@icons/clock.svg";

const StarIcon = svgIcon(StarSvg);
const ClockIcon = svgIcon(ClockSvg);

type CoachSummary = {
  id: string;
  name: string;
  avatar_url: string | null;
  rating: number;
  base_price?: number | null;
  category_label?: string | null;
  review_count?: number;
};

type Props = {
  coach: CoachSummary | null;
  serviceCategoryName?: string | null;
  durationMinutes?: number | null;
  priceFallback: number;
};

export const CoachCard: React.FC<Props> = ({ coach, serviceCategoryName, durationMinutes }) => {
  if (!coach) {
    return (
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          backgroundColor: C.surface,
          borderRadius: cw(3.2),
          padding: cw(3.6),
          marginBottom: hp("1.6%"),
        }}
      >
        <View style={{ width: cw(11), height: cw(11), borderRadius: cw(5.5), backgroundColor: C.surfaceAlt }} />
        <View style={{ flex: 1, marginLeft: cw(3), gap: cw(1.6) }}>
          <View style={{ width: "60%", height: cw(3.4), borderRadius: 4, backgroundColor: C.surfaceAlt }} />
          <View style={{ width: "30%", height: cw(2.8), borderRadius: 4, backgroundColor: C.surfaceAlt }} />
        </View>
      </View>
    );
  }

  const categoryName = serviceCategoryName || coach.category_label || null;
  const accent = getCategoryAccent(categoryName);

  return (
    <>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          backgroundColor: C.surface,
          borderRadius: cw(3.2),
          padding: cw(3.6),
          marginBottom: hp("1.2%"),
        }}
      >
        <Image
          source={{
            uri: coach.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(coach.name)}`,
          }}
          style={{ width: cw(11), height: cw(11), borderRadius: cw(5.5), backgroundColor: C.surfaceAlt }}
        />
        <View style={{ flex: 1, marginLeft: cw(3) }}>
          <Text numberOfLines={1} style={{ fontFamily: F.bodyMedium, fontSize: cw(4.2), color: C.textPrimary }}>
            {coach.name}
          </Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: cw(1.2), marginTop: cw(1) }}>
            <StarIcon size={cw(3.4)} color={C.primary} />
            <Text style={{ fontFamily: F.body, fontSize: cw(3.2), color: C.textPrimary }}>
              {coach.rating ? coach.rating.toFixed(0) : "-"}
              <Text style={{ color: C.textSecondary }}> ({coach.review_count ?? 0})</Text>
            </Text>
          </View>
        </View>
      </View>

      {categoryName ? (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: C.surface,
            borderRadius: cw(3.2),
            paddingVertical: cw(3),
            paddingHorizontal: cw(3.6),
            marginBottom: hp("1.6%"),
          }}
        >
          <CategoryIcon name={categoryName} size={cw(7.4)} />
          <Text
            numberOfLines={1}
            style={{ flex: 1, fontFamily: F.bodyMedium, fontSize: cw(4), color: accent.main, marginLeft: cw(2.6) }}
          >
            {categoryName}
          </Text>
          {durationMinutes ? (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: cw(1.2),
                backgroundColor: accent.surface,
                borderRadius: cw(1.8),
                paddingHorizontal: cw(2),
                paddingVertical: cw(1),
              }}
            >
              <ClockIcon size={cw(3.2)} color={accent.main} />
              <Text style={{ fontFamily: F.body, fontSize: cw(2.8), color: accent.main }}>{durationMinutes} m</Text>
            </View>
          ) : null}
        </View>
      ) : null}
    </>
  );
};

export default CoachCard;
