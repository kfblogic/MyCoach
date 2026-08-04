import React, { useEffect, useMemo, useState } from "react";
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
import {
  EyeIcon,
  EyeSlashIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ArrowLeftIcon as ArrowLeftIconOutline,
  BackspaceIcon,
} from "react-native-heroicons/outline";
import HeaderActions from "my-coach/components/ui/BackChatHeader";
import { router, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { supabase } from "@lib/supabase";
import { showAppAlert } from "@components/ui/AppAlert";
import { useTrainerBankConfigRealtime } from "@hooks/trainer/useTrainerBankConfigRealtime";
import { useTrainerPinStatus } from "@hooks/trainer/useTrainerPinStatus";
import { useTrainerChatList } from "@hooks/trainer/useTrainerChatList";
import PinBoxInput from "@ui/PinBoxInput";
import { useTranslation } from "@lib/i18n/useTranslation";
import { C, F } from "@components/auth/AuthTokens";
import { PointsIcon, WalletCheckIcon, MoneyInIcon, MoneyOutIcon } from "@lib/icons";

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

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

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
// MAIN SCREEN
// ========================================================
export default function WithdrawScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  // balance = total_points trainer
  const [balance, setBalance] = useState(0);
  const [showBalance, setShowBalance] = useState(true);

  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [selectedMonth, setSelectedMonth] = useState(() => new Date());
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);

  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const { accounts: bankAccounts, loading: bankLoading } = useTrainerBankConfigRealtime();
  const [selectedBankId, setSelectedBankId] = useState<string | null>(null);
  const [bankPickerOpen, setBankPickerOpen] = useState(false);
  useEffect(() => {
    if (!selectedBankId && bankAccounts.length > 0) setSelectedBankId(bankAccounts[0].id);
  }, [bankAccounts, selectedBankId]);
  const bankConfig = bankAccounts.find((a) => a.id === selectedBankId) ?? bankAccounts[0] ?? null;
  const { hasPin, loading: pinStatusLoading } = useTrainerPinStatus();
  const { chats } = useTrainerChatList();
  const hasUnreadChat = chats.some((c) => c.unread > 0);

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

  const filtered = useMemo(
    () =>
      history.filter((h) => {
        const d = new Date(h.created_at);
        return d.getFullYear() === selectedMonth.getFullYear() && d.getMonth() === selectedMonth.getMonth();
      }),
    [history, selectedMonth]
  );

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
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: 50, paddingHorizontal: 16 }}>
      {/* TITLE */}
      <HeaderActions
        backTo="/trainer"
        title={t("withdraw", "title")}
        showChatDot={hasUnreadChat}
        onPressChat={() => router.push("/trainer/message/TrainerChatList")}
        forceDark
      />
      <View style={{ height: 96 }} />

      {/* SALDO / TOTAL POINTS */}
      <View style={{ backgroundColor: C.surface, borderRadius: 16, padding: 20, marginBottom: 16 }}>
        <Text style={{ color: C.textSecondary, fontFamily: F.body }}>{t("withdraw", "balance")}</Text>

        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 8 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
            <PointsIcon color={C.primary} size={22} />
            <Text style={{ color: C.textPrimary, fontSize: 22, fontWeight: "700" }} numberOfLines={1}>
              {showBalance ? `Rp ${balance.toLocaleString("id-ID")}` : "•••••••"}
            </Text>
          </View>

          <TouchableOpacity onPress={() => setShowBalance(!showBalance)}>
            {showBalance ? (
              <EyeSlashIcon color={C.primary} size={22} />
            ) : (
              <EyeIcon color={C.primary} size={22} />
            )}
          </TouchableOpacity>
        </View>

        <View style={{ flexDirection: "row", justifyContent: "flex-end", marginTop: 16 }}>
          <TouchableOpacity
            onPress={openWithdraw}
            style={{ backgroundColor: C.primary, paddingHorizontal: 24, paddingVertical: 10, borderRadius: 12, alignItems: "center" }}
            disabled={loading}
          >
            <Text style={{ color: "#1C1C1C", fontWeight: "700" }}>
              {t("withdraw", "withdraw")}
            </Text>
          </TouchableOpacity>
        </View>

        {loading && (
          <Text style={{ fontSize: 11, color: C.textMuted, marginTop: 8, textAlign: "right" }}>
            Memuat / mengirim data...
          </Text>
        )}
      </View>

      {/* HISTORY + MONTH CHIP */}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
        <Text style={{ color: C.textPrimary, fontWeight: "600" }}>{t("withdraw", "history")}</Text>
        <TouchableOpacity
          onPress={() => setMonthPickerOpen(true)}
          style={{ flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: C.surfaceAlt, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 }}
        >
          <Text style={{ color: C.textPrimary, fontSize: 13 }}>{MONTH_NAMES[selectedMonth.getMonth()]} {selectedMonth.getFullYear()}</Text>
          <ChevronDownIcon size={14} color={C.textSecondary} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} colors={[C.primary]} />}
      >
        {filtered.length === 0 && !loading && (
          <Text style={{ color: C.textMuted, textAlign: "center", marginTop: 20 }}>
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
              style={{ backgroundColor: C.surface, padding: 16, borderRadius: 14, marginBottom: 12, flexDirection: "row", alignItems: "center", gap: 12 }}
            >
              <View
                style={{
                  width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center",
                  backgroundColor: isIn ? C.successSurface : C.errorSurface,
                }}
              >
                {isIn ? <MoneyInIcon color={C.success} size={18} /> : <MoneyOutIcon color={C.error} size={18} />}
              </View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                  <Text style={{ color: C.textPrimary, fontWeight: "600" }}>{label}</Text>
                  <Text style={{ fontWeight: "700", color: isIn ? C.success : C.error }}>
                    {isIn ? "+" : "-"} {pts.toLocaleString("id-ID")} {t("withdraw", "points")}
                  </Text>
                </View>
                {h.note ? (
                  <Text style={{ color: C.textSecondary, fontSize: 11, marginTop: 4 }}>
                    {h.note}
                  </Text>
                ) : null}
                <Text style={{ color: C.textMuted, fontSize: 11, marginTop: 4 }}>
                  {formatTanggal(h.created_at)}
                </Text>
              </View>
            </View>
          );
        })}
      </ScrollView>

      {/* PEMILIH REKENING — hanya tampil kalau trainer punya >1 rekening tersimpan */}
      <Modal visible={bankPickerOpen} transparent animationType="fade" onRequestClose={() => setBankPickerOpen(false)}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "center", paddingHorizontal: 24 }}>
          <View style={{ backgroundColor: C.surface, borderRadius: 20, padding: 20 }}>
            <Text style={{ color: C.textPrimary, fontWeight: "700", fontSize: 16, marginBottom: 16 }}>Pilih Rekening</Text>
            {bankAccounts.map((a) => (
              <TouchableOpacity
                key={a.id}
                onPress={() => { setSelectedBankId(a.id); setBankPickerOpen(false); }}
                style={{ padding: 14, borderRadius: 12, marginBottom: 8, backgroundColor: a.id === selectedBankId ? C.primarySurface : C.surfaceAlt }}
              >
                <Text style={{ color: C.textPrimary, fontWeight: "700" }}>{a.bank_name}</Text>
                <Text style={{ color: C.textSecondary, fontSize: 11, marginTop: 4 }}>{a.account_holder}  {a.account_number}</Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity onPress={() => setBankPickerOpen(false)} style={{ marginTop: 4, paddingVertical: 12, alignItems: "center" }}>
              <Text style={{ color: C.textSecondary }}>Tutup</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ===================================================== */}
      {/* MONTH PICKER — pola stepper sama dengan Calendar (changeMonth) */}
      {/* ===================================================== */}
      <Modal visible={monthPickerOpen} transparent animationType="fade" onRequestClose={() => setMonthPickerOpen(false)}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "center", paddingHorizontal: 32 }}>
          <View style={{ backgroundColor: C.surface, borderRadius: 20, padding: 20 }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
              <TouchableOpacity onPress={() => setSelectedMonth((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1))}>
                <ChevronLeftIcon size={22} color={C.primary} />
              </TouchableOpacity>
              <Text style={{ color: C.textPrimary, fontWeight: "700", fontSize: 16 }}>
                {MONTH_NAMES[selectedMonth.getMonth()]} {selectedMonth.getFullYear()}
              </Text>
              <TouchableOpacity onPress={() => setSelectedMonth((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1))}>
                <ChevronRightIcon size={22} color={C.primary} />
              </TouchableOpacity>
            </View>
            <TouchableOpacity onPress={() => setMonthPickerOpen(false)} style={{ backgroundColor: C.primary, borderRadius: 12, paddingVertical: 12, alignItems: "center" }}>
              <Text style={{ color: "#1C1C1C", fontWeight: "700" }}>{t("withdraw", "apply")}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ===================================================== */}
      {/* WITHDRAW FLOW — full-screen step-by-step (Figma "Withdraw Balance") */}
      {/* ===================================================== */}
      <Modal visible={step !== "closed"} animationType="slide" onRequestClose={() => setStep("closed")}>
        <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: 50, paddingHorizontal: 16, paddingBottom: insets.bottom }}>
          {step !== "success" && (
            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 24 }}>
              <TouchableOpacity
                onPress={() => {
                  if (step === "amount") setStep("closed");
                  else if (step === "payment") setStep("amount");
                  else if (step === "pin") setStep("payment");
                }}
              >
                <ArrowLeftIconOutline color={C.textPrimary} size={20} />
              </TouchableOpacity>
              <Text style={{ color: C.textPrimary, fontSize: 17, fontWeight: "700", marginLeft: 16 }}>
                {step === "pin" ? t("withdraw", "enterPin") : t("withdraw", "withdrawBalance")}
              </Text>
            </View>
          )}

          <Animated.View style={{ flex: 1, opacity: stepFade }}>
            {step === "amount" && (
              <View style={{ flex: 1 }}>
                <Text style={{ color: C.textSecondary, marginBottom: 8, fontFamily: F.body }}>{t("withdraw", "inputAmount")}</Text>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: C.surface, borderRadius: 12, padding: 16 }}>
                  <Text style={{ color: C.textPrimary, fontSize: 20, fontWeight: "700" }}>
                    Rp {amount ? Number(amount).toLocaleString("id-ID") : "0"}
                  </Text>
                  <TouchableOpacity
                    onPress={() => {
                      const next = !all;
                      setAll(next);
                      setAmount(next ? balance.toString() : "");
                    }}
                    style={{ backgroundColor: C.primary, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8 }}
                  >
                    <Text style={{ color: "#1C1C1C", fontWeight: "700", fontSize: 12 }}>{t("withdraw", "withdrawAll")}</Text>
                  </TouchableOpacity>
                </View>

                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", backgroundColor: C.surface, borderRadius: 12, padding: 12, marginTop: 16 }}>
                  <Text style={{ color: C.textSecondary, fontFamily: F.body }}>{t("withdraw", "availableBalance")}</Text>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <PointsIcon color={C.primary} size={16} />
                    <Text style={{ color: C.primary, fontWeight: "700" }}>Rp {balance.toLocaleString("id-ID")}</Text>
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
                              <BackspaceIcon color={C.primary} size={26} />
                            </TouchableOpacity>
                          );
                        }
                        return (
                          <TouchableOpacity
                            key={ki}
                            onPress={() => { setAll(false); setAmount((a) => (a === "0" ? key : a + key)); }}
                            style={{ width: 72, height: 56, alignItems: "center", justifyContent: "center" }}
                          >
                            <Text style={{ color: C.textPrimary, fontSize: 26, fontWeight: "600" }}>{key}</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  ))}
                </View>

                <TouchableOpacity onPress={proceed} style={{ backgroundColor: C.primary, padding: 16, borderRadius: 12, alignItems: "center", marginBottom: 16 }}>
                  <Text style={{ color: "#1C1C1C", fontWeight: "700" }}>{t("withdraw", "withdraw")}</Text>
                </TouchableOpacity>
              </View>
            )}

            {step === "payment" && (() => {
              const nominal = all ? balance : Number(amount) || 0;
              const total = Math.max(nominal - SERVICE_FEE, 0);
              return (
                <View style={{ flex: 1 }}>
                  <Text style={{ color: C.textSecondary, fontWeight: "600", marginBottom: 12, fontFamily: F.body }}>{t("withdraw", "paymentDetails")}</Text>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 12 }}>
                    <Text style={{ color: C.textSecondary, fontFamily: F.body }}>{t("withdraw", "totalWithdraw")}</Text>
                    <Text style={{ color: C.textPrimary }}>Rp {nominal.toLocaleString("id-ID")}</Text>
                  </View>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 12 }}>
                    <Text style={{ color: C.textSecondary, fontFamily: F.body }}>{t("withdraw", "serviceFee")}</Text>
                    <Text style={{ color: C.textPrimary }}>Rp {SERVICE_FEE.toLocaleString("id-ID")}</Text>
                  </View>
                  <View style={{ borderTopWidth: 1, borderTopColor: C.divider, paddingTop: 12, marginBottom: 16, flexDirection: "row", justifyContent: "space-between" }}>
                    <Text style={{ color: C.textPrimary, fontWeight: "600" }}>{t("withdraw", "total")}</Text>
                    <Text style={{ color: C.primary, fontWeight: "700" }}>Rp {total.toLocaleString("id-ID")}</Text>
                  </View>

                  <Text style={{ color: C.textSecondary, marginBottom: 8, fontFamily: F.body }}>{t("withdraw", "paymentMethod")}</Text>
                  <TouchableOpacity
                    style={{ backgroundColor: C.surface, borderRadius: 12, padding: 16, marginBottom: 24 }}
                    onPress={() => (bankAccounts.length > 1 ? setBankPickerOpen(true) : router.push("/trainer/bankconfig"))}
                  >
                    <Text style={{ color: C.textPrimary, fontWeight: "700" }}>{bankConfig?.bank_name ?? "-"}</Text>
                    <Text style={{ color: C.textSecondary, fontSize: 11, marginTop: 4 }}>
                      {bankConfig?.account_holder ?? "-"}  {bankConfig?.account_number ?? "-"}
                    </Text>
                    {bankAccounts.length > 1 && (
                      <Text style={{ color: C.primary, fontSize: 11, marginTop: 6 }}>Ganti rekening</Text>
                    )}
                  </TouchableOpacity>

                  <View style={{ flex: 1 }} />

                  <TouchableOpacity onPress={confirmPaymentDetails} style={{ backgroundColor: C.primary, padding: 16, borderRadius: 12, alignItems: "center", marginBottom: 16 }}>
                    <Text style={{ color: "#1C1C1C", fontWeight: "700" }}>{t("withdraw", "withdraw")}</Text>
                  </TouchableOpacity>
                </View>
              );
            })()}

            {step === "pin" && (
              <View style={{ flex: 1, alignItems: "center", paddingTop: 40 }}>
                <Text style={{ textAlign: "center", color: C.primary, fontSize: 20, fontWeight: "700", marginBottom: 32 }}>
                  {t("withdraw", "enterPinConfirm")}
                </Text>
                <PinBoxInput key={step} value={pin} onChangeText={setPin} length={6} autoFocus />
                {pinSubmitting && <ActivityIndicator color={C.primary} style={{ marginTop: 16 }} />}
              </View>
            )}

            {step === "success" && (
              <View style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 32 }}>
                <WalletCheckIcon color={C.primary} size={80} />
                <Text style={{ color: C.textPrimary, fontSize: 20, fontFamily: F.heading, textAlign: "center", marginTop: 24 }}>
                  {t("withdraw", "successTitle")}
                </Text>
                <Text style={{ color: C.textSecondary, textAlign: "center", marginTop: 8, fontFamily: F.body }}>
                  {t("withdraw", "successDesc")}
                </Text>
                <TouchableOpacity
                  onPress={() => setStep("closed")}
                  style={{ backgroundColor: C.primary, width: "100%", padding: 16, borderRadius: 12, alignItems: "center", marginTop: 32 }}
                >
                  <Text style={{ color: "#1C1C1C", fontWeight: "700" }}>{t("withdraw", "backToHome")}</Text>
                </TouchableOpacity>
              </View>
            )}
          </Animated.View>
        </View>
      </Modal>
    </View>
  );
}
