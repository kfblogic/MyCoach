// trainer/profilepreview/index.tsx
import React, { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  Image,
  Modal,
  TouchableOpacity,
  Dimensions,
  Animated,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import {
  StarIcon,
  ChartBarIcon,
  UsersIcon,
  IdentificationIcon,
  XMarkIcon,
  DocumentTextIcon,
} from "react-native-heroicons/solid";

import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";

import BackHeader from "my-coach/components/ui/BackHeader";
import { useProfile } from "@hooks/useProfile";
import { useTrainerBookingsRealtime } from "@hooks/trainer/useTrainerBookingsRealtime";
import {
  useSpecializationsRealtime,
  type TrainerCertificate,
} from "@hooks/useSpecializationsRealtime";
import { useTheme } from "@hooks/useTheme";
import { supabase } from "@lib/supabase";
import { getSignedUrl } from "@lib/getBucketUrl"; // ⬅️ pakai signed URL
import { WebView } from "react-native-webview";
import SkeletonLoader from "@components/ui/SkeletonLoader";
import Reanimated, { FadeIn } from "react-native-reanimated";

type TrainerMeta = {
  rating: number | null;
};

type NormalizedCertificate = {
  url: string;
  type?: string | null;
  title?: string | null;
};

const { width: screenWidth, height: screenHeight } = Dimensions.get("window");

export default function TrainerPreview() {
  const { colors } = useTheme();
  const router = useRouter();

  const { loading: profileLoading, user, profile } = useProfile();
  const { bookings, loading: bookingsLoading } = useTrainerBookingsRealtime();
  const { items: specializations, loading: specsLoading } =
    useSpecializationsRealtime(user?.id ?? undefined);

  const [trainerMeta, setTrainerMeta] = useState<TrainerMeta>({
    rating: null,
  });
  const [metaLoading, setMetaLoading] = useState<boolean>(true);

  // ====== STATE PREVIEW CERTIFICATE ======
  const [selectedCert, setSelectedCert] = useState<NormalizedCertificate | null>(
    null
  );
  const [certModalVisible, setCertModalVisible] = useState(false);

  // signed URL map: key = path, value = signed URL
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const [signedLoading, setSignedLoading] = useState(false);

  const isPdf = (cert: NormalizedCertificate | null) => {
    if (!cert) return false;
    const t = cert.type?.toLowerCase();
    if (t && t.includes("pdf")) return true;
    const lower = cert.url.toLowerCase();
    return lower.endsWith(".pdf");
  };

  // Ambil rating trainer dari tabel "trainer"
  useEffect(() => {
    let cancelled = false;
    if (!user?.id) {
      setMetaLoading(false);
      return;
    }

    (async () => {
      try {
        setMetaLoading(true);
        const { data, error } = await supabase
          .from("trainer")
          .select("rating")
          .eq("id", user.id)
          .single();

        if (cancelled) return;

        if (error) {
          logErrorToServer({
            error: error,
            tag: "TrainerPreview:load trainer"
          })
          setTrainerMeta({ rating: null });
        } else {
          setTrainerMeta({
            rating:
              typeof data?.rating === "number"
                ? data.rating
                : data?.rating
                  ? Number(data.rating)
                  : null,
          });
        }
      } catch (e) {
        if (!cancelled) {
          logErrorToServer({
            error: e,
            tag: "TrainerPreview:load trainer(catch)"
          })
          setTrainerMeta({ rating: null });
        }
      } finally {
        if (!cancelled) setMetaLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  // Hitung total training (booking) dan unique clients
  const { totalTrainings, totalClients } = useMemo(() => {
    const totalTrainings = bookings.length;
    const clientSet = new Set<string>();
    bookings.forEach((b) => {
      if (b.customer_id) clientSet.add(b.customer_id);
    });
    return {
      totalTrainings,
      totalClients: clientSet.size,
    };
  }, [bookings]);

  // Ambil kategori expertise (distinct category_name dari specializations)
  const expertiseCategories: string[] = useMemo(() => {
    const names = specializations
      .map((it) => it.category_name)
      .filter((n): n is string => !!n);
    return Array.from(new Set(names));
  }, [specializations]);

  // Ambil certificate path + type dari specializations (distinct by url)
  const certificates: NormalizedCertificate[] = useMemo(() => {
    const map = new Map<string, NormalizedCertificate>();

    specializations.forEach((it) => {
      const cert = it.certificate as TrainerCertificate | undefined;
      if (cert?.url) {
        if (!map.has(cert.url)) {
          map.set(cert.url, {
            url: cert.url,
            type: cert.type ?? null,
            title: cert.title ?? null,
          });
        }
      }
    });

    return Array.from(map.values());
  }, [specializations]);

  // Generate signed URL untuk semua certificate
  useEffect(() => {
    let cancelled = false;

    if (!certificates.length) {
      setSignedUrls({});
      return;
    }

    (async () => {
      try {
        setSignedLoading(true);
        const entries: [string, string][] = [];
        for (const cert of certificates) {
          try {
            const signed = await getSignedUrl(
              cert.url,
              "certificate",
              60 * 15 // 15 menit
            );
            if (!cancelled) {
              entries.push([cert.url, signed]);
            }
          } catch (err) {
            logErrorToServer({
              error: err,
              tag: "TrainerPreview:getSignedUrl"
            })
          }
        }

        if (!cancelled) {
          setSignedUrls(Object.fromEntries(entries));
        }
      } finally {
        if (!cancelled) setSignedLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [certificates]);

  const fullName = profile?.full_name || "Trainer";
  const email = profile?.email || user?.email || "-";
  const phone = profile?.phone || "-";
  const gender = profile?.gender || "-";
  const bio =
    profile?.bio ||
    "No bio added yet. Update your profile to let clients know more about you.";
  const avatarBase = profile?.avatar_url || "https://i.pravatar.cc/150?img=15";
  const v = (profile as any)?.__cacheUpdatedAt ?? 0;
  const avatarUrl = `${avatarBase}${avatarBase.includes("?") ? "&" : "?"}v=${v}`;


  const ratingDisplay =
    trainerMeta.rating != null ? trainerMeta.rating.toFixed(1) : "0.0";

  const selectedIsPdf = selectedCert ? isPdf(selectedCert) : false;
  const selectedPreviewUrl = selectedCert
    ? signedUrls[selectedCert.url] ?? null
    : null;

  return (
    <LinearGradient
      colors={colors.gradient}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ flex: 1 }}
    >
      <BackHeader title="Preview Profile" backTo="/trainer" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: hp("5%") }}
        className="px-6"
      >
        {/* PROFILE CARD */}
        <View
          style={{
            padding: wp("5%"),
            borderRadius: wp("6%"),
          }}
          className="backdrop-blur-2xl shadow-2xl shadow-black/80 bg-white/5 mt-4"
        >
          {/* TOP — AVATAR & NAME */}
          <View className="items-center mt-2">
            {/* AVATAR */}
            {profileLoading ? (
              <SkeletonLoader width={wp("32%")} height={wp("32%")} borderRadius={wp("20%")} style={{ marginBottom: 12, borderWidth: 2, borderColor: "#d6b25e" }} />
            ) : (
              <Reanimated.View entering={FadeIn.duration(400)}>
                <Image
                  source={{ uri: avatarUrl }}
                  style={{
                    width: wp("32%"),
                    height: wp("32%"),
                    borderRadius: wp("20%"),
                  }}
                  className="border-2 border-[#d6b25e] mb-3"
                />
              </Reanimated.View>
            )}

            {/* NAME */}
            {profileLoading ? (
              <SkeletonLoader width={150} height={30} borderRadius={8} />
            ) : (
              <Reanimated.View entering={FadeIn.duration(400)}>
                <Text
                  style={{
                    color: "white",
                    fontSize: wp("8%"),
                    fontWeight: "800",
                    letterSpacing: 1,
                  }}
                >
                  {fullName}
                </Text>
              </Reanimated.View>
            )}

            {/* GENDER BADGE */}
            <View className="flex-row items-center mt-2 px-4 py-2 rounded-full bg-[#0D0D0D]/70 border border-[#d6b25e]/40">
              <IdentificationIcon color="#d6b25e" size={wp("4.5%")} />
              <Text
                style={{
                  color: "#e5e5e5",
                  marginLeft: 8,
                  fontSize: wp("3.5%"),
                  letterSpacing: 0.4,
                }}
              >
                {gender || "-"}
              </Text>
            </View>
          </View>

          {/* STATS SECTION */}
          <View className="flex-row justify-between mt-8 px-3">
            {/* RATING */}
            <View className="items-center">
              <View className="bg-[#d6b25e]/20 w-14 h-14 rounded-2xl items-center justify-center border border-[#d6b25e]/40">
                <StarIcon color="#d6b25e" size={28} />
              </View>
              {metaLoading ? (
                <SkeletonLoader width={40} height={24} style={{ marginTop: 8 }} />
              ) : (
                <Reanimated.View entering={FadeIn.duration(400)}>
                  <Text className="text-white text-xl font-bold mt-2">
                    {ratingDisplay}
                  </Text>
                </Reanimated.View>
              )}
              <Text className="text-gray-400 text-xs">Rating</Text>
            </View>

            {/* TOTAL TRAININGS */}
            <View className="items-center">
              <View className="bg-[#d6b25e]/20 w-14 h-14 rounded-2xl items-center justify-center border border-[#d6b25e]/40">
                <ChartBarIcon color="#d6b25e" size={28} />
              </View>
              {bookingsLoading ? (
                <SkeletonLoader width={40} height={24} style={{ marginTop: 8 }} />
              ) : (
                <Reanimated.View entering={FadeIn.duration(400)}>
                  <Text className="text-white text-xl font-bold mt-2">
                    {totalTrainings}
                  </Text>
                </Reanimated.View>
              )}
              <Text className="text-gray-400 text-xs">Trainings</Text>
            </View>

            {/* CLIENTS */}
            <View className="items-center">
              <View className="bg-[#d6b25e]/20 w-14 h-14 rounded-2xl items-center justify-center border border-[#d6b25e]/40">
                <UsersIcon color="#d6b25e" size={28} />
              </View>
              {bookingsLoading ? (
                <SkeletonLoader width={40} height={24} style={{ marginTop: 8 }} />
              ) : (
                <Reanimated.View entering={FadeIn.duration(400)}>
                  <Text className="text-white text-xl font-bold mt-2">
                    {totalClients}
                  </Text>
                </Reanimated.View>
              )}
              <Text className="text-gray-400 text-xs">Clients</Text>
            </View>
          </View>
        </View>

        {/* ABOUT SECTION */}
        <View
          style={{ padding: wp("5%"), borderRadius: wp("6%") }}
          className="bg-white/5 backdrop-blur-2xl mt-6"
        >
          <Text className="text-[#d6b25e] text-xl font-bold mb-4">
            About Trainer
          </Text>

          <Text className="text-[#d6b25e]">
            Email: 
            <Text className="text-gray-300 mb-2"> {email}</Text>
          </Text>
          <Text className="text-[#d6b25e]">
            Phone: 
            <Text className="text-gray-300 mb-2"> {phone}</Text>
          </Text>
          <Text className="text-[#d6b25e]">
            Gender: 
            <Text className="text-gray-300 mb-2"> {gender}</Text>
          </Text>
          <Text className="text-[#d6b25e]">
            Bio: 
            <Text className="text-gray-300 mb-2"> {bio}</Text>
          </Text>
        </View>

        {/* EXPERTISE CATEGORIES */}
        <View
          style={{ padding: wp("5%"), borderRadius: wp("6%") }}
          className="bg-white/5 backdrop-blur-2xl mt-6"
        >
          <Text className="text-[#d6b25e] text-xl font-bold mb-3">
            Expertise Category
          </Text>

          {expertiseCategories.length === 0 ? (
            <Text className="text-gray-400 text-sm">
              No expertise categories added yet.
            </Text>
          ) : (
            <View className="flex-row flex-wrap gap-2">
              {expertiseCategories.map((cat, idx) => (
                <View
                  key={idx}
                  style={{
                    paddingVertical: hp("0.7%"),
                    paddingHorizontal: wp("3%"),
                  }}
                  className="bg-[#1e1e1e] border border-[#d6b25e]/40 rounded-full"
                >
                  <Text className="text-[#d6b25e] font-semibold">{cat}</Text>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* CERTIFICATES */}
        <View
          style={{
            padding: wp("5%"),
            borderRadius: wp("6%"),
          }}
          className="bg-white/5 backdrop-blur-2xl mt-6"
        >
          <Text className="text-[#d6b25e] text-xl font-bold mb-4">
            Certificates
          </Text>

          {signedLoading && certificates.length > 0 ? (
            <Text className="text-gray-400 text-sm mb-2">
              Generating secure links…
            </Text>
          ) : null}

          {certificates.length === 0 ? (
            <Text className="text-gray-400 text-sm">
              No certificates uploaded yet.
            </Text>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingRight: wp("5%") }}
            >
              {certificates.map((cert, idx) => {
                const pdf = isPdf(cert);
                const url = signedUrls[cert.url];

                return (
                  <TouchableOpacity
                    key={idx}
                    className="mr-4"
                    activeOpacity={0.9}
                    onPress={() => {
                      setSelectedCert(cert);
                      setCertModalVisible(true);
                    }}
                    disabled={!url} // aman: tunggu signed url siap
                  >
                    {pdf ? (
                      <View
                        style={{
                          width: wp("70%"),
                          height: hp("22%"),
                          borderRadius: wp("4%"),
                        }}
                        className="border border-[#2a2a2a] bg-[#111] items-center justify-center shadow-xl shadow-black/70"
                      >
                        <DocumentTextIcon color="#E7CA66" size={40} />
                        <Text className="text-[#E7CA66] mt-2 font-semibold text-sm">
                          PDF Certificate
                        </Text>
                        {cert.title ? (
                          <Text className="text-gray-400 mt-1 text-xs px-4 text-center">
                            {cert.title}
                          </Text>
                        ) : null}
                        {!url && (
                          <Text className="text-gray-500 text-[10px] mt-1">
                            Preparing secure link…
                          </Text>
                        )}
                      </View>
                    ) : url ? (
                      <Image
                        source={{ uri: url }}
                        style={{
                          width: wp("70%"),
                          height: hp("22%"),
                          borderRadius: wp("4%"),
                        }}
                        className="border border-[#2a2a2a] shadow-xl shadow-black/70"
                        resizeMode="cover"
                      />
                    ) : (
                      <View
                        style={{
                          width: wp("70%"),
                          height: hp("22%"),
                          borderRadius: wp("4%"),
                        }}
                        className="border border-[#2a2a2a] bg-[#111] items-center justify-center shadow-xl shadow-black/70"
                      >
                        <Text className="text-gray-500 text-xs">
                          Preparing secure image…
                        </Text>
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}
        </View>
      </ScrollView>

      {/* MODAL PREVIEW CERTIFICATE */}
      <Modal
        visible={certModalVisible && !!selectedCert && !!selectedPreviewUrl}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setCertModalVisible(false);
          setSelectedCert(null);
        }}
      >
        <View className="flex-1 bg-black/80 justify-center items-center px-4">
          <View className="w-full max-w-xl bg-[#111111] rounded-2xl overflow-hidden border border-[#E7CA66]/40">
            {/* HEADER MODAL */}
            <View className="flex-row items-center justify-between px-4 py-3 border-b border-[#333]">
              <Text className="text-[#E7CA66] font-semibold text-base">
                Certificate Preview
              </Text>
              <TouchableOpacity
                onPress={() => {
                  setCertModalVisible(false);
                  setSelectedCert(null);
                }}
              >
                <XMarkIcon color="#E7CA66" size={22} />
              </TouchableOpacity>
            </View>

            {/* CONTENT PREVIEW */}
            <View
              style={{
                width: "100%",
                height: screenHeight * 0.7,
              }}
              className="bg-black"
            >
              {!selectedPreviewUrl ? (
                <View className="flex-1 items-center justify-center">
                  <Text className="text-gray-400 text-sm">
                    Preparing secure preview…
                  </Text>
                </View>
              ) : selectedIsPdf ? (
                <WebView
                  source={{ uri: selectedPreviewUrl }}
                  style={{
                    flex: 1,
                  }}
                />
              ) : (
                <ScrollView
                  maximumZoomScale={3}
                  minimumZoomScale={1}
                  contentContainerStyle={{
                    alignItems: "center",
                    justifyContent: "center",
                    padding: 10,
                  }}
                >
                  <Image
                    source={{ uri: selectedPreviewUrl }}
                    style={{
                      width: screenWidth * 0.85,
                      height: screenHeight * 0.6,
                      borderRadius: 16,
                    }}
                    resizeMode="contain"
                  />
                </ScrollView>
              )}
            </View>
          </View>
        </View>
      </Modal>
    </LinearGradient>
  );
}
