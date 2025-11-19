// customer/point/index.tsx
import React, { useState, useEffect, useMemo } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Modal,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  GiftIcon,
  PlusCircleIcon,
  MinusCircleIcon,
  XMarkIcon,
} from "react-native-heroicons/solid";
import { LinearGradient } from "expo-linear-gradient";
import HeaderActions from "my-coach/components/ui/BackChatHeader";
import { supabase } from "@lib/supabase";
import { useProfile } from "@hooks/useProfile";
import * as Clipboard from "expo-clipboard";

type HistoryItem = {
  id: string;
  type: "in" | "out";
  amount: number;
  desc: string;
  date: string;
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
  const [loading, setLoading] = useState(false);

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

  useEffect(() => {
    if (!user?.id) return;
    loadData();
  }, [user?.id]);

  const loadData = async () => {
    if (!user?.id) return;
    try {
      setLoading(true);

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

      // kalau belum punya referral_code, generate via RPC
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

      // 2) ambil history referral (sebagai poin masuk)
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
      } else if (claims) {
        const mapped: HistoryItem[] = claims.map((c) => ({
          id: c.id,
          type: "in",
          amount: REFERRAL_REWARD,
          desc:
            c.claimer_id === user.id
              ? `Referral reward (pakai kode ${c.referral_code})`
              : `Referral bonus (kode kamu dipakai)`,
          date: c.created_at,
        }));
        setHistory(mapped);
      }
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
  };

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
          onPressChat={() => console.log("chat clicked")}
        />

        <Text className="text-[#E7CA66] text-2xl font-semibold text-center pt-2 mb-12">
          Point Summary
        </Text>

        {/* POINT CARD */}
        <View className="bg-[#1A1818] rounded-2xl p-6 border border-[#C79B44]/40 shadow-lg">
          <Text className="text-gray-400 text-sm">
            Total Available Points
          </Text>
          <Text className="text-[#E7CA66] text-5xl font-extrabold mt-1">
            {loading ? "..." : points}
          </Text>

          <TouchableOpacity
            onPress={() => setModalVisible(true)}
            disabled={loading}
            className={`rounded-xl py-3 mt-5 flex-row items-center justify-center ${
              loading ? "bg-[#8f7a47]" : "bg-[#C79B44]"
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
              className={`px-4 py-2 rounded-full border ${
                filter === item.key
                  ? "border-[#E7CA66] bg-[#1A1818]"
                  : "border-neutral-700"
              }`}
            >
              <Text
                className={
                  filter === item.key
                    ? "text-[#E7CA66]"
                    : "text-gray-400"
                }
              >
                {item.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* LIST HISTORY */}
        <ScrollView className="mt-2 flex-1">
          {filteredHistory.length === 0 && (
            <Text className="text-gray-500 text-center mt-4">
              Belum ada riwayat poin.
            </Text>
          )}

          {filteredHistory.map((item) => (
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
                <Text className="text-[#F3E8C9] text-base font-semibold">
                  {item.desc}
                </Text>
                <Text className="text-gray-500 text-xs mt-1">
                  {new Date(item.date).toLocaleString()}
                </Text>
              </View>

              <Text
                className={`font-bold text-lg ${
                  item.type === "in"
                    ? "text-[#E7CA66]"
                    : "text-[#B8860B]"
                }`}
              >
                {item.type === "in" ? "+" : "-"} {item.amount}
              </Text>
            </View>
          ))}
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
                Share your code with a friend. When they use your code, you
                both earn{" "}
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
                    className={`px-3 py-1 rounded-full border ${
                      userCode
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
                className={`rounded-xl py-3 items-center ${
                  loading ? "bg-[#8f7a47]" : "bg-[#C79B44]"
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
                  <Text className="text-black font-semibold text-sm">
                    OK
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </LinearGradient>
  );
}
