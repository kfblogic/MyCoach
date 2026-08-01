// customer/point/index.tsx
import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Modal,
  RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  GiftIcon,
  PlusCircleIcon,
  MinusCircleIcon,
  XMarkIcon,
} from "react-native-heroicons/solid";
import { LinearGradient } from "expo-linear-gradient";
import HeaderActions from "@ui/BackChatHeader";
import { supabase } from "@lib/supabase";
import { useProfile } from "@hooks/useProfile";
import * as Clipboard from "expo-clipboard";
import { logErrorToServer } from "@lib/errorLogger";
import { router } from "expo-router";

type HistoryTag =
  | "LOYALTY_PACKAGE"
  | "REFERRAL"
  | "PACKAGE_AUTO_OUT"
  | "LOYALTY_BOOKING";

type HistoryItem = {
  id: string;
  type: "in" | "out";
  amount: number;
  desc: string;
  date: string;
  badge?: HistoryTag
};

type PackageUsageItem = {
  id: string;
  serviceCategoryName: string;
  sessionsUsed: number;
  bookingId: string;
  date: string;
  coachName?: string;
};

type FeedbackType = "success" | "error" | "info";

const REFERRAL_REWARD = 100; // harus sama dengan p_reward_each di function claim_referral

export default function HistoryPoint() {
  const { user } = useProfile();

  const [points, setPoints] = useState(0);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [userCode, setUserCode] = useState("");
  const [friendCode, setFriendCode] = useState("");
  const [filter, setFilter] = useState<"ALL" | "IN" | "OUT">("ALL");
  const [packageUsage, setPackageUsage] = useState<PackageUsageItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // modal feedback state (ganti Alert)
  const [feedback, setFeedback] = useState<{
    visible: boolean;
    title: string;
    message: string;
    type: FeedbackType;
  }>({
    visible: false,
    title: "",
    message: "",
    type: "info",
  });

  const showFeedback = ({
    title,
    message,
    type = "info",
  }: {
    title: string;
    message: string;
    type?: FeedbackType;
  }) => {
    setFeedback({
      visible: true,
      title,
      message,
      type,
    });
  };

  const closeFeedback = () => {
    setFeedback((prev) => ({ ...prev, visible: false }));
  };

  const loadData = useCallback(async (silent = false) => {
    if (!user?.id) return;
    try {
      if (!silent) setLoading(true);

      // 1) ambil points + referral_code
      const { data: customer, error: customerError } = await supabase
        .from("customer")
        .select("points, referral_code")
        .eq("id", user.id)
        .single();

      if (customerError) {
        logErrorToServer({
          error: customerError,
          tag: "HistoryPoint:load customer",
        });
        showFeedback({
          title: "Error",
          message: "Gagal mengambil data poin.",
          type: "error",
        });
        return;
      }

      setPoints(customer?.points ?? 0);

      // generate referral_code jika belum ada
      if (!customer?.referral_code) {
        const { data: generatedCode, error: codeError } = await supabase.rpc(
          "ensure_referral_code",
          { p_user_id: user.id }
        );

        if (codeError) {
          logErrorToServer({
            error: codeError,
            tag: "HistoryPoint:generate",
          });
          showFeedback({
            title: "Error",
            message: "Gagal membuat referral code.",
            type: "error",
          });
        } else if (generatedCode) {
          setUserCode(generatedCode);
        }
      } else {
        setUserCode(customer.referral_code);
      }

      const classifyPointBadge = (
        status: string,
        note?: string | null
      ): HistoryTag | undefined => {
        const n = (note || "").toLowerCase();

        // 1) Loyalty (belanja paket) ⇒ dari trigger award_points_for_package_payment
        if (status === "in" && n.includes("poin loyalty dari paket")) {
          return "LOYALTY_PACKAGE";
        }

        // 2) Bayar booking pakai poin loyalty ⇒ dari pay_booking_with_points_or_package (mode loyalty)
        if (
          status === "out" &&
          n.includes("bayar booking") &&
          n.includes("poin loyalty")
        ) {
          return "LOYALTY_BOOKING";
        }

        // 3) Pemakaian paket sesi (auto poin out) ⇒ nanti note-nya bisa kamu set
        //    misalnya: 'Pemakaian paket sesi (auto poin out) - booking xxx'
        if (status === "out" && n.includes("paket sesi") && n.includes("auto poin")) {
          return "PACKAGE_AUTO_OUT";
        }

        return undefined;
      };


      // 2) ambil history poin dari customer_points_history
      const { data: pointRows, error: pointsError } = await supabase
        .from("customer_points_history")
        .select("id, points, status, note, created_at")
        .eq("customer_id", user.id)
        .order("created_at", { ascending: false });

      if (pointsError) {
        logErrorToServer({
          error: pointsError,
          tag: "HistoryPoint:points_history",
        });
      }

      const pointHistory: HistoryItem[] =
        pointRows?.map((p: any) => ({
          id: p.id,
          type: (p.status === "out" ? "out" : "in") as "in" | "out",
          amount: Number(p.points ?? 0),
          desc: p.note || "Riwayat poin",
          date: p.created_at,
          badge: classifyPointBadge(p.status, p.note), // 👈 badge dari note
        })) ?? [];


      // 3) ambil history referral (sebagai poin masuk)
      const { data: claims, error: claimsError } = await supabase
        .from("customer_referral_claims")
        .select("id, code_owner_id, claimer_id, referral_code, created_at")
        .or(`code_owner_id.eq.${user.id},claimer_id.eq.${user.id}`)
        .order("created_at", { ascending: false });

      if (claimsError) {
        logErrorToServer({
          error: claimsError,
          tag: "HistoryPoint:claims",
        });
      }

      const referralHistory: HistoryItem[] =
        claims?.map((c: any) => ({
          id: c.id,
          type: "in" as const,
          amount: REFERRAL_REWARD,
          desc:
            c.claimer_id === user.id
              ? `Referral reward (pakai kode ${c.referral_code})`
              : `Referral bonus (kode kamu dipakai)`,
          date: c.created_at,
          badge: "REFERRAL", // 👈 selalu referral
        })) ?? [];


      const { data: usageRows, error: usageError } = await supabase
        .from("v_customer_package_usage_history")
        .select(
          "usage_id, service_category_name, sessions_used, booking_id, used_at, coach_name"
        )
        .eq("customer_id", user.id)
        .order("used_at", { ascending: false });


      if (usageError) {
        logErrorToServer({
          error: usageError,
          tag: "HistoryPoint:package_usage",
        });
      }

      const pkgHistory: PackageUsageItem[] =
        usageRows?.map((u: any) => ({
          id: u.usage_id,
          serviceCategoryName: u.service_category_name,
          sessionsUsed: Number(u.sessions_used ?? 0),
          bookingId: u.booking_id,
          date: u.used_at,
          coachName: u.coach_name ?? null,
        })) ?? [];


      setPackageUsage(pkgHistory);

      // 4) gabungkan dan sort by date desc
      const merged = [...pointHistory, ...referralHistory].sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
      );

      setHistory(merged);
    } catch (err) {
      logErrorToServer({
        error: err,
        tag: "HistoryPoint:loadData",
      });
      showFeedback({
        title: "Error",
        message: "Terjadi kesalahan saat memuat data.",
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id) return;
    loadData();
  }, [user?.id, loadData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadData(true);
    setRefreshing(false);
  }, [loadData]);

  // Realtime history (points + referral claims)
  useEffect(() => {
    if (!user?.id) return;

    const channel = supabase
      .channel(`points-history:${user.id}:${Math.random()}`)
      // perubahan di history poin
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "customer_points_history",
          filter: `customer_id=eq.${user.id}`,
        },
        () => {
          loadData();
        }
      )
      // user sebagai pemilik kode referral
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "customer_referral_claims",
          filter: `code_owner_id=eq.${user.id}`,
        },
        () => {
          loadData();
        }
      )
      // user sebagai claimer
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "customer_referral_claims",
          filter: `claimer_id=eq.${user.id}`,
        },
        () => {
          loadData();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id, loadData]);

  const handleClaimReferral = async () => {
    if (!user?.id) {
      showFeedback({
        title: "Error",
        message: "User tidak ditemukan.",
        type: "error",
      });
      return;
    }

    const code = friendCode.trim().toUpperCase();
    if (!code) {
      showFeedback({
        title: "Info",
        message: "Masukkan kode referral teman terlebih dahulu.",
        type: "info",
      });
      return;
    }

    try {
      setLoading(true);

      // panggil RPC claim_referral (atomic)
      const { error } = await supabase.rpc("claim_referral", {
        p_claimer_id: user.id,
        p_referral_code: code,
        p_reward_each: REFERRAL_REWARD,
      });

      if (error) {
        logErrorToServer({
          error: error,
          tag: "HistoryPoint:handleClaimReferral",
        });
        showFeedback({
          title: "Gagal Klaim",
          message: error.message,
          type: "error",
        });
        return;
      }

      showFeedback({
        title: "Berhasil",
        message: "Referral reward berhasil diklaim! 🎉",
        type: "success",
      });

      setFriendCode("");
      setModalVisible(false);

      // reload data points + history
      await loadData();
    } catch (err) {
      logErrorToServer({
        error: err,
        tag: "HistoryPoint:handleClaimReferral (final)",
      });
      showFeedback({
        title: "Error",
        message: "Terjadi kesalahan saat klaim referral.",
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCopyCode = async () => {
    if (!userCode) return;
    await Clipboard.setStringAsync(userCode);
    showFeedback({
      title: "Copied",
      message: "Referral code berhasil disalin.",
      type: "success",
    });
  };

  const filteredHistory = useMemo(
    () =>
      history.filter((item) =>
        filter === "ALL"
          ? true
          : filter === "IN"
            ? item.type === "in"
            : item.type === "out"
      ),
    [history, filter]
  );

  const { totalIn, totalOut } = useMemo(
    () =>
      history.reduce(
        (acc, item) => {
          if (item.type === "in") {
            acc.totalIn += item.amount;
          } else {
            acc.totalOut += item.amount;
          }
          return acc;
        },
        { totalIn: 0, totalOut: 0 }
      ),
    [history]
  );

  const getBadgeLabel = (badge?: HistoryTag): string | null => {
    switch (badge) {
      case "LOYALTY_PACKAGE":
        return "Loyalty (belanja paket)";
      case "REFERRAL":
        return "Referral reward";
      case "PACKAGE_AUTO_OUT":
        return "Pemakaian paket sesi (auto poin out)";
      case "LOYALTY_BOOKING":
        return "Bayar booking pakai poin loyalty";
      default:
        return null;
    }
  };


  // warna header feedback berdasarkan type
  const feedbackColor =
    feedback.type === "success"
      ? "#22c55e"
      : feedback.type === "error"
        ? "#ef4444"
        : "#eab308";

  return (
    <LinearGradient
      colors={["#000000", "#1C1B1B", "#0D0D0D"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ flex: 1 }}
    >
      <SafeAreaView className="flex-1 p-5">
        {/* Header Title */}
        <HeaderActions
          backTo="/customer"
          showChatDot={true}
          onPressChat={() => router.push("/customer/message/CustomerChatList")}
        />

        <Text className="text-[#E7CA66] text-2xl font-semibold text-center pt-2 mb-12">
          Point Summary
        </Text>

        {/* POINT CARD */}
        <View className="bg-[#1A1818] rounded-2xl p-6 border border-[#C79B44]/40 shadow-lg">
          <Text className="text-gray-400 text-sm">Total Available Points</Text>
          <Text className="text-[#E7CA66] text-5xl font-extrabold mt-1">
            {loading ? "..." : points}
          </Text>

          {/* Summary total IN / OUT */}
          <View className="flex-row justify-between mt-4">
            <View>
              <Text className="text-gray-500 text-xs">Total Masuk</Text>
              <Text className="text-[#E7CA66] font-semibold text-sm mt-1">
                + {totalIn}
              </Text>
            </View>
            <View className="items-end">
              <Text className="text-gray-500 text-xs">Total Keluar</Text>
              <Text className="text-[#B8860B] font-semibold text-sm mt-1">
                - {totalOut}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            onPress={() => setModalVisible(true)}
            disabled={loading}
            className={`rounded-xl py-3 mt-5 flex-row items-center justify-center ${loading ? "bg-[#8f7a47]" : "bg-[#C79B44]"
              }`}
          >
            <GiftIcon size={22} color="black" />
            <Text className="text-black ml-2 font-bold text-base">
              Claim Points
            </Text>
          </TouchableOpacity>
        </View>


        {/* FILTER BUTTONS */}
        <View className="flex-row justify-center gap-3 mt-6 mb-3">
          {[
            { key: "ALL", label: "All" },
            { key: "IN", label: "Points In" },
            { key: "OUT", label: "Points Out" },
          ].map((item) => (
            <TouchableOpacity
              key={item.key}
              onPress={() => setFilter(item.key as any)}
              className={`px-4 py-2 rounded-full border ${filter === item.key
                ? "border-[#E7CA66] bg-[#1A1818]"
                : "border-neutral-700"
                }`}
            >
              <Text
                className={
                  filter === item.key ? "text-[#E7CA66]" : "text-gray-400"
                }
              >
                {item.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* LIST HISTORY */}
        <ScrollView
          className="mt-2 flex-1"
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#E7CA66" colors={["#E7CA66"]} />}
        >
          {filteredHistory.length === 0 && (
            <Text className="text-gray-500 text-center mt-4">
              Belum ada riwayat poin.
            </Text>
          )}

          {filteredHistory.map((item) => {
            const badgeLabel = getBadgeLabel(item.badge);

            return (
              <View
                key={item.id}
                className="bg-[#0C0C0C] rounded-xl p-4 border border-[#C79B44]/20 flex-row items-center mb-3"
              >
                {item.type === "in" ? (
                  <PlusCircleIcon size={30} color="#E7CA66" />
                ) : (
                  <MinusCircleIcon size={30} color="#B8860B" />
                )}

                <View className="ml-4 flex-1">
                  <View className="flex-row items-center justify-between">
                    <Text className="text-[#F3E8C9] text-base font-semibold flex-1 mr-2">
                      {item.desc}
                    </Text>

                    {badgeLabel && (
                      <View className="px-2 py-1 rounded-full bg-[#1A1818] border border-[#C79B44]/50">
                        <Text className="text-[10px] text-[#E7CA66] font-semibold">
                          {badgeLabel}
                        </Text>
                      </View>
                    )}
                  </View>

                  <Text className="text-gray-500 text-xs mt-1">
                    {new Date(item.date).toLocaleString()}
                  </Text>
                </View>

                <Text
                  className={`font-bold text-lg ${item.type === "in" ? "text-[#E7CA66]" : "text-[#B8860B]"
                    }`}
                >
                  {item.type === "in" ? "+" : "-"} {item.amount}
                </Text>
              </View>
            );
          })}


          {/* SECTION: RIWAYAT PEMAKAIAN PAKET SESI */}
          <View className="mt-6 mb-4">
            <Text className="text-[#E7CA66] text-base font-semibold mb-2">
              Riwayat Pemakaian Paket Sesi
            </Text>

            {packageUsage.length === 0 ? (
              <Text className="text-gray-500 text-sm">
                Belum ada pemakaian paket sesi.
              </Text>
            ) : (
              packageUsage.map((u) => (
                <View
                  key={u.id}
                  className="bg-[#0C0C0C] rounded-xl p-4 border border-[#C79B44]/20 mb-3"
                >
                  <View className="flex-row justify-between items-center mb-1">
                    <View>
                      <Text className="text-[#F3E8C9] font-semibold text-sm">
                        {u.serviceCategoryName}
                      </Text>
                      {u.coachName && (
                        <Text className="text-gray-400 text-xs mt-1">
                          Coach: <Text className="text-[#E7CA66]">{u.coachName}</Text>
                        </Text>
                      )}
                    </View>

                    {/* Badge kecil di kartu paket sesi */}
                    <View className="items-end">
                      <View className="px-2 py-1 rounded-full bg-[#1A1818] border border-[#C79B44]/50 mb-1">
                        <Text className="text-[10px] text-[#E7CA66] font-semibold">
                          Pemakaian paket sesi (auto poin out)
                        </Text>
                      </View>
                      <Text className="text-[#E7CA66] font-bold text-base">
                        - {u.sessionsUsed} sesi
                      </Text>
                    </View>
                  </View>

                  <Text className="text-gray-400 text-xs">
                    Booking ID: {u.bookingId}
                  </Text>
                  <Text className="text-gray-500 text-[11px] mt-1">
                    {new Date(u.date).toLocaleString()}
                  </Text>
                </View>
              ))
            )}
          </View>

        </ScrollView>

        {/* MODAL CLAIM REFERRAL */}
        <Modal
          visible={modalVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setModalVisible(false)}
        >
          <View className="flex-1 bg-black/60 justify-center items-center px-6">
            <View
              className="bg-[#1A1818] w-full rounded-2xl p-6 border border-[#C79B44]/40"
              style={{ maxWidth: 420 }}
            >
              {/* CLOSE BUTTON */}
              <TouchableOpacity
                onPress={() => setModalVisible(false)}
                className="absolute top-3 right-3 p-1"
              >
                <XMarkIcon size={25} color="#C79B44" />
              </TouchableOpacity>

              <Text className="text-[#E7CA66] text-xl font-bold mb-2">
                Invite & Earn Rewards
              </Text>

              <Text className="text-gray-300 mb-4">
                Share your code with a friend. When they use your code, you both
                earn{" "}
                <Text className="text-[#E7CA66] font-bold">
                  {REFERRAL_REWARD} bonus points
                </Text>
                .
              </Text>

              {/* USER CODE BOX */}
              <View className="bg-[#0C0C0C] rounded-xl p-4 border border-[#C79B44]/30 mb-5">
                <Text className="text-[#C79B44] text-xs">
                  Your Referral Code
                </Text>

                <View className="flex-row items-center justify-between mt-1">
                  <Text
                    className="text-[#E7CA66] text-xl font-extrabold mr-3 flex-1"
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    {userCode || "-"}
                  </Text>

                  <TouchableOpacity
                    onPress={handleCopyCode}
                    disabled={!userCode}
                    className={`px-3 py-1 rounded-full border ${userCode
                      ? "border-[#E7CA66]"
                      : "border-neutral-600 opacity-60"
                      }`}
                  >
                    <Text className="text-[#E7CA66] text-xs font-semibold">
                      Copy
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* FRIEND CODE INPUT */}
              <TextInput
                placeholder="Enter friend's referral code"
                placeholderTextColor="#bba773"
                className="bg-[#0C0C0C] border border-[#C79B44]/40 text-[#F3E8C9] p-4 rounded-xl mb-4"
                value={friendCode}
                onChangeText={setFriendCode}
                autoCapitalize="characters"
              />

              {/* CLAIM REWARD */}
              <TouchableOpacity
                onPress={handleClaimReferral}
                disabled={loading}
                className={`rounded-xl py-3 items-center ${loading ? "bg-[#8f7a47]" : "bg-[#C79B44]"
                  }`}
              >
                <Text className="text-black font-bold text-base">
                  {loading ? "Processing..." : "Claim Reward"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        {/* FEEDBACK MODAL (ganti Alert) */}
        <Modal
          visible={feedback.visible}
          transparent
          animationType="fade"
          onRequestClose={closeFeedback}
        >
          <View className="flex-1 bg-black/50 justify-center items-center px-6">
            <View
              className="bg-[#111111] w-full rounded-2xl border"
              style={{
                maxWidth: 380,
                borderColor: "rgba(231,202,102,0.4)",
              }}
            >
              {/* Header strip */}
              <View
                style={{
                  height: 4,
                  borderTopLeftRadius: 16,
                  borderTopRightRadius: 16,
                  backgroundColor: feedbackColor,
                }}
              />

              <View className="p-5">
                <Text className="text-white font-bold text-lg mb-2">
                  {feedback.title}
                </Text>
                <Text className="text-gray-300 text-sm mb-4">
                  {feedback.message}
                </Text>

                <TouchableOpacity
                  onPress={closeFeedback}
                  className="self-end px-4 py-2 rounded-full bg-[#E7CA66]"
                >
                  <Text className="text-black font-semibold text-sm">OK</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </LinearGradient>
  );
}
