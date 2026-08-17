// app/customer/profile-preview/index.tsx
import React, { useCallback, useMemo, useState } from "react";
import {
  View,
  Text,
  Image,
  ScrollView,
  TouchableOpacity,
  Modal,
  RefreshControl,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";

// Ikon paket Figma; nama lama dipertahankan sebagai alias agar JSX tak berubah.
import {
  ProfileCheckIcon as IdentificationIcon,
  BodyScaleIcon as ScaleIcon,
  BodyScanIcon as ArrowsUpDownIcon,
  GroupIcon as UsersIcon,
  BookmarkIcon as BookmarkSquareIcon,
  CalendarIcon as CalendarDaysIcon,
  CrossIcon as XMarkIcon,
  UserFigmaIcon as UserCircleIcon,
  ClockIcon,
} from "@lib/icons";

import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";

import BackHeader from "@ui/BackHeader";
import { useProfile } from "@hooks/useProfile";
import {
  useBookingsRealtime,
  type EnrichedBooking,
} from "@hooks/useBookingsRealtime";

import {
  useTrainingSessionReportsRealtime,
  type TrainingSessionReport,
} from "@hooks/useTrainingSessionReportsRealtime";

import { getPublicUrl } from "@lib/getBucketUrl";
import { C } from "@components/auth/AuthTokens";

type StatusType = "completed";

const statusStyles: Record<
  StatusType,
  {
    gradient: string;
    iconColor: string;
    bgColor: string;
    Icon: any;
  }
> = {
  completed: {
    gradient: "from-[#1C1B1B] via-[#0D0D0D] to-[#000000]",
    iconColor: "#22c55e",
    bgColor: "bg-[#22c55e]/15",
    Icon: BookmarkSquareIcon,
  },
};

// helper format tanggal ke "12 Jan 2025"
const formatDate = (iso?: string | null) => {
  if (!iso) return "-";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatDateISO = (dateStr?: string | null) => {
  if (!dateStr) return "-";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatTime = (time?: string | null) => {
  if (!time) return "-";
  // time: "HH:MM:SS"
  return time.slice(0, 5);
};

// diambil dari bookings: hanya yang ada sesi "completed"
type CompletedTraining = {
  id: string;
  coach_name: string;
  category_names: string[];
  sessionsCount: number;
  firstCompletedAt: string; // ISO date-time untuk sort
  firstCompletedDateLabel: string; // teks terformat
};

export default function CustomerProfilePreview() {
  const { loading: profileLoading, profile, refresh: refreshProfile } = useProfile();
  const { bookings, loading: bookingsLoading, reload: reloadBookings } = useBookingsRealtime();

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([refreshProfile(), reloadBookings()]);
    setRefreshing(false);
  }, [refreshProfile, reloadBookings]);

  // ====== Hitung statistik dari booking & sessions ======
  const {
    trainingsCount,
    sessionsCompletedCount,
    completedTrainings,
  } = useMemo(() => {
    let sessionsCompleted = 0;
    const bookingSet = new Set<string>();
    const trainings: CompletedTraining[] = [];

    for (const b of bookings as EnrichedBooking[]) {
      const sessions = (b.sessions ?? []) as {
        date: string;
        time: string;
        status?: string;
      }[];

      const completedSessions = sessions.filter(
        (s) => s.status === "completed"
      );
      if (!completedSessions.length) continue;

      bookingSet.add(b.id);
      sessionsCompleted += completedSessions.length;

      // gunakan sesi completed paling awal sebagai "first"
      const sortedCompleted = [...completedSessions].sort(
        (a, c) =>
          new Date(`${a.date}T${a.time}`).getTime() -
          new Date(`${c.date}T${c.time}`).getTime()
      );
      const first = sortedCompleted[0];

      trainings.push({
        id: b.id,
        coach_name: b.coach_name,
        category_names: b.category_names,
        sessionsCount: completedSessions.length,
        firstCompletedAt: `${first.date}T${first.time}`,
        firstCompletedDateLabel: formatDate(first.date),
      });
    }

    // urutkan training terbaru di atas
    trainings.sort((a, b) =>
      b.firstCompletedAt.localeCompare(a.firstCompletedAt)
    );

    return {
      trainingsCount: bookingSet.size,
      sessionsCompletedCount: sessionsCompleted,
      completedTrainings: trainings,
    };
  }, [bookings]);

  const joinDateLabel = useMemo(
    () => formatDate(profile?.created_at ?? null),
    [profile?.created_at]
  );

  const [selected, setSelected] = useState<CompletedTraining | null>(null);
  const [detailModalVisible, setDetailModalVisible] = useState(false);

  // Ambil semua laporan untuk booking yang dipilih
  const { reports, loading: reportsLoading } = useTrainingSessionReportsRealtime({
    bookingId: selected?.id ?? undefined,
  });

  // Range tanggal untuk laporan di modal (kalau mau ditampilkan)
  const sessionDateRangeLabel = useMemo(() => {
    if (!reports.length) return "-";
    // reports sudah di-sort desc di hook
    const latest = reports[0];
    const oldest = reports[reports.length - 1];

    const oldestLabel = formatDateISO(oldest.session_date);
    const latestLabel = formatDateISO(latest.session_date);

    if (oldestLabel === latestLabel) return oldestLabel;
    return `${oldestLabel} - ${latestLabel}`;
  }, [reports]);

  if (profileLoading || bookingsLoading) {
    return (
      <View className="flex-1 bg-black justify-center items-center">
        <Text className="text-[#E7CA66] text-lg font-semibold">
          Loading...
        </Text>
      </View>
    );
  }

  const phone = profile?.phone || "-";
  const gender = profile?.gender || "-";
  const bio =
    profile?.bio ||
    "No bio added yet";

  return (
    <LinearGradient
      colors={[C.bg, C.bg]}
      style={{ flex: 1 }}
    >
      <View className="flex-1 pt-2">
        <BackHeader title="Preview Profile" backTo="/customer" />

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ padding: wp("5%"), paddingBottom: hp("4%") }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#E7CA66" colors={["#E7CA66"]} />}
        >
          {/* =======================================================================
             TOP HEADER — Avatar + Nama + Gender
          ======================================================================= */}
          <View
            style={{
              borderRadius: wp("6%"),
            }}
            className="backdrop-blur-2xl shadow-2xl shadow-black/80 bg-white/5 p-5"
          >
            {/* TOP — AVATAR & NAME */}
            <View className="items-center mt-2">
              {/* AVATAR */}
              <Image
                source={{
                  uri:
                    profile?.avatar_url ||
                    "https://i.pravatar.cc/500",
                }}
                style={{
                  width: wp("32%"),
                  height: wp("32%"),
                  borderRadius: wp("20%"),
                }}
                className="border-2 border-[#d6b25e] mb-3"
              />

              {/* NAME */}
              <Text
                style={{
                  color: "white",
                  fontSize: wp("7%"),
                  fontWeight: "800",
                  letterSpacing: 1,
                }}
              >
                {profile?.full_name || "-"}
              </Text>

              {/* GENDER BADGE */}
              <View
                className="flex-row items-center mt-2 px-4 py-2 rounded-full bg-[#0D0D0D]/70 border border-[#d6b25e]/40"
              >
                <IdentificationIcon color="#d6b25e" size={wp("4.5%")} />
                <Text
                  style={{
                    color: "#e5e5e5",
                    marginLeft: 8,
                    fontSize: wp("3.5%"),
                    letterSpacing: 0.4,
                  }}
                >
                  {profile?.gender || "-"}
                </Text>
              </View>
            </View>

            {/* STATS SECTION */}
            <View className="flex-row justify-between mt-8 px-3">
              {/* TOTAL TRAININGS (BOOKINGS COMPLETED) */}
              <View className="items-center flex-1">
                <View className="bg-[#d6b25e]/20 w-14 h-14 rounded-2xl items-center justify-center border border-[#d6b25e]/40">
                  <BookmarkSquareIcon color="#d6b25e" size={28} />
                </View>
                <Text className="text-white text-xl font-bold mt-2">
                  {trainingsCount}
                </Text>
                <Text className="text-gray-400 text-xs">Trainings</Text>
              </View>

              {/* TOTAL COMPLETED SESSIONS */}
              <View className="items-center flex-1">
                <View className="bg-[#d6b25e]/20 w-14 h-14 rounded-2xl items-center justify-center border border-[#d6b25e]/40">
                  <UsersIcon color="#d6b25e" size={28} />
                </View>
                <Text className="text-white text-xl font-bold mt-2">
                  {sessionsCompletedCount}
                </Text>
                <Text className="text-gray-400 text-xs">Sessions</Text>
              </View>

              {/* JOIN DATE */}
              <View className="items-center flex-1">
                <View className="bg-[#d6b25e]/20 w-14 h-14 rounded-2xl items-center justify-center border border-[#d6b25e]/40">
                  <CalendarDaysIcon color="#d6b25e" size={28} />
                </View>
                <Text className="text-white text-sm font-bold mt-2">
                  {joinDateLabel}
                </Text>
                <Text className="text-gray-400 text-xs">Joined</Text>
              </View>
            </View>
          </View>

          {/* =======================================================================
             MEMBER INFORMATION
          ======================================================================= */}
          <View
            style={{ padding: wp("5%"), borderRadius: wp("6%") }}
            className="bg-white/5 backdrop-blur-2xl mt-6"
          >
            <Text className="text-[#d6b25e] text-xl font-bold mb-4">
              Member Information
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

          {/* =======================================================================
             PHYSICAL INFO
          ======================================================================= */}
          <View
            className="mt-6 bg-white/5 border rounded-3xl p-6 shadow-xl"
            style={{ marginTop: hp("3%") }}
          >
            <Text
              style={{
                color: "#E7CA66",
                fontSize: wp("4.5%"),
                fontWeight: "700",
                marginBottom: hp("2%"),
              }}
            >
              Physical Information
            </Text>

            {/* Weight */}
            <View
              className="flex-row justify-between items-center mb-6"
              style={{
                marginBottom: hp("2%"),
              }}
            >
              <View className="flex-row items-center">
                <ScaleIcon size={wp("6%")} color="#C79B44" />
                <Text
                  style={{
                    marginLeft: 10,
                    color: "#eee",
                    fontSize: wp("4%"),
                  }}
                >
                  Weight
                </Text>
              </View>
              <Text
                style={{
                  color: "#E7CA66",
                  fontSize: wp("4.2%"),
                  fontWeight: "700",
                }}
              >
                {profile?.weight ?? "-"} kg
              </Text>
            </View>

            {/* Height */}
            <View className="flex-row justify-between items-center">
              <View className="flex-row items-center">
                <ArrowsUpDownIcon size={wp("6%")} color="#C79B44" />
                <Text
                  style={{
                    marginLeft: 10,
                    color: "#eee",
                    fontSize: wp("4%"),
                  }}
                >
                  Height
                </Text>
              </View>
              <Text
                style={{
                  color: "#E7CA66",
                  fontSize: wp("4.2%"),
                  fontWeight: "700",
                }}
              >
                {profile?.height ?? "-"} cm
              </Text>
            </View>
          </View>

          {/* =======================================================================
             TRAINING HISTORY — hanya status "completed"
          ======================================================================= */}
          <Text
            style={{
              color: "#E7CA66",
              fontSize: wp("5%"),
              fontWeight: "700",
              marginTop: hp("5%"),
              marginBottom: hp("2%"),
            }}
          >
            Training History (Completed)
          </Text>

          {completedTrainings.length === 0 && (
            <Text className="text-gray-400 text-sm">
              Belum ada sesi yang completed.
            </Text>
          )}

          {completedTrainings.map((item) => {
            const { gradient, iconColor, bgColor, Icon } =
              statusStyles.completed;

            return (
              <TouchableOpacity
                key={item.id}
                onPress={() => {
                  setSelected(item);
                  setDetailModalVisible(true);
                }}
                className="rounded-3xl overflow-hidden mb-4"
                style={{
                  borderWidth: 1,
                  borderColor: "rgba(231,202,102,0.25)",
                  backgroundColor: "rgba(255,255,255,0.03)",
                }}
                activeOpacity={0.9}
              >
                <View className={`p-5 bg-gradient-to-r ${gradient}`}>
                  <View className="flex-row justify-between items-center">
                    <View
                      style={{
                        flex: 1,
                        paddingRight: wp("3%"),
                      }}
                    >
                      <Text
                        style={{
                          color: "#E7CA66",
                          fontSize: wp("4.2%"),
                          fontWeight: "700",
                        }}
                      >
                        {item.category_names.join(" • ")}
                      </Text>

                      <Text
                        style={{
                          color: "#bbb",
                          fontSize: wp("3.3%"),
                          marginTop: 4,
                        }}
                      >
                        {item.coach_name} • {item.sessionsCount} sessions
                      </Text>

                      <Text
                        style={{
                          color: "#777",
                          fontSize: wp("3%"),
                          marginTop: 4,
                        }}
                      >
                        {item.firstCompletedDateLabel}
                      </Text>
                    </View>

                    <View
                      className={`w-14 h-14 rounded-2xl ${bgColor} items-center justify-center shadow-lg`}
                    >
                      <Icon color={iconColor} size={26} />
                    </View>
                  </View>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* ==========================================================
           MODAL DETAIL TRAINING (isi dari training_session_reports)
        ========================================================== */}
        <Modal
          transparent
          visible={detailModalVisible}
          animationType="fade"
          onRequestClose={() => {
            setDetailModalVisible(false);
            setSelected(null);
          }}
        >
          <View className="flex-1 bg-black/70 justify-center items-center px-6">
            <View
              className="bg-[#0D0D0D] w-full rounded-3xl p-6 border border-[#C79B44]/30 max-h-[85%] shadow-2xl shadow-black"
            >
              {/* CLOSE BUTTON */}
              <TouchableOpacity
                onPress={() => {
                  setDetailModalVisible(false);
                  setSelected(null);
                }}
                className="absolute right-5 top-5 z-20"
              >
                <XMarkIcon size={26} color="#C79B44" />
              </TouchableOpacity>

              <ScrollView
                showsVerticalScrollIndicator={true}
                className="mt-6"
              >
                <Text className="text-[#E7CA66] text-xl font-bold mb-4 tracking-wide">
                  Training Details
                </Text>

                {/* INFO COACH & RANGE TANGGAL */}
                {selected && (
                  <>
                    <View className="flex-row items-center mb-2">
                      <UserCircleIcon size={20} color="#C79B44" />
                      <Text className="text-gray-300 ml-3 text-[14px]">
                        Coach: {selected.coach_name}
                      </Text>
                    </View>

                    <View className="flex-row items-center mb-4">
                      <ClockIcon size={20} color="#E7CA66" />
                      <Text className="text-gray-300 ml-3 text-[14px]">
                        {sessionDateRangeLabel} • {selected.sessionsCount} completed sessions
                      </Text>
                    </View>
                  </>
                )}

                {/* ISI LAPORAN PER SESI */}
                {reportsLoading ? (
                  <Text className="text-gray-400 text-xs">
                    Memuat laporan sesi…
                  </Text>
                ) : !reports.length ? (
                  <Text className="text-gray-400 text-xs">
                    Belum ada laporan training tercatat.
                  </Text>
                ) : (
                  reports.map((r: TrainingSessionReport, idx: number) => (
                    <View
                      key={r.id}
                      className="mt-4 rounded-2xl border border-[#E7CA66]/20 bg-[#111111] p-4"
                    >
                      <Text className="text-[#E7CA66] text-[13px] font-semibold mb-1">
                        Sesi {reports.length - idx}
                      </Text>
                      <Text className="text-gray-300 text-[12px]">
                        {formatDateISO(r.session_date)} • {formatTime(r.session_time)}
                      </Text>

                      <View className="mt-2">
                        <Text className="text-gray-300 text-xs">
                          Durasi:{" "}
                          <Text className="text-white">
                            {r.duration_minutes ?? "-"} menit
                          </Text>
                        </Text>
                        <Text className="text-gray-300 text-xs mt-1">
                          Kalori terbakar:{" "}
                          <Text className="text-white">
                            {r.calories_burned ?? "-"} kkal
                          </Text>
                        </Text>
                      </View>

                      {r.trainings?.length ? (
                        <View className="mt-3">
                          <Text className="text-gray-300 text-xs mb-1">
                            Latihan yang dilakukan:
                          </Text>
                          {r.trainings.map((t, i) => (
                            <Text
                              key={i}
                              className="text-white text-xs"
                            >
                              • {t}
                            </Text>
                          ))}
                        </View>
                      ) : null}

                      {r.needs?.length ? (
                        <View className="mt-3">
                          <Text className="text-gray-300 text-xs mb-1">
                            Kebutuhan / catatan:
                          </Text>
                          {r.needs.map((n, i) => (
                            <Text
                              key={i}
                              className="text-white text-xs"
                            >
                              • {n}
                            </Text>
                          ))}
                        </View>
                      ) : null}

                      {r.feedback && (
                        <View className="mt-3">
                          <Text className="text-gray-300 text-xs mb-1">
                            Feedback dari trainer:
                          </Text>
                          <Text className="text-white text-xs">
                            {r.feedback}
                          </Text>
                        </View>
                      )}

                      {/* FOTO BUKTI SESI */}
                      {r.photo_path?.length ? (
                        <View className="mt-3">
                          <Text className="text-gray-300 text-xs mb-2">
                            Foto bukti sesi:
                          </Text>
                          <View className="flex-row flex-wrap gap-2">
                            {r.photo_path.map((url, i) => (
                              <View
                                key={i}
                                className="bg-[#222222] rounded-xl overflow-hidden w-[30%]"
                                style={{ aspectRatio: 3 / 4 }}
                              >
                                <Image
                                  source={{
                                    uri: getPublicUrl(
                                      url,
                                      "training-session-photos"
                                    ),
                                  }}
                                  className="w-full h-full"
                                  resizeMode="cover"
                                />
                              </View>
                            ))}
                          </View>
                        </View>
                      ) : null}
                    </View>
                  ))
                )}
              </ScrollView>
            </View>
          </View>
        </Modal>
      </View>
    </LinearGradient>
  );
}
