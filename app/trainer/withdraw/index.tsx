import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Modal,
  Animated,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import {
  EyeIcon,
  EyeSlashIcon,
  FunnelIcon,
  CheckCircleIcon,
  ArrowLeftIcon as ArrowLeftIconOutline,
  BackspaceIcon,
} from "react-native-heroicons/outline";
import { CreditCardIcon, ArrowDownIcon, ArrowUpIcon } from "react-native-heroicons/solid";
import HeaderActions from "my-coach/components/ui/BackChatHeader";
import { router, useFocusEffect } from "expo-router";
import { supabase } from "@lib/supabase";
import { showAppAlert } from "@components/ui/AppAlert";
import { useTrainerBankConfigRealtime } from "@hooks/trainer/useTrainerBankConfigRealtime";
import { useTrainerPinStatus } from "@hooks/trainer/useTrainerPinStatus";
import { useTheme } from "@hooks/useTheme";
import PinBoxInput from "@components/trainer/PinBoxInput";
import { useTranslation } from "@lib/i18n/useTranslation";


// ========================================================
// GENERAL UTILITIES
// ========================================================
const formatTanggal = (d: string | Date) => {
  const date = new Date(d);
  if (isNaN(date.getTime())) return "-";

  return date.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
};

type HistoryRow = {
  id: string;
  type: string;
  status: "in" | "out" | string;
  points: number | null;
  amount?: number | null;
  note?: string | null;
  created_at: string;
};

// ========================================================
// WHEEL DATE PICKER - Compact Version
// ========================================================
const WheelPicker = ({
  visible,
  onClose,
  onConfirm,
}: {
  visible: boolean;
  onClose: () => void;
  onConfirm: (iso: string) => void;
}) => {
  const { t } = useTranslation();
  const days = Array.from({ length: 31 }, (_, i) => i + 1);
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "Mei",
    "Jun",
    "Jul",
    "Agu",
    "Sep",
    "Okt",
    "Nov",
    "Des",
  ];
  const years = Array.from({ length: 60 }, (_, i) => 1980 + i);

  const height = 36;

  const [day, setDay] = useState(1);
  const [month, setMonth] = useState(0);
  const [year, setYear] = useState(2024);

  const scrollDay = new Animated.Value(0);
  const scrollMonth = new Animated.Value(0);
  const scrollYear = new Animated.Value(0);

  const sync = (
    value: Animated.Value,
    arr: any[],
    setter: (v: any) => void
  ) => {
    value.addListener(({ value }) => {
      const idx = Math.round(value / height);
      if (idx >= 0 && idx < arr.length) setter(arr[idx]);
    });
  };

  useEffect(() => {
    sync(scrollDay, days, setDay);
    sync(scrollMonth, months, (v) => setMonth(months.indexOf(v)));
    sync(scrollYear, years, setYear);
  }, []);

  const confirm = () => {
    const d = new Date(year, month, day).toISOString();
    onConfirm(d);
  };

  return (
    <Modal visible={visible} transparent>
      <View className="flex-1 justify-end bg-black/60">
        <View className="bg-[#1B1B1B] rounded-t-2xl p-5 border border-[#E7CA66]/20">
          <Text className="text-center text-[#E7CA66] text-lg font-bold mb-4">
            {t("withdraw", "pickDate")}
          </Text>

          <View className="flex-row justify-center gap-4">
            {/* DAY */}
            <ScrollView
              snapToInterval={height}
              onScroll={Animated.event(
                [{ nativeEvent: { contentOffset: { y: scrollDay } } }],
                { useNativeDriver: false }
              )}
              showsVerticalScrollIndicator={false}
              style={{ height: height * 5 }}
            >
              {days.map((d) => (
                <View key={d} className="h-9 justify-center items-center">
                  <Text className="text-gray-200 text-lg">{d}</Text>
                </View>
              ))}
            </ScrollView>

            {/* MONTH */}
            <ScrollView
              snapToInterval={height}
              onScroll={Animated.event(
                [{ nativeEvent: { contentOffset: { y: scrollMonth } } }],
                { useNativeDriver: false }
              )}
              showsVerticalScrollIndicator={false}
              style={{ height: height * 5 }}
            >
              {months.map((m) => (
                <View key={m} className="h-9 justify-center items-center">
                  <Text className="text-gray-200 text-lg">{m}</Text>
                </View>
              ))}
            </ScrollView>

            {/* YEAR */}
            <ScrollView
              snapToInterval={height}
              onScroll={Animated.event(
                [{ nativeEvent: { contentOffset: { y: scrollYear } } }],
                { useNativeDriver: false }
              )}
              showsVerticalScrollIndicator={false}
              style={{ height: height * 5 }}
            >
              {years.map((y) => (
                <View key={y} className="h-9 justify-center items-center">
                  <Text className="text-gray-200 text-lg">{y}</Text>
                </View>
              ))}
            </ScrollView>
          </View>

          <View className="flex-row mt-5 gap-3">
            <TouchableOpacity
              onPress={onClose}
              className="flex-1 p-3 bg-black rounded-xl border border-[#E7CA66]/40"
            >
              <Text className="text-center text-[#E7CA66]">{t("withdraw", "cancel")}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={confirm}
              className="flex-1 p-3 rounded-xl bg-[#E7CA66]"
            >
              <Text className="text-center font-bold text-black">{t("withdraw", "select")}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

// ========================================================
// MAIN SCREEN
// ========================================================
export default function WithdrawScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  // balance = total_points trainer
  const [balance, setBalance] = useState(0);
  const [showBalance, setShowBalance] = useState(true);

  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [filter, setFilter] = useState<"all" | "in" | "out">("all");
  const [openFilter, setOpenFilter] = useState(false);

  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [dateSelect, setDateSelect] = useState<null | "start" | "end">(null);

  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const { config: bankConfig, loading: bankLoading } = useTrainerBankConfigRealtime();
  const { hasPin, loading: pinStatusLoading } = useTrainerPinStatus();

  // ================== Load from Supabase ==================
  const load = async () => {
    try {
      setLoading(true);
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        setBalance(0);
        setHistory([]);
        return;
      }

      const trainerId = user.id;

      // total_points dari tabel trainer
      const { data: trainerRow } = await supabase
        .from("trainer")
        .select("total_points")
        .eq("id", trainerId)
        .maybeSingle();

      setBalance(trainerRow?.total_points ?? 0);

      // history dari trainer_points_history
      const { data: histRows, error: histErr } = await supabase
        .from("trainer_points_history")
        .select(
          "id, type, status, points, amount, note, created_at"
        )
        .eq("trainer_id", trainerId)
        .order("created_at", { ascending: false });

      if (histErr) {
        logErrorToServer({
          error: histErr,
          tag: "WithdrawScreen:load history"
        })
        setHistory([]);
      } else {
        setHistory((histRows ?? []) as HistoryRow[]);
      }
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  // Kartu saldo berada di luar ScrollView, jadi gesture pull-to-refresh di atasnya tidak
  // menjangkau RefreshControl — muat ulang juga setiap layar kembali fokus.
  useFocusEffect(
    React.useCallback(() => {
      load();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])
  );

  useEffect(() => {
    load();

    // realtime trainer_points_history untuk trainer ini
    let channel: ReturnType<typeof supabase.channel> | null = null;

    (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;
      const trainerId = user.id;

      channel = supabase
        .channel(`realtime-trainer-points-history-${Math.random()}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "trainer_points_history",
            filter: `trainer_id=eq.${trainerId}`,
          },
          () => {
            // reload setiap ada perubahan
            load();
          }
        )
        // Saldo (trainer.total_points) bisa berubah tanpa baris history baru — tanpa listener
        // ini angka saldo hanya ikut ter-update setelah aplikasi di-restart.
        .on(
          "postgres_changes",
          { event: "UPDATE", schema: "public", table: "trainer", filter: `id=eq.${trainerId}` },
          () => load()
        )
        .subscribe();
    })();

    return () => {
      if (channel) supabase.removeChannel(channel);
    };
  }, []);

  const filtered = history.filter((h) => {
    if (filter !== "all" && h.status !== filter) return false;

    if (startDate && endDate) {
      const t = new Date(h.created_at);
      if (t < new Date(startDate) || t > new Date(endDate)) return false;
    }
    return true;
  });

  // ================== Withdraw ==================
  const SERVICE_FEE = 10000; // ponytail: flat fee placeholder, Figma tidak jelaskan rumusnya
  type WithdrawStep = "closed" | "amount" | "payment" | "pin" | "success";
  const [step, setStep] = useState<WithdrawStep>("closed");
  const stepFade = React.useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (step === "closed") return;
    stepFade.setValue(0);
    Animated.timing(stepFade, { toValue: 1, duration: 260, useNativeDriver: true }).start();
  }, [step]);

  const [amount, setAmount] = useState("");
  const [all, setAll] = useState(false);

  const proceed = () => {
    const nominal = all ? balance : Number(amount);
    if (!nominal || nominal <= 0) {
      showAppAlert({ type: "error", title: "Gagal", message: "Nominal tidak valid." });
      return;
    }
    if (nominal > balance) {
      showAppAlert({ type: "error", title: "Gagal", message: "Poin tidak mencukupi." });
      return;
    }

    setStep("payment");
  };

  const confirmPaymentDetails = () => {
    setPin("");
    setStep("pin");
  };

  // ================== PIN ==================
  const [pin, setPin] = useState("");
  const [pinSubmitting, setPinSubmitting] = useState(false);

  useEffect(() => {
    if (step === "pin" && pin.length === 6 && !pinSubmitting) {
      submitPin();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pin, step]);

  const submitPin = async () => {
    setPinSubmitting(true);
    try {
      // 1) verifikasi PIN
      const { data: ok, error: pinErr } = await supabase.rpc("trainer_verify_pin", {
        p_pin: pin,
      });

      if (pinErr) {
        logErrorToServer({
          error: pinErr,
          tag: "WithdrawScreen:trainer_verify_pin"
        })
        showAppAlert({ type: "error", title: "Error", message: "Gagal memverifikasi PIN." });
        return;
      }

      if (!ok) {
        showAppAlert({ type: "error", title: "PIN salah", message: "PIN yang kamu masukkan tidak sesuai." });
        setPin("");
        return;
      }

      // 2) pastikan sudah ada config bank (double-check)
      if (!bankConfig) {
        showAppAlert({
          type: "warning",
          title: "Belum ada rekening",
          message: "Silakan atur rekening bank terlebih dahulu di menu Saved Bank Account.",
        });
        return;
      }
    } finally {
      setPinSubmitting(false);
    }

    try {
      setLoading(true);
      const nominal = all ? balance : Number(amount);

      if (!nominal || nominal <= 0) {
        showAppAlert({ type: "error", title: "Gagal", message: "Nominal tidak valid." });
        return;
      }
      if (nominal > balance) {
        showAppAlert({ type: "error", title: "Gagal", message: "Poin tidak mencukupi." });
        return;
      }

      // 3) panggil RPC di database (otomatis:
      //    - kurangi trainer.total_points
      //    - insert trainer_points_history
      //    - insert trainer_withdraw_requests)
      const { error: rpcErr } = await supabase.rpc("trainer_submit_withdraw", {
        p_points: nominal,
      });

      if (rpcErr) {
        logErrorToServer({
          error: rpcErr,
          tag: "WithdrawScreen:trainer_submit_withdraw"
        })
        showAppAlert({
          type: "error",
          title: "Gagal",
          message: rpcErr.message || "Gagal mengirim permintaan pencairan.",
        });
        return;
      }

      // 4) reset state
      setPin("");
      setAll(false);
      setAmount("");

      // 5) force reload supaya langsung kelihatan tanpa pindah halaman
      await load();

      setStep("success");
    } catch (e: any) {
      logErrorToServer({
        error: e,
        tag: "WithdrawScreen:submitPin withdraw"
      })
      showAppAlert({ type: "error", title: "Error", message: "Terjadi kesalahan saat mengirim permintaan." });
    } finally {
      setLoading(false);
    }
  };



  const openWithdraw = () => {
    if (bankLoading || pinStatusLoading) {
      showAppAlert({ type: "info", title: "Mohon tunggu", message: "Sedang memuat data keamanan." });
      return;
    }

    if (!bankConfig) {
      showAppAlert({
        type: "warning",
        title: "Belum ada rekening",
        message: "Silakan atur rekening bank terlebih dahulu di menu Saved Bank Account.",
      });
      return;
    }

    if (!hasPin) {
      showAppAlert({
        type: "warning",
        title: "Belum ada PIN",
        message: "Silakan buat PIN keamanan di menu Privacy > PIN sebelum melakukan penarikan.",
      });
      return;
    }

    setAmount("");
    setAll(false);
    setStep("amount");
  };

  return (
    <LinearGradient
      colors={colors.gradient}
      style={{ flex: 1, paddingTop: 50, paddingHorizontal: 16 }}
    >
      {/* TITLE */}
      <HeaderActions
        backTo="/trainer"
        title={t("withdraw", "title")}
        showChatDot={true}
        onPressChat={() => router.push("/trainer/message/TrainerChatList")}
      />
      <View style={{ height: 96 }} />

      {/* SALDO / TOTAL POINTS */}
      <View className="bg-[#1B1B1B] rounded-2xl p-5 border border-[#E7CA66]/20 mb-4">
        <Text className="text-gray-400">{t("withdraw", "balance")}</Text>

        <View className="flex-row justify-between items-center mt-2">
          <View className="flex-row items-center" style={{ gap: 8, flex: 1 }}>
            <CreditCardIcon color="#E7CA66" size={22} />
            <Text className="text-[#E7CA66] text-2xl font-bold" numberOfLines={1}>
              {showBalance ? `Rp ${balance.toLocaleString("id-ID")}` : "•••••••"}
            </Text>
          </View>

          <TouchableOpacity onPress={() => setShowBalance(!showBalance)}>
            {showBalance ? (
              <EyeSlashIcon color="#E7CA66" size={22} />
            ) : (
              <EyeIcon color="#E7CA66" size={22} />
            )}
          </TouchableOpacity>
        </View>

        <View className="flex-row justify-end mt-4">
          <TouchableOpacity
            onPress={openWithdraw}
            className="bg-[#E7CA66] px-6 py-2.5 rounded-xl items-center"
            disabled={loading}
          >
            <Text className="text-black font-bold">
              {t("withdraw", "withdraw")}
            </Text>
          </TouchableOpacity>
        </View>

        {loading && (
          <Text className="text-xs text-gray-400 mt-2 text-right">
            Memuat / mengirim data...
          </Text>
        )}
      </View>

      {/* FILTER */}
      <TouchableOpacity
        className="flex-row items-center mb-4"
        onPress={() => setOpenFilter(!openFilter)}
      >
        <FunnelIcon color="#E7CA66" size={20} />
        <Text className="text-[#E7CA66] ml-2">{t("withdraw", "filterHistory")}</Text>
      </TouchableOpacity>

      {openFilter && (
        <View className="bg-[#1B1B1B] p-4 rounded-xl border border-[#E7CA66]/20 mb-4">
          <View className="flex-row mb-4">
            {(["all", "in", "out"] as const).map((x) => (
              <TouchableOpacity
                key={x}
                onPress={() => setFilter(x)}
                className={`px-4 py-2 rounded-xl mr-2 ${filter === x ? "bg-[#E7CA66]" : "bg-[#2b2b2b]"
                  }`}
              >
                <Text
                  className={`${filter === x ? "text-black" : "text-gray-300"
                    } font-semibold`}
                >
                  {x === "all"
                    ? t("withdraw", "filterAll")
                    : x === "in"
                      ? t("withdraw", "filterIn")
                      : t("withdraw", "filterOut")}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* DATE RANGE */}
          <TouchableOpacity
            onPress={() => setDateSelect("start")}
            className="bg-black/40 p-3 rounded-xl border border-[#E7CA66]/30 mb-3"
          >
            <Text className="text-gray-200">
              {startDate ? formatTanggal(startDate) : t("withdraw", "startDate")}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setDateSelect("end")}
            className="bg-black/40 p-3 rounded-xl border border-[#E7CA66]/30"
          >
            <Text className="text-gray-200">
              {endDate ? formatTanggal(endDate) : t("withdraw", "endDate")}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* HISTORY */}
      <Text className="text-[#E7CA66] mb-2 font-semibold">{t("withdraw", "pointHistory")}</Text>

      <ScrollView
        className="flex-1"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#E7CA66" colors={["#E7CA66"]} />}
      >
        {filtered.length === 0 && !loading && (
          <Text className="text-gray-500 text-center mt-5">
            {t("withdraw", "noHistory")}
          </Text>
        )}

        {filtered.map((h) => {
          const isIn = h.status === "in";
          const label =
            h.type === "session_income"
              ? t("withdraw", "sessionIncome")
              : h.type === "withdraw_request"
                ? t("withdraw", "withdrawRequest")
                : isIn
                  ? t("withdraw", "pointIn")
                  : t("withdraw", "pointOut");

          const pts = h.points ?? 0;

          return (
            <View
              key={h.id}
              className="bg-[#1B1B1B] p-4 rounded-xl border border-[#E7CA66]/20 mb-3 flex-row items-center"
              style={{ gap: 12 }}
            >
              <View
                style={{
                  width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center",
                  backgroundColor: isIn ? "rgba(42,198,89,0.15)" : "rgba(229,109,97,0.15)",
                }}
              >
                {isIn ? <ArrowDownIcon color="#2AC659" size={16} /> : <ArrowUpIcon color="#E56D61" size={16} />}
              </View>
              <View className="flex-1">
                <View className="flex-row justify-between">
                  <Text className="text-gray-300">{label}</Text>
                  <Text
                    className={`font-bold ${isIn ? "text-green-400" : "text-red-400"
                      }`}
                  >
                    {isIn ? "+" : "-"} {pts.toLocaleString("id-ID")} {t("withdraw", "points")}
                  </Text>
                </View>
                {h.note ? (
                  <Text className="text-gray-400 text-xs mt-1">
                    {h.note}
                  </Text>
                ) : null}
                <Text className="text-gray-500 text-xs mt-1">
                  {formatTanggal(h.created_at)}
                </Text>
              </View>
            </View>
          );
        })}
      </ScrollView>

      {/* ===================================================== */}
      {/* WITHDRAW FLOW — full-screen step-by-step (Figma "Withdraw Balance") */}
      {/* ===================================================== */}
      <Modal visible={step !== "closed"} animationType="slide" onRequestClose={() => setStep("closed")}>
        <LinearGradient colors={colors.gradient} style={{ flex: 1, paddingTop: 50, paddingHorizontal: 16 }}>
          {step !== "success" && (
            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 24 }}>
              <TouchableOpacity
                onPress={() => {
                  if (step === "amount") setStep("closed");
                  else if (step === "payment") setStep("amount");
                  else if (step === "pin") setStep("payment");
                }}
                style={{ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: colors.iconSurface, borderWidth: 1, borderColor: colors.border }}
              >
                <ArrowLeftIconOutline color="#E7CA66" size={18} />
              </TouchableOpacity>
              <Text style={{ color: colors.text, fontSize: 17, fontWeight: "700", marginLeft: 12 }}>
                {step === "pin" ? t("withdraw", "enterPin") : t("withdraw", "withdrawBalance")}
              </Text>
            </View>
          )}

          <Animated.View style={{ flex: 1, opacity: stepFade }}>
            {step === "amount" && (
              <View style={{ flex: 1 }}>
                <Text className="text-gray-400 mb-2">{t("withdraw", "inputAmount")}</Text>
                <View className="flex-row items-center justify-between bg-black/30 border border-[#E7CA66]/20 rounded-xl p-4">
                  <Text className="text-gray-200 text-xl font-bold">
                    Rp {amount ? Number(amount).toLocaleString("id-ID") : "0"}
                  </Text>
                  <TouchableOpacity
                    onPress={() => {
                      const next = !all;
                      setAll(next);
                      setAmount(next ? balance.toString() : "");
                    }}
                    className="bg-[#E7CA66] px-4 py-2 rounded-lg"
                  >
                    <Text className="text-black font-bold text-xs">{t("withdraw", "withdrawAll")}</Text>
                  </TouchableOpacity>
                </View>

                <View className="flex-row justify-between items-center bg-black/30 border border-[#E7CA66]/20 rounded-xl p-3 mt-4">
                  <Text className="text-gray-400">{t("withdraw", "availableBalance")}</Text>
                  <View className="flex-row items-center" style={{ gap: 6 }}>
                    <CreditCardIcon color="#E7CA66" size={16} />
                    <Text className="text-[#E7CA66] font-bold">Rp {balance.toLocaleString("id-ID")}</Text>
                  </View>
                </View>

                {/* Custom numpad — input nominal, bukan kode rahasia, jadi keypad on-screen di sini sesuai Figma (beda kasus dari PIN/OTP) */}
                <View style={{ flex: 1, justifyContent: "center", marginTop: 24 }}>
                  {[["1", "2", "3"], ["4", "5", "6"], ["7", "8", "9"], ["", "0", "back"]].map((row, ri) => (
                    <View key={ri} style={{ flexDirection: "row", justifyContent: "space-around", marginBottom: 18 }}>
                      {row.map((key, ki) => {
                        if (key === "") return <View key={ki} style={{ width: 72, height: 56 }} />;
                        if (key === "back") {
                          return (
                            <TouchableOpacity
                              key={ki}
                              onPress={() => { setAll(false); setAmount((a) => a.slice(0, -1)); }}
                              style={{ width: 72, height: 56, alignItems: "center", justifyContent: "center" }}
                            >
                              <BackspaceIcon color="#E7CA66" size={26} />
                            </TouchableOpacity>
                          );
                        }
                        return (
                          <TouchableOpacity
                            key={ki}
                            onPress={() => { setAll(false); setAmount((a) => (a === "0" ? key : a + key)); }}
                            style={{ width: 72, height: 56, alignItems: "center", justifyContent: "center" }}
                          >
                            <Text style={{ color: colors.text, fontSize: 26, fontWeight: "600" }}>{key}</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  ))}
                </View>

                <TouchableOpacity onPress={proceed} className="bg-[#E7CA66] p-4 rounded-xl items-center mb-4">
                  <Text className="text-black font-bold">{t("withdraw", "withdraw")}</Text>
                </TouchableOpacity>
              </View>
            )}

            {step === "payment" && (() => {
              const nominal = all ? balance : Number(amount) || 0;
              const total = Math.max(nominal - SERVICE_FEE, 0);
              return (
                <View style={{ flex: 1 }}>
                  <Text className="text-gray-400 font-semibold mb-3">{t("withdraw", "paymentDetails")}</Text>
                  <View className="flex-row justify-between mb-3">
                    <Text className="text-gray-400">{t("withdraw", "totalWithdraw")}</Text>
                    <Text className="text-gray-200">Rp {nominal.toLocaleString("id-ID")}</Text>
                  </View>
                  <View className="flex-row justify-between mb-3">
                    <Text className="text-gray-400">{t("withdraw", "serviceFee")}</Text>
                    <Text className="text-gray-200">Rp {SERVICE_FEE.toLocaleString("id-ID")}</Text>
                  </View>
                  <View className="border-t border-[#E7CA66]/20 pt-3 mb-4 flex-row justify-between">
                    <Text className="text-gray-300 font-semibold">{t("withdraw", "total")}</Text>
                    <Text className="text-[#E7CA66] font-bold">Rp {total.toLocaleString("id-ID")}</Text>
                  </View>

                  <Text className="text-gray-400 mb-2">{t("withdraw", "paymentMethod")}</Text>
                  <TouchableOpacity className="bg-black/30 border border-[#E7CA66]/20 rounded-xl p-4 mb-6" onPress={() => router.push("/trainer/bankconfig")}>
                    <Text className="text-gray-200 font-bold">{bankConfig?.bank_name ?? "-"}</Text>
                    <Text className="text-gray-400 text-xs mt-1">
                      {bankConfig?.account_holder ?? "-"}  {bankConfig?.account_number ?? "-"}
                    </Text>
                  </TouchableOpacity>

                  <View style={{ flex: 1 }} />

                  <TouchableOpacity onPress={confirmPaymentDetails} className="bg-[#E7CA66] p-4 rounded-xl items-center mb-4">
                    <Text className="text-black font-bold">{t("withdraw", "withdraw")}</Text>
                  </TouchableOpacity>
                </View>
              );
            })()}

            {step === "pin" && (
              <View style={{ flex: 1, alignItems: "center", paddingTop: 40 }}>
                <Text className="text-center text-[#E7CA66] text-xl font-bold mb-8">
                  {t("withdraw", "enterPinConfirm")}
                </Text>
                <PinBoxInput key={step} value={pin} onChangeText={setPin} length={6} autoFocus />
                {pinSubmitting && <ActivityIndicator color="#E7CA66" style={{ marginTop: 16 }} />}
              </View>
            )}

            {step === "success" && (
              <View className="flex-1 items-center justify-center px-8">
                <CreditCardIcon color="#E7CA66" size={72} />
                <Text className="text-white text-xl font-extrabold text-center mt-6 tracking-wide">
                  {t("withdraw", "successTitle")}
                </Text>
                <Text className="text-gray-400 text-center mt-2">
                  {t("withdraw", "successDesc")}
                </Text>
                <TouchableOpacity
                  onPress={() => setStep("closed")}
                  className="bg-[#E7CA66] w-full p-4 rounded-xl items-center mt-8"
                >
                  <Text className="text-black font-bold">{t("withdraw", "backToHome")}</Text>
                </TouchableOpacity>
              </View>
            )}
          </Animated.View>
        </LinearGradient>
      </Modal>

      {/* ===================================================== */}
      {/* DATE PICKER */}
      {/* ===================================================== */}
      <WheelPicker
        visible={dateSelect !== null}
        onClose={() => setDateSelect(null)}
        onConfirm={(iso) => {
          dateSelect === "start" ? setStartDate(iso) : setEndDate(iso);
          setDateSelect(null);
        }}
      />
    </LinearGradient>
  );
}
