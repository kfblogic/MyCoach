// app/trainer/profile-preview/index.tsx
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { router } from "expo-router";
import { View, Text, ScrollView, Image, RefreshControl, TouchableOpacity, Modal } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { ClockIcon } from "@lib/icons";
import {
  CrossIcon as XMarkIcon,
  StarIcon,
  VerifiedIcon as CheckBadgeIcon,
  LocationIcon as MapPinIcon,
  CameraIconFigma as CameraIcon,
} from "@lib/icons";
import * as WebBrowser from "expo-web-browser";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";

import HeaderActions, { useHeaderContentTop } from "@ui/BackChatHeader";
import { C, F } from "@components/auth/AuthTokens";
import { useProfile } from "@hooks/useProfile";
import StatusTag from "@components/trainer/StatusTag";
import { supabase } from "@lib/supabase";
import { getSignedUrl } from "@lib/getBucketUrl";
import { formatRupiah } from "@utils/formatRupiah";
import { useCategoriesRealtime } from "@hooks/useCategoriesRealtime";
import { useSpecializationsRealtime } from "@hooks/useSpecializationsRealtime";
import { useTrainerAvailabilityRealtime } from "@hooks/trainer/useTrainerAvailabilityRealtime";
import { loadTrainerCertificates, CERT_BUCKET, type CertItem } from "@lib/trainer/certificateActions";
import { loadTrainerVideos, getVideoPublicUrl, type TrainerVideo } from "@lib/trainer/videoActions";
import { loadTrainerPhotos, getPhotoPublicUrl, type TrainerPhoto } from "@lib/trainer/photoActions";
import { getGroupStyle, getGroupStyleByHash } from "@components/auth/categoryGroupStyle";
import { logErrorToServer } from "@lib/errorLogger";
import { queryWithFallback } from "@lib/db/gracefulQuery";

const DEFAULT_AVATAR = "https://i.pravatar.cc/300?img=15";

type ReviewRow = {
  id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  category_name?: string | null;
  customer_name: string;
  customer_avatar: string | null;
};

type ServiceRow = {
  id: string;
  categoryName: string;
  price: number | null;
  durationMinutes: number;
  bookingTypes: string[];
};

const SectionHeader = ({ title, onSeeAll }: { title: string; onSeeAll?: () => void }) => (
  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: hp(1.4) }}>
    <Text style={{ color: C.textPrimary, fontFamily: F.heading, fontSize: wp(4.6) }}>{title.toUpperCase()}</Text>
    {onSeeAll && (
      <Text onPress={onSeeAll} style={{ color: C.primary, fontSize: wp(3.2), fontWeight: "600" }}>See All</Text>
    )}
  </View>
);

export default function TrainerPreview() {
  const { loading: profileLoading, user, profile, refresh: refreshProfile } = useProfile();
  const { groups, reload: reloadGroups } = useCategoriesRealtime();
  const { items: specItems, reload: reloadSpecItems } = useSpecializationsRealtime(user?.id ?? undefined);
  const { items: availabilityItems, reload: reloadAvailability } = useTrainerAvailabilityRealtime(user?.id ?? undefined);

  const [rating, setRating] = useState<number | null>(null);
  const [yearsExperience, setYearsExperience] = useState<string | null>(null);
  const [socials, setSocials] = useState<{ instagram: string | null; tiktok: string | null; youtube: string | null }>({ instagram: null, tiktok: null, youtube: null });
  const [city, setCity] = useState<string | null>(null);

  const [certificates, setCertificates] = useState<CertItem[]>([]);
  const [reviews, setReviews] = useState<ReviewRow[]>([]);
  const [reviewCount, setReviewCount] = useState(0);
  const [videos, setVideos] = useState<TrainerVideo[]>([]);
  const [photos, setPhotos] = useState<TrainerPhoto[]>([]);

  const [certPreview, setCertPreview] = useState<{ item: CertItem; signedUrl: string } | null>(null);
  const openCertPreview = async (item: CertItem) => {
    try {
      const signedUrl = await getSignedUrl(item.url, CERT_BUCKET);
      if (item.type === "pdf") {
        await WebBrowser.openBrowserAsync(signedUrl);
        return;
      }
      setCertPreview({ item, signedUrl });
    } catch (e) {
      logErrorToServer({ error: e, tag: "TrainerPreview:openCertPreview" });
    }
  };

  const loadExtras = useCallback(async () => {
    if (!user?.id) return;

    (async () => {
      const { data } = await supabase
        .from("trainer")
        .select("rating, years_experience, instagram_handle, tiktok_handle, youtube_handle")
        .eq("id", user.id)
        .maybeSingle();
      if (data) {
        setRating(typeof data.rating === "number" ? data.rating : data.rating ? Number(data.rating) : null);
        setYearsExperience(data.years_experience ?? null);
        setSocials({ instagram: data.instagram_handle ?? null, tiktok: data.tiktok_handle ?? null, youtube: data.youtube_handle ?? null });
      }
    })();

    (async () => {
      const { data } = await supabase.from("verifications").select("city").eq("user_id", user.id).maybeSingle();
      setCity(data?.city ?? null);
    })();

    loadTrainerCertificates(user.id).then((r) => setCertificates(r.saved)).catch(() => {});
    loadTrainerVideos(user.id).then(setVideos).catch(() => {});
    loadTrainerPhotos(user.id).then(setPhotos).catch(() => {});

    (async () => {
      try {
      // Sumber rating = training_feedbacks (diisi customer lewat layar Training Feedback saat
      // konfirmasi sesi selesai) — sama seperti My Ratings (app/trainer/ratings/index.tsx).
      // Tabel trainer_reviews tidak pernah diisi alur mana pun, selalu kosong kalau dibaca.
      const COLS = "id, trainer_rating, trainer_feedback, created_at, customer_id, booking_id";
      // `hidden_at` baru ada setelah migrasi moderasi.
      const { data, count, error } = await queryWithFallback<any[]>(
        "training_feedbacks.hidden_at",
        () =>
          supabase
            .from("training_feedbacks")
            .select(COLS, { count: "exact" })
            .is("hidden_at", null)
            .eq("trainer_id", user.id)
            .order("created_at", { ascending: false })
            .limit(10),
        () =>
          supabase
            .from("training_feedbacks")
            .select(COLS, { count: "exact" })
            .eq("trainer_id", user.id)
            .order("created_at", { ascending: false })
            .limit(10)
      );
      if (error) throw error;

      setReviewCount(count ?? 0);

      const rows = data ?? [];
      const customerIds = Array.from(new Set(rows.map((r: any) => r.customer_id).filter(Boolean)));
      const bookingIds = Array.from(new Set(rows.map((r: any) => r.booking_id).filter(Boolean)));

      const [{ data: profs }, { data: bks }] = await Promise.all([
        customerIds.length ? supabase.from("profiles_public").select("id, full_name, avatar_url").in("id", customerIds) : Promise.resolve({ data: [] as any[] }),
        bookingIds.length ? supabase.from("bookings").select("id, service_category_id").in("id", bookingIds) : Promise.resolve({ data: [] as any[] }),
      ]);
      const categoryIds = Array.from(new Set((bks ?? []).map((b: any) => b.service_category_id).filter(Boolean)));
      const { data: cats } = categoryIds.length
        ? await supabase.from("service_categories").select("id, name").in("id", categoryIds)
        : { data: [] as any[] };

      const profileMap = new Map<string, { full_name?: string; avatar_url?: string }>((profs ?? []).map((p: any) => [p.id, p]));
      const catByBooking = new Map((bks ?? []).map((b: any) => [b.id, (cats ?? []).find((c: any) => c.id === b.service_category_id)?.name ?? null]));

      setReviews(
        rows.map((r: any) => ({
          id: r.id,
          rating: r.trainer_rating,
          comment: r.trainer_feedback,
          created_at: r.created_at,
          category_name: r.booking_id ? catByBooking.get(r.booking_id) ?? null : null,
          customer_name: profileMap.get(r.customer_id)?.full_name ?? "Customer",
          customer_avatar: profileMap.get(r.customer_id)?.avatar_url ?? null,
        }))
      );
      } catch (e) {
        logErrorToServer({ error: e, tag: "TrainerPreview:loadReviews" });
      }
    })();
  }, [user?.id]);

  useEffect(() => { loadExtras(); }, [loadExtras]);

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([refreshProfile(), reloadGroups(), reloadSpecItems(), reloadAvailability(), loadExtras()]);
    setRefreshing(false);
  }, [refreshProfile, reloadGroups, reloadSpecItems, reloadAvailability, loadExtras]);

  const services: ServiceRow[] = useMemo(() => {
    const availByCategory = new Map<string, { durationMinutes: number; bookingTypes: string[] }>();
    (availabilityItems || []).forEach((row: any) => {
      const catId = row.service_category_id ? String(row.service_category_id) : null;
      if (!catId || availByCategory.has(catId)) return;
      availByCategory.set(catId, {
        durationMinutes: Number(row.session_duration_minutes) || 60,
        bookingTypes: Array.isArray(row.booking_types) ? row.booking_types : [],
      });
    });

    return (specItems || [])
      .filter((it: any) => it.status === "Verified")
      .map((it: any) => {
        const avail = availByCategory.get(String(it.category_id));
        return {
          id: it.id,
          categoryName: it.category_name ?? "-",
          price: it.price ?? null,
          durationMinutes: avail?.durationMinutes ?? it.session_minutes ?? 60,
          bookingTypes: avail?.bookingTypes ?? [],
        };
      });
  }, [specItems, availabilityItems]);

  const categoryColor = (name: string) => {
    for (const g of groups) {
      if (g.categories.some((c: any) => c.name === name)) return "#8D6AFF";
    }
    return "#E7CA66";
  };

  const fullName = profile?.full_name || "Trainer";
  const bio = profile?.bio || "Belum ada bio.";
  const avatarBase = profile?.avatar_url || DEFAULT_AVATAR;
  const v = (profile as any)?.__cacheUpdatedAt ?? 0;
  const avatarUrl = `${avatarBase}${avatarBase.includes("?") ? "&" : "?"}v=${v}`;
  const ratingDisplay = rating != null ? rating.toFixed(1) : "0.0";

  const headerTop = useHeaderContentTop();

  return (
    <LinearGradient colors={[C.bg, C.bg]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1 }}>
      <HeaderActions backTo="/trainer/profile" title="Coach Profile" hideChat forceDark />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: wp(6), paddingBottom: hp(6), paddingTop: headerTop }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} colors={[C.primary]} />}
      >
        {/* AVATAR + NAME */}
        {profileLoading ? null : (
          <Image source={{ uri: avatarUrl }} style={{ width: wp(24), height: wp(24), borderRadius: 20 }} />
        )}

        <View style={{ flexDirection: "row", alignItems: "center", marginTop: hp(2), gap: 6 }}>
          <Text style={{ color: C.textPrimary, fontFamily: F.heading, fontSize: wp(6) }}>{fullName}</Text>
          <CheckBadgeIcon size={20} color={C.primary} />
        </View>

        <StatusTag trainerId={user?.id} showLibur={false} style={{ marginTop: hp(1) }} />

        <View style={{ flexDirection: "row", alignItems: "center", marginTop: 4, gap: 8 }}>
          {!!yearsExperience && <Text style={{ color: C.textSecondary, fontSize: wp(3.2) }}>{yearsExperience} Experience</Text>}
          {!!yearsExperience && <Text style={{ color: C.textMuted }}>•</Text>}
          <StarIcon size={14} color={C.primary} />
          <Text style={{ color: C.textSecondary, fontSize: wp(3.2) }}>{ratingDisplay} ({reviewCount})</Text>
        </View>

        <Text style={{ color: C.textSecondary, fontSize: wp(3.4), marginTop: hp(1.5), lineHeight: wp(4.8), fontFamily: F.body }}>{bio}</Text>

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: hp(1.5) }}>
          {!!city && (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: C.surface, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 }}>
              <MapPinIcon size={13} color={C.primary} />
              <Text style={{ color: C.textSecondary, fontSize: wp(2.9) }}>{city}</Text>
            </View>
          )}
          {!!socials.instagram && (
            <View style={{ backgroundColor: C.surface, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 }}>
              <Text style={{ color: C.textSecondary, fontSize: wp(2.9) }}>@{socials.instagram.replace(/^@/, "")}</Text>
            </View>
          )}
          {!!socials.tiktok && (
            <View style={{ backgroundColor: C.surface, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 }}>
              <Text style={{ color: C.textSecondary, fontSize: wp(2.9) }}>@{socials.tiktok.replace(/^@/, "")}</Text>
            </View>
          )}
        </View>

        {/* CERTIFICATION */}
        <View style={{ marginTop: hp(3) }}>
          <SectionHeader title="Certification" />
          {certificates.length === 0 ? (
            <Text style={{ color: C.textMuted, fontSize: wp(3.2) }}>Belum ada sertifikat.</Text>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
              {certificates.map((c, idx) => {
                const gs = c.category ? getGroupStyle(c.category) : getGroupStyleByHash(c.title);
                return (
                  <TouchableOpacity
                    key={idx}
                    activeOpacity={0.8}
                    onPress={() => openCertPreview(c)}
                    style={{ backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, maxWidth: wp(70), flexDirection: "row", alignItems: "center", gap: 8 }}
                  >
                    <gs.Icon size={16} color={gs.fg} />
                    <Text style={{ color: C.primary, fontSize: wp(3.3), fontWeight: "600" }} numberOfLines={2}>{c.title}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}
        </View>

        {/* REVIEW */}
        <View style={{ marginTop: hp(3) }}>
          <SectionHeader title="Review" onSeeAll={() => router.push("/trainer/ratings")} />
          {reviews.length === 0 ? (
            <Text style={{ color: C.textMuted, fontSize: wp(3.2) }}>Belum ada ulasan.</Text>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
              {reviews.map((r) => (
                <View key={r.id} style={{ width: wp(78), backgroundColor: C.surface, borderRadius: 16, padding: 14 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <Image source={{ uri: r.customer_avatar || DEFAULT_AVATAR }} style={{ width: 30, height: 30, borderRadius: 15 }} />
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: C.textPrimary, fontSize: wp(3.2), fontWeight: "700" }} numberOfLines={1}>{r.customer_name}</Text>
                      <Text style={{ color: C.textMuted, fontSize: wp(2.6) }}>{new Date(r.created_at).toLocaleDateString("en-GB")}</Text>
                    </View>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
                      <StarIcon size={13} color={C.primary} />
                      <Text style={{ color: C.primary, fontSize: wp(3.2), fontWeight: "700" }}>{r.rating}</Text>
                    </View>
                  </View>
                  {!!r.comment && (
                    <Text style={{ color: C.textSecondary, fontSize: wp(3.1), marginTop: 8, lineHeight: wp(4.2) }} numberOfLines={3}>{r.comment}</Text>
                  )}
                  {!!r.category_name && (
                    <View style={{ alignSelf: "flex-start", backgroundColor: "rgba(141,106,255,0.15)", borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, marginTop: 8 }}>
                      <Text style={{ color: "#8D6AFF", fontSize: wp(2.7) }}>{r.category_name}</Text>
                    </View>
                  )}
                </View>
              ))}
            </ScrollView>
          )}
        </View>

        {/* SERVICES */}
        <View style={{ marginTop: hp(3) }}>
          <SectionHeader title={`${services.length} ${services.length === 1 ? "Service" : "Services"}`} onSeeAll={() => router.push("/trainer/specializations")} />
          {services.length === 0 ? (
            <Text style={{ color: C.textMuted, fontSize: wp(3.2) }}>Belum ada jasa aktif.</Text>
          ) : (
            <View style={{ gap: 10 }}>
              {services.map((s) => (
                <View key={s.id} style={{ backgroundColor: C.surface, borderRadius: 14, padding: 14, flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={{ color: categoryColor(s.categoryName), fontWeight: "700", fontSize: wp(3.6) }}>{s.categoryName}</Text>
                    {s.price != null && <Text style={{ color: C.textPrimary, fontSize: wp(3.2), marginTop: 2 }}>Start from {formatRupiah(s.price)}</Text>}
                    {!!s.bookingTypes.length && <Text style={{ color: C.textSecondary, fontSize: wp(2.9), marginTop: 2 }}>{s.bookingTypes.join(", ")}</Text>}
                  </View>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: C.surfaceAlt, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4 }}>
                    <ClockIcon size={12} color={C.textSecondary} />
                    <Text style={{ color: C.textSecondary, fontSize: wp(2.7) }}>{s.durationMinutes} m</Text>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* VIDEOS */}
        <View style={{ marginTop: hp(3) }}>
          <SectionHeader title={`${videos.length} ${videos.length === 1 ? "Video" : "Videos"}`} onSeeAll={() => router.push("/trainer/videos")} />
          {videos.length === 0 ? (
            <Text style={{ color: C.textMuted, fontSize: wp(3.2) }}>Belum ada video.</Text>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
              {videos.map((vid) => (
                <View key={vid.id} style={{ width: wp(42) }}>
                  {vid.thumbnail_path ? (
                    <Image source={{ uri: getVideoPublicUrl(vid.thumbnail_path) }} style={{ width: "100%", height: wp(28), borderRadius: 12 }} resizeMode="cover" />
                  ) : (
                    <View style={{ width: "100%", height: wp(28), borderRadius: 12, backgroundColor: C.surface, alignItems: "center", justifyContent: "center" }}>
                      <CameraIcon size={22} color={C.textMuted} />
                    </View>
                  )}
                  {!!vid.category_name && <Text style={{ color: C.primary, fontSize: wp(2.7), marginTop: 6 }}>{vid.category_name}</Text>}
                  <Text style={{ color: C.textSecondary, fontSize: wp(3), marginTop: 2 }} numberOfLines={2}>{vid.description || vid.title}</Text>
                </View>
              ))}
            </ScrollView>
          )}
        </View>

        {/* PHOTOS */}
        <View style={{ marginTop: hp(3) }}>
          <SectionHeader title="Photos" />
          {photos.length === 0 ? (
            <Text style={{ color: C.textMuted, fontSize: wp(3.2) }}>Belum ada foto.</Text>
          ) : (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
              {photos.map((p) => (
                <Image key={p.id} source={{ uri: getPhotoPublicUrl(p.photo_path) }} style={{ width: wp(42), height: wp(30), borderRadius: 12 }} resizeMode="cover" />
              ))}
            </View>
          )}
        </View>

        {/* SOCIAL MEDIA */}
        {(socials.instagram || socials.tiktok || socials.youtube) && (
          <View style={{ marginTop: hp(3) }}>
            <Text style={{ color: C.textPrimary, fontFamily: F.heading, fontSize: wp(4.6), marginBottom: hp(1.4) }}>SOCIAL MEDIA</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
              {!!socials.instagram && (
                <View style={{ backgroundColor: C.surface, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10 }}>
                  <Text style={{ color: C.textSecondary, fontSize: wp(3.2) }}>Instagram · @{socials.instagram.replace(/^@/, "")}</Text>
                </View>
              )}
              {!!socials.tiktok && (
                <View style={{ backgroundColor: C.surface, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10 }}>
                  <Text style={{ color: C.textSecondary, fontSize: wp(3.2) }}>TikTok · @{socials.tiktok.replace(/^@/, "")}</Text>
                </View>
              )}
              {!!socials.youtube && (
                <View style={{ backgroundColor: C.surface, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10 }}>
                  <Text style={{ color: C.textSecondary, fontSize: wp(3.2) }}>YouTube · @{socials.youtube.replace(/^@/, "")}</Text>
                </View>
              )}
            </View>
          </View>
        )}
      </ScrollView>

      {/* CERTIFICATE DETAIL MODAL */}
      <Modal visible={!!certPreview} transparent animationType="fade" onRequestClose={() => setCertPreview(null)}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.75)", justifyContent: "center", padding: wp(6) }}>
          {certPreview && (
            <View style={{ backgroundColor: C.surface, borderRadius: 20, padding: wp(5), maxHeight: hp(75) }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: hp(1.5) }}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={{ color: C.textPrimary, fontFamily: F.heading, fontSize: wp(5) }} numberOfLines={2}>
                    {certPreview.item.title}
                  </Text>
                  {!!certPreview.item.category && (() => {
                    const gs = getGroupStyle(certPreview.item.category);
                    return (
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: gs.bg, alignSelf: "flex-start", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, marginTop: 8 }}>
                        <gs.Icon size={13} color={gs.fg} />
                        <Text style={{ color: gs.fg, fontSize: wp(3) }}>{certPreview.item.category}</Text>
                      </View>
                    );
                  })()}
                </View>
                <TouchableOpacity onPress={() => setCertPreview(null)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <XMarkIcon size={22} color={C.textSecondary} />
                </TouchableOpacity>
              </View>
              <Image
                source={{ uri: certPreview.signedUrl }}
                style={{ width: "100%", height: hp(50), borderRadius: 12, backgroundColor: C.surfaceAlt }}
                resizeMode="contain"
              />
            </View>
          )}
        </View>
      </Modal>
    </LinearGradient>
  );
}
