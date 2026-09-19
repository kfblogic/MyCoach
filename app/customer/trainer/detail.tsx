// app/customer/trainer/detail.tsx — Figma_Customer/Home/Coach Profile.png
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Image,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
  Linking,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { svgIcon } from "@lib/icons";
import VerifiedSvg from "@icons/verified.svg";
import StarSvg from "@icons/star.svg";
import ChatSvg from "@icons/chat.svg";
import ClockSvg from "@icons/clock.svg";
import CertificationSvg from "@icons/certification.svg";
import LocationSvg from "@icons/location.svg";

// Ikon Figma (assets/icons) menggantikan padanan heroicons di layar ini.
const CheckBadgeIcon = svgIcon(VerifiedSvg);
const StarIcon = svgIcon(StarSvg);
const ChatBubbleOvalLeftIcon = svgIcon(ChatSvg);
const ClockIcon = svgIcon(ClockSvg);
const DocumentTextIcon = svgIcon(CertificationSvg);
const MapPinIcon = svgIcon(LocationSvg);
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import HeaderActions, { useHeaderContentTop } from "@ui/BackChatHeader";
import { CategoryLoader } from "@ui/CategoryLoader";
import { showAppAlert } from "@components/ui/AppAlert";
import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import { useTranslation } from "@lib/i18n/useTranslation";
import { CategoryIcon, hasCategoryIcon, getCategoryAccent } from "@lib/icons/categoryIcon";
import { useCoachProfile } from "@hooks/useCoachProfile";
import { getVideoPublicUrl } from "@lib/trainer/videoActions";
import { getPhotoPublicUrl } from "@lib/trainer/photoActions";

const DEFAULT_AVATAR = "https://i.pravatar.cc/300?img=15";

function rupiah(v: number | null): string {
  if (typeof v !== "number") return "-";
  return v.toLocaleString("id-ID");
}

function SectionHeader({ title, onSeeAll }: { title: string; onSeeAll?: () => void }) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: hp("1.4%"),
        marginTop: hp("2.5%"),
      }}
    >
      <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(4.2), color: C.textPrimary }}>{title}</Text>
      {onSeeAll ? (
        <TouchableOpacity onPress={onSeeAll} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Text style={{ fontFamily: F.body, fontSize: cw(3.2), color: C.textSecondary }}>See All</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

function Chip({ icon, label }: { icon?: React.ReactNode; label: string }) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: cw(1.5),
        backgroundColor: C.surface,
        borderRadius: cw(2),
        paddingHorizontal: cw(3),
        paddingVertical: cw(1.8),
        marginRight: wp("2%"),
        marginBottom: hp("1%"),
      }}
    >
      {icon}
      <Text style={{ fontFamily: F.body, fontSize: cw(2.9), color: C.textPrimary }}>{label}</Text>
    </View>
  );
}

export default function CoachProfileScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { basics, certificates, reviews, reviewCount, videos, photos, services, loading, reload } =
    useCoachProfile(id);

  const insets = useSafeAreaInsets();
  const headerTop = useHeaderContentTop();
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  }, [reload]);

  const openChat = () =>
    router.push({
      pathname: "/customer/message",
      params: { trainerId: String(id), otherName: basics?.fullName ?? "Coach", meRole: "customer" },
    });

  if (loading && !basics) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <CategoryLoader />
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <HeaderActions backTo="back" title="Coach Profile" forceDark hideChat />

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: wp("5%"),
          paddingTop: headerTop,
          paddingBottom: hp("14%"),
        }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} colors={[C.primary]} />
        }
      >
        <Image
          source={{ uri: basics?.avatarUrl || DEFAULT_AVATAR }}
          style={{ width: wp("28%"), height: wp("28%"), borderRadius: cw(3), backgroundColor: C.surface }}
        />

        <View style={{ flexDirection: "row", alignItems: "center", gap: cw(2), marginTop: hp("1.5%") }}>
          <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(5.6), color: C.textPrimary }}>
            {basics?.fullName}
          </Text>
          <CheckBadgeIcon size={cw(5)} color={C.primary} />
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", gap: cw(2), marginTop: cw(1) }}>
          {basics?.yearsExperience ? (
            <Text style={{ fontFamily: F.body, fontSize: cw(3.1), color: C.textSecondary }}>
              {basics.yearsExperience} Experience
            </Text>
          ) : null}
          <Text style={{ color: C.textMuted }}>•</Text>
          <StarIcon size={cw(3.4)} color={C.primary} />
          <Text style={{ fontFamily: F.body, fontSize: cw(3.1), color: C.textPrimary }}>
            {loading
              ? "…"
              : `${basics?.rating != null ? basics.rating.toFixed(0) : "0"} (${reviewCount})`}
          </Text>
        </View>

        {basics?.bio ? (
          <Text
            style={{
              fontFamily: F.body,
              fontSize: cw(3.2),
              color: C.textSecondary,
              lineHeight: cw(5),
              marginTop: hp("1.5%"),
            }}
          >
            {basics.bio}
          </Text>
        ) : null}

        <View style={{ flexDirection: "row", flexWrap: "wrap", marginTop: hp("1.5%") }}>
          {basics?.city ? <Chip icon={<MapPinIcon size={cw(3.4)} color={C.textSecondary} />} label={basics.city} /> : null}
          {basics?.instagram ? <Chip label={`@${basics.instagram.replace(/^@/, "")}`} /> : null}
          {basics?.tiktok ? <Chip label={`@${basics.tiktok.replace(/^@/, "")}`} /> : null}
        </View>

        {certificates.length ? (
          <>
            <SectionHeader title={t("cCoach", "certification")} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {certificates.map((cert, i) => (
                <View
                  key={`${cert.title}-${i}`}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: cw(2),
                    backgroundColor: C.surface,
                    borderRadius: cw(2.5),
                    paddingHorizontal: cw(3),
                    paddingVertical: cw(2.4),
                    marginRight: wp("2%"),
                  }}
                >
                  {hasCategoryIcon(cert.category) ? (
                    <CategoryIcon name={cert.category} size={cw(6)} />
                  ) : (
                    <DocumentTextIcon size={cw(4.6)} color={C.primary} />
                  )}
                  <Text style={{ fontFamily: F.body, fontSize: cw(3.1), color: C.textPrimary }}>{cert.title}</Text>
                </View>
              ))}
            </ScrollView>
          </>
        ) : null}

        <SectionHeader
          title={t("cCoach", "review")}
          onSeeAll={
            reviews.length
              ? () => router.push({ pathname: "/customer/trainer/reviews", params: { id: String(id) } })
              : undefined
          }
        />
        {reviews.length === 0 ? (
          <Text style={{ fontFamily: F.body, fontSize: cw(3.1), color: C.textSecondary }}>{t("cCoach", "noReviews")}</Text>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {reviews.map((r) => (
              <View
                key={r.id}
                style={{
                  width: wp("72%"),
                  backgroundColor: C.surface,
                  borderRadius: cw(3),
                  padding: cw(3.5),
                  marginRight: wp("3%"),
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: cw(2) }}>
                  <Image
                    source={{ uri: r.customer_avatar || DEFAULT_AVATAR }}
                    style={{ width: cw(7), height: cw(7), borderRadius: cw(3.5) }}
                  />
                  <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.bodySemiBold, fontSize: cw(3.2), color: C.textPrimary }}>
                    {r.customer_name}
                  </Text>
                  <StarIcon size={cw(3.4)} color={C.primary} />
                  <Text style={{ fontFamily: F.body, fontSize: cw(3), color: C.textPrimary }}>{r.rating}</Text>
                </View>
                {r.comment ? (
                  <Text
                    numberOfLines={4}
                    style={{ fontFamily: F.body, fontSize: cw(3), color: C.textSecondary, marginTop: cw(2), lineHeight: cw(4.6) }}
                  >
                    {r.comment}
                  </Text>
                ) : null}
                {r.category_name ? (
                  <View
                    style={{
                      alignSelf: "flex-start",
                      flexDirection: "row",
                      alignItems: "center",
                      gap: cw(1.2),
                      backgroundColor: getCategoryAccent(r.category_name).surface,
                      borderRadius: cw(2),
                      paddingHorizontal: cw(2.4),
                      paddingVertical: cw(1.2),
                      marginTop: cw(2.5),
                    }}
                  >
                    <CategoryIcon name={r.category_name} size={cw(3.8)} />
                    <Text
                      style={{
                        fontFamily: F.body,
                        fontSize: cw(2.9),
                        color: getCategoryAccent(r.category_name).main,
                      }}
                    >
                      {r.category_name}
                    </Text>
                  </View>
                ) : null}
              </View>
            ))}
          </ScrollView>
        )}

        <SectionHeader
          title={`${services.length} ${services.length === 1 ? "Service" : "Services"}`}
          onSeeAll={
            services.length > 3
              ? () => router.push({ pathname: "/customer/trainer/services", params: { id: String(id) } })
              : undefined
          }
        />
        {services.map((s) => (
          // Layar lama punya satu tombol "Book Now" yang memilih service termurah.
          // Figma tidak punya tombol itu — daftar Services-lah yang bisa ditap,
          // jadi tiap kartu langsung membawa kategori yang dipilih ke checkout.
          <TouchableOpacity
            key={s.id}
            activeOpacity={0.85}
            onPress={() => {
              if (!s.isOpenNow) {
                showAppAlert({
                  type: "info",
                  title: "Sedang Tidak Tersedia",
                  message: `Layanan ${s.categoryName} sedang di luar jam operasional trainer ini. Coba lagi nanti.`,
                });
                return;
              }
              router.push({
                pathname: "/customer/booking",
                params: {
                  coachId: String(id),
                  ...(s.categoryId ? { serviceCategoryId: s.categoryId } : {}),
                  serviceCategoryName: s.categoryName,
                  serviceDuration: String(s.durationMinutes),
                },
              });
            }}
            style={{
              backgroundColor: C.surface,
              borderRadius: cw(3),
              padding: cw(3.5),
              marginBottom: hp("1.2%"),
              opacity: s.isOpenNow ? 1 : 0.5,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: cw(2), flex: 1 }}>
                <CategoryIcon name={s.categoryName} size={cw(7)} />
                <Text
                  numberOfLines={1}
                  style={{
                    fontFamily: F.bodyMedium,
                    fontSize: cw(3.9),
                    color: getCategoryAccent(s.categoryName).main,
                    flex: 1,
                  }}
                >
                  {s.categoryName}
                </Text>
              </View>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: cw(1.2),
                  backgroundColor: getCategoryAccent(s.categoryName).surface,
                  borderRadius: cw(1.8),
                  paddingHorizontal: cw(2),
                  paddingVertical: cw(1),
                }}
              >
                <ClockIcon size={cw(3.2)} color={getCategoryAccent(s.categoryName).main} />
                <Text style={{ fontFamily: F.body, fontSize: cw(2.8), color: getCategoryAccent(s.categoryName).main }}>
                  {s.durationMinutes} m
                </Text>
              </View>
            </View>
            <Text style={{ fontFamily: F.body, fontSize: cw(3.4), color: C.textPrimary, marginTop: cw(2) }}>
              Start from {rupiah(s.price)}
            </Text>
            {s.bookingTypes.length ? (
              <Text style={{ fontFamily: F.body, fontSize: cw(2.8), color: C.textMuted, marginTop: cw(1) }}>
                {s.bookingTypes.join(", ")}
              </Text>
            ) : null}
            {!s.isOpenNow ? (
              <Text style={{ fontFamily: F.bodyMedium, fontSize: cw(2.8), color: C.error, marginTop: cw(1) }}>
                Tidak tersedia sekarang
              </Text>
            ) : null}
          </TouchableOpacity>
        ))}

        {videos.length ? (
          <>
            <SectionHeader
              title={`${videos.length} ${videos.length === 1 ? "Video" : "Videos"}`}
              onSeeAll={() => router.push({ pathname: "/customer/videos", params: { trainerId: String(id) } })}
            />
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: wp("3%") }}>
              {videos.slice(0, 4).map((v) => (
                <TouchableOpacity
                  key={v.id}
                  activeOpacity={0.85}
                  onPress={() =>
                    router.push({ pathname: "/customer/videos/[videoId]", params: { videoId: v.id } })
                  }
                  style={{ width: wp("43%") }}
                >
                  <Image
                    source={{ uri: getVideoPublicUrl(v.thumbnail_path ?? "") || undefined }}
                    style={{ width: "100%", height: hp("13%"), borderRadius: cw(2.5), backgroundColor: C.surface }}
                  />
                  <Text numberOfLines={2} style={{ fontFamily: F.body, fontSize: cw(3), color: C.textPrimary, marginTop: cw(1.5) }}>
                    {v.title}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </>
        ) : null}

        {photos.length ? (
          <>
            <SectionHeader title={t("cCoach", "photos")} />
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: wp("3%") }}>
              {photos.slice(0, 6).map((p) => (
                <Image
                  key={p.id}
                  source={{ uri: getPhotoPublicUrl(p.photo_path) }}
                  style={{ width: wp("43%"), height: hp("16%"), borderRadius: cw(2.5), backgroundColor: C.surface }}
                />
              ))}
            </View>
          </>
        ) : null}

        {basics?.instagram || basics?.tiktok || basics?.youtube ? (
          <>
            <SectionHeader title={t("cCoach", "socialMedia")} />
            <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
              {basics.instagram ? (
                <TouchableOpacity onPress={() => Linking.openURL(`https://instagram.com/${basics.instagram!.replace(/^@/, "")}`)}>
                  <Chip label={`@${basics.instagram.replace(/^@/, "")}`} />
                </TouchableOpacity>
              ) : null}
              {basics.tiktok ? (
                <TouchableOpacity onPress={() => Linking.openURL(`https://tiktok.com/@${basics.tiktok!.replace(/^@/, "")}`)}>
                  <Chip label={`@${basics.tiktok.replace(/^@/, "")}`} />
                </TouchableOpacity>
              ) : null}
              {basics.youtube ? (
                <TouchableOpacity onPress={() => Linking.openURL(`https://youtube.com/@${basics.youtube!.replace(/^@/, "")}`)}>
                  <Chip label={`@${basics.youtube.replace(/^@/, "")}`} />
                </TouchableOpacity>
              ) : null}
            </View>
          </>
        ) : null}
      </ScrollView>

      {/* Sticky CTA — Figma: "Ask Availability" outline */}
      <View
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          paddingHorizontal: wp("5%"),
          paddingTop: hp("1.5%"),
          paddingBottom: hp("1.5%") + insets.bottom,
          backgroundColor: C.bg,
          borderTopWidth: 1,
          borderTopColor: C.divider,
        }}
      >
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={openChat}
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: cw(2),
            borderWidth: 1,
            borderColor: C.primary,
            borderRadius: cw(3),
            paddingVertical: cw(3.6),
          }}
        >
          <ChatBubbleOvalLeftIcon size={cw(4.6)} color={C.primary} />
          <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.8), color: C.primary }}>{t("cCoach", "askAvailability")}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
