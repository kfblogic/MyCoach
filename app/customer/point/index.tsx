// app/customer/point/index.tsx — Figma_Customer/Home/Points.png & Points-1.png
import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Modal,
  RefreshControl,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import * as Clipboard from "expo-clipboard";

import HeaderActions, { useHeaderContentTop } from "@ui/BackChatHeader";
import { supabase } from "@lib/supabase";
import { useProfile } from "@hooks/useProfile";
import { logErrorToServer } from "@lib/errorLogger";
import { showAppAlert } from "@components/ui/AppAlert";
import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { svgIcon } from "@lib/icons";
import { CUSTOMER_POINT_IDR } from "@lib/customer/points";
import CoinsSvg from "@icons/coins.svg";
import MoneyInSvg from "@icons/money-in.svg";
import MoneyOutSvg from "@icons/money-out.svg";
import AddSvg from "@icons/add.svg";
import CrossSvg from "@icons/cross.svg";
import CopySvg from "@icons/copy.svg";
import GiftSvg from "@icons/gift.svg";

const CoinsIcon = svgIcon(CoinsSvg);
const MoneyInIcon = svgIcon(MoneyInSvg);
const MoneyOutIcon = svgIcon(MoneyOutSvg);
const PlusIcon = svgIcon(AddSvg);
const CloseIcon = svgIcon(CrossSvg);
const CopyIcon = svgIcon(CopySvg);
const GiftIcon = svgIcon(GiftSvg);

type HistoryItem = {
  id: string;
  type: "in" | "out";
  amount: number;
  desc: string;
  date: string;
};

/** Harus sama dengan p_reward_each di RPC claim_referral. */
const REFERRAL_REWARD = 100;

const H_PAD = cw(4.3);

function formatWhen(iso: string): string {
  const d = new Date(iso);
  const date = d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const time = `${String(d.getHours()).padStart(2, "0")}.${String(d.getMinutes()).padStart(2, "0")}`;
  return `${date} ${time}`;
}

function HistoryRow({ item }: { item: HistoryItem }) {
  const isIn = item.type === "in";
  const color = isIn ? C.success : C.error;
  const surface = isIn ? C.successSurface : C.errorSurface;
  const Icon = isIn ? MoneyInIcon : MoneyOutIcon;

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: C.surface,
        borderRadius: cw(3.2),
        paddingVertical: cw(3),
        paddingHorizontal: cw(3.2),
        marginBottom: hp("1.1%"),
      }}
    >
      <View
        style={{
          width: cw(8.6),
          height: cw(8.6),
          borderRadius: cw(2.2),
          backgroundColor: surface,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon size={cw(4.4)} color={color} />
      </View>
      <View style={{ flex: 1, marginLeft: cw(3) }}>
        <Text numberOfLines={1} style={{ fontFamily: F.body, fontSize: cw(3.7), color: C.textPrimary }}>
          {item.desc}
        </Text>
        <Text style={{ fontFamily: F.body, fontSize: cw(2.9), color: C.textMuted, marginTop: cw(0.8) }}>
          {formatWhen(item.date)}
        </Text>
      </View>
      <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.9), color }}>
        {isIn ? "+" : "-"}
        {item.amount} Pts
      </Text>
    </View>
  );
}

export default function CustomerPoints() {
  const { user } = useProfile();
  const headerTop = useHeaderContentTop();
  const insets = useSafeAreaInsets();

  const [points, setPoints] = useState(0);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [userCode, setUserCode] = useState("");
  const [friendCode, setFriendCode] = useState("");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(
    async (silent = false) => {
      if (!user?.id) return;
      try {
        if (!silent) setLoading(true);

        const { data: customer, error: customerError } = await supabase
          .from("customer")
          .select("points, referral_code")
          .eq("id", user.id)
          .single();

        if (customerError) {
          logErrorToServer({ error: customerError, tag: "CustomerPoints:load customer" });
          showAppAlert({ type: "error", title: "Error", message: "Gagal mengambil data poin." });
          return;
        }

        setPoints(customer?.points ?? 0);

        if (!customer?.referral_code) {
          const { data: generatedCode, error: codeError } = await supabase.rpc("ensure_referral_code", {
            p_user_id: user.id,
          });
          if (codeError) {
            logErrorToServer({ error: codeError, tag: "CustomerPoints:ensure_referral_code" });
          } else if (generatedCode) {
            setUserCode(generatedCode);
          }
        } else {
          setUserCode(customer.referral_code);
        }

        const { data: pointRows, error: pointsError } = await supabase
          .from("customer_points_history")
          .select("id, points, status, note, created_at")
          .eq("customer_id", user.id)
          .order("created_at", { ascending: false });

        if (pointsError) {
          logErrorToServer({ error: pointsError, tag: "CustomerPoints:points_history" });
        }

        const pointHistory: HistoryItem[] =
          pointRows?.map((p: any) => ({
            id: p.id,
            type: (p.status === "out" ? "out" : "in") as "in" | "out",
            amount: Number(p.points ?? 0),
            desc: p.note || "Riwayat poin",
            date: p.created_at,
          })) ?? [];

        // Klaim referral belum punya baris di customer_points_history, jadi
        // ditambahkan manual supaya ikut tampil di daftar History.
        const { data: claims, error: claimsError } = await supabase
          .from("customer_referral_claims")
          .select("id, code_owner_id, claimer_id, referral_code, created_at")
          .or(`code_owner_id.eq.${user.id},claimer_id.eq.${user.id}`)
          .order("created_at", { ascending: false });

        if (claimsError) {
          logErrorToServer({ error: claimsError, tag: "CustomerPoints:claims" });
        }

        const referralHistory: HistoryItem[] =
          claims?.map((c: any) => ({
            id: c.id,
            type: "in" as const,
            amount: REFERRAL_REWARD,
            desc: c.claimer_id === user.id ? "Claim Points Friend" : "Referral Bonus",
            date: c.created_at,
          })) ?? [];

        setHistory(
          [...pointHistory, ...referralHistory].sort(
            (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
          )
        );
      } catch (err) {
        logErrorToServer({ error: err, tag: "CustomerPoints:loadData" });
      } finally {
        setLoading(false);
      }
    },
    [user?.id]
  );

  useEffect(() => {
    if (!user?.id) return;
    loadData();
  }, [user?.id, loadData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadData(true);
    setRefreshing(false);
  }, [loadData]);

  useEffect(() => {
    if (!user?.id) return;

    const channel = supabase
      .channel(`points-history:${user.id}:${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "customer_points_history", filter: `customer_id=eq.${user.id}` },
        () => loadData(true)
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "customer_referral_claims", filter: `code_owner_id=eq.${user.id}` },
        () => loadData(true)
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "customer_referral_claims", filter: `claimer_id=eq.${user.id}` },
        () => loadData(true)
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id, loadData]);

  const handleClaimReferral = async () => {
    if (!user?.id) return;
    const code = friendCode.trim().toUpperCase();
    if (!code) {
      showAppAlert({ type: "info", title: "Info", message: "Masukkan kode referral teman terlebih dahulu." });
      return;
    }

    try {
      setClaiming(true);
      const { error } = await supabase.rpc("claim_referral", {
        p_claimer_id: user.id,
        p_referral_code: code,
        p_reward_each: REFERRAL_REWARD,
      });

      if (error) {
        logErrorToServer({ error, tag: "CustomerPoints:claim_referral" });
        showAppAlert({ type: "error", title: "Gagal Klaim", message: error.message });
        return;
      }

      setFriendCode("");
      setInviteOpen(false);
      showAppAlert({ type: "success", title: "Berhasil", message: "Referral reward berhasil diklaim." });
      await loadData(true);
    } finally {
      setClaiming(false);
    }
  };

  const handleCopyCode = async () => {
    if (!userCode) return;
    await Clipboard.setStringAsync(userCode);
    showAppAlert({ type: "success", title: "Copied", message: "Referral code berhasil disalin." });
  };

  const rateLabel = useMemo(
    () => `1 points ≈ Rp ${CUSTOMER_POINT_IDR.toLocaleString("id-ID")}`,
    []
  );

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <HeaderActions
        backTo="/customer"
        title="Points"
        forceDark
        onPressChat={() => router.push("/customer/message/CustomerChatList")}
      />

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: H_PAD, paddingTop: headerTop, paddingBottom: hp("6%") }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} colors={[C.primary]} />
        }
      >
        {/* KARTU POIN */}
        <View style={{ backgroundColor: C.surface, borderRadius: cw(3.2), padding: cw(4.2) }}>
          <Text style={{ fontFamily: F.body, fontSize: cw(3.7), color: C.textPrimary }}>Your Points</Text>

          <View style={{ flexDirection: "row", alignItems: "center", marginTop: cw(3.2) }}>
            <CoinsIcon size={cw(9)} color={C.primary} />
            <Text
              style={{
                fontFamily: F.heading,
                fontSize: cw(10),
                color: C.textPrimary,
                marginLeft: cw(3),
                letterSpacing: 0.5,
              }}
            >
              {loading ? "…" : points}
            </Text>
          </View>

          <Text style={{ fontFamily: F.body, fontSize: cw(3.2), color: C.textSecondary, marginTop: cw(2.4) }}>
            {rateLabel}
          </Text>

          <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: cw(3), marginTop: cw(4.2) }}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => setInviteOpen(true)}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: cw(2),
                borderWidth: 1,
                borderColor: C.primary,
                borderRadius: cw(2.2),
                paddingHorizontal: cw(4),
                paddingVertical: cw(2.4),
              }}
            >
              <GiftIcon size={cw(4.2)} color={C.primary} />
              <Text style={{ fontFamily: F.bodyMedium, fontSize: cw(3.6), color: C.primary }}>Claim Points</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => router.push("/customer/point/topup")}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: cw(2),
                backgroundColor: C.primary,
                borderRadius: cw(2.2),
                paddingHorizontal: cw(4),
                paddingVertical: cw(2.4),
              }}
            >
              <PlusIcon size={cw(4.2)} color={C.bg} />
              <Text style={{ fontFamily: F.bodyMedium, fontSize: cw(3.6), color: C.bg }}>Top Up</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* HISTORY */}
        <Text
          style={{
            fontFamily: F.bodySemiBold,
            fontSize: cw(4),
            color: C.textPrimary,
            marginTop: hp("2.4%"),
            marginBottom: hp("1.4%"),
          }}
        >
          History
        </Text>

        {history.length === 0 ? (
          <Text
            style={{
              fontFamily: F.body,
              fontSize: cw(3.4),
              color: C.textSecondary,
              textAlign: "center",
              marginTop: hp("6%"),
            }}
          >
            {loading ? "Loading point history…" : "No point history yet."}
          </Text>
        ) : (
          history.map((item) => <HistoryRow key={item.id} item={item} />)
        )}
      </ScrollView>

      {/* INVITE & EARN REWARDS — bottom sheet (Points-1.png) */}
      <Modal visible={inviteOpen} transparent animationType="slide" onRequestClose={() => setInviteOpen(false)}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" }}>
          <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={() => setInviteOpen(false)} />
          <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
            <SafeAreaView edges={["bottom"]} style={{ backgroundColor: C.bg }}>
              <View
                style={{
                  backgroundColor: C.bg,
                  borderTopLeftRadius: cw(5),
                  borderTopRightRadius: cw(5),
                  paddingHorizontal: H_PAD,
                  paddingTop: cw(5),
                  paddingBottom: Math.max(insets.bottom, cw(4)),
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                  <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(4.6), color: C.textPrimary }}>
                    Invite & Earn Rewards
                  </Text>
                  <TouchableOpacity onPress={() => setInviteOpen(false)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                    <CloseIcon size={cw(4.6)} color={C.textSecondary} />
                  </TouchableOpacity>
                </View>

                <Text
                  style={{
                    fontFamily: F.body,
                    fontSize: cw(3.5),
                    color: C.textSecondary,
                    marginTop: cw(3.2),
                    lineHeight: cw(5.2),
                  }}
                >
                  Share your code with a friend. When they use your code, you both earn{" "}
                  <Text style={{ color: C.primary, fontFamily: F.bodySemiBold }}>{REFERRAL_REWARD} points</Text>
                </Text>

                <View style={{ backgroundColor: C.surface, borderRadius: cw(3.2), padding: cw(4), marginTop: cw(4) }}>
                  <Text style={{ fontFamily: F.bodyMedium, fontSize: cw(3.5), color: C.textPrimary }}>
                    Your Referal Code
                  </Text>
                  <View style={{ flexDirection: "row", alignItems: "center", marginTop: cw(2.4) }}>
                    <Text
                      numberOfLines={1}
                      style={{ flex: 1, fontFamily: F.heading, fontSize: cw(8), color: C.textPrimary, letterSpacing: 1 }}
                    >
                      {userCode || "—"}
                    </Text>
                    <TouchableOpacity
                      activeOpacity={0.85}
                      onPress={handleCopyCode}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: cw(1.4),
                        borderWidth: 1,
                        borderColor: C.primary,
                        borderRadius: cw(2),
                        paddingHorizontal: cw(3.2),
                        paddingVertical: cw(1.8),
                      }}
                    >
                      <CopyIcon size={cw(3.4)} color={C.primary} />
                      <Text style={{ fontFamily: F.bodyMedium, fontSize: cw(3.3), color: C.primary }}>Copy</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: cw(2.6),
                    backgroundColor: C.bg,
                    borderWidth: 1,
                    borderColor: C.border,
                    borderRadius: cw(3.2),
                    paddingHorizontal: cw(4),
                    marginTop: cw(3.4),
                  }}
                >
                  <GiftIcon size={cw(4.4)} color={C.textMuted} />
                  <TextInput
                    value={friendCode}
                    onChangeText={setFriendCode}
                    placeholder="Enter friend's referral code"
                    placeholderTextColor={C.placeholder}
                    autoCapitalize="characters"
                    style={{
                      flex: 1,
                      fontFamily: F.body,
                      fontSize: cw(3.6),
                      color: C.textPrimary,
                      paddingVertical: cw(3.6),
                    }}
                  />
                </View>

                <TouchableOpacity
                  activeOpacity={0.85}
                  disabled={claiming}
                  onPress={handleClaimReferral}
                  style={{
                    backgroundColor: claiming ? C.primaryHover : C.primary,
                    borderRadius: cw(3.2),
                    paddingVertical: cw(4),
                    alignItems: "center",
                    marginTop: cw(4),
                  }}
                >
                  <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(4), color: C.bg }}>
                    {claiming ? "Memproses…" : "Claim Reward"}
                  </Text>
                </TouchableOpacity>
              </View>
            </SafeAreaView>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </View>
  );
}
