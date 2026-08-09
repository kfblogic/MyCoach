// app/customer/pin/index.tsx
// Figma_Customer/Profile: Change PIN(.png/-1.png), Input PIN.png, OTP.png,
// PIN Changed Successfully.png — satu layar, satu state machine.
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import PinBoxInput from "@ui/PinBoxInput";
import HeaderActions from "@ui/BackChatHeader";
import { showAppAlert } from "@ui/AppAlert";
import { supabase } from "@lib/supabase";
import { logErrorToServer } from "@lib/errorLogger";
import { useTranslation } from "@lib/i18n/useTranslation";
import { hasPendingPinRequest, resolveCustomerPin } from "@lib/customer/pinGate";
import { sendPinResetOtp, verifyPinResetOtp } from "@lib/auth/pinResetOtp";
import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import { svgIcon } from "@lib/icons";
import PinSvg from "@icons/pin.svg";
import PinCheckSvg from "@icons/pin-check.svg";
import ProfileCheckSvg from "@icons/profile-check.svg";

const LockIcon = svgIcon(PinSvg);
const LockCheckIcon = svgIcon(PinCheckSvg);
const VerifyAccountIcon = svgIcon(ProfileCheckSvg);

const PIN_LENGTH = 4;
const OTP_LENGTH = 6;
const RESEND_SECONDS = 60;

type Mode = "create" | "change" | "forgot" | "verify";
type Step = "otp" | "old" | "new" | "confirm" | "success";

/**
 * `?mode=verify` returns the result to the caller through `onDone` semantics:
 * it pops back and the caller re-reads whatever it was gating.
 */
export default function CustomerPinScreen() {
  const { mode: rawMode, next } = useLocalSearchParams<{ mode?: string; next?: string }>();
  const mode: Mode = (["create", "change", "forgot", "verify"] as const).includes(rawMode as Mode)
    ? (rawMode as Mode)
    : "create";

  const { t } = useTranslation();

  const firstStep: Step = mode === "change" || mode === "verify" ? "old" : mode === "forgot" ? "otp" : "new";
  const [step, setStep] = useState<Step>(firstStep);
  const [value, setValue] = useState("");
  const [firstPin, setFirstPin] = useState("");
  const [otp, setOtp] = useState("");
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const shake = useRef(new Animated.Value(0)).current;
  // The already-verified current PIN — customer_set_pin needs it when changing.
  const firstPinOld = useRef<string | null>(null);

  const shakeNow = useCallback(() => {
    Animated.sequence([
      Animated.timing(shake, { toValue: 10, duration: 50, useNativeDriver: true }),
      Animated.timing(shake, { toValue: -10, duration: 50, useNativeDriver: true }),
      Animated.timing(shake, { toValue: 6, duration: 50, useNativeDriver: true }),
      Animated.timing(shake, { toValue: 0, duration: 50, useNativeDriver: true }),
    ]).start();
  }, [shake]);

  // Kode dikirim edge function sendiri (Resend). supabase.auth.signInWithOtp
  // memakai template Magic Link bawaan yang isinya TAUTAN, bukan 6 digit.
  const sendOtp = useCallback(async (_mail: string) => {
    const res = await sendPinResetOtp();
    if (!res.ok) {
      showAppAlert({ type: "error", title: "Gagal", message: res.message });
      return;
    }
    setCooldown(RESEND_SECONDS);
  }, []);

  // Forgot flow re-verifies identity by emailing an OTP first.
  useEffect(() => {
    if (mode !== "forgot") return;
    (async () => {
      const { data } = await supabase.auth.getUser();
      const mail = data.user?.email ?? null;
      setEmail(mail);
      if (mail) await sendOtp(mail);
    })();
  }, [mode, sendOtp]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  // Keluar dari layar tanpa PIN benar = pembatalan; caller (mis. Book Now) harus
  // tahu supaya tidak melanjutkan transaksi.
  useEffect(() => {
    return () => {
      if (hasPendingPinRequest()) resolveCustomerPin(false);
    };
  }, []);

  const fail = useCallback(
    (message: string) => {
      shakeNow();
      setValue("");
      showAppAlert({ type: "error", title: t("cPin", "wrongPin"), message });
    },
    [shakeNow, t]
  );

  const submitPin = useCallback(
    async (pin: string) => {
      if (busy) return;

      if (step === "old") {
        setBusy(true);
        try {
          const { data, error } = await supabase.rpc("customer_verify_pin", { p_pin: pin });
          if (error) {
            const locked = String(error.message || "").includes("PIN locked");
            fail(locked ? t("cPin", "locked") : error.message);
            return;
          }
          if (!data) {
            fail(t("cPin", "mismatch"));
            return;
          }
          setValue("");
          if (mode === "verify") {
            resolveCustomerPin(true);
            router.back();
            return;
          }
          setStep("new");
        } finally {
          setBusy(false);
        }
        return;
      }

      if (step === "new") {
        setFirstPin(pin);
        setValue("");
        setStep("confirm");
        return;
      }

      if (step === "confirm") {
        if (pin !== firstPin) {
          fail(t("cPin", "mismatch"));
          setStep("new");
          setFirstPin("");
          return;
        }
        setBusy(true);
        try {
          if (mode === "forgot") {
            const res = await verifyPinResetOtp(otp, pin, "customer");
            if (!res.ok) {
              fail(res.message);
              if (res.message.toLowerCase().includes("kode")) {
                setOtp("");
                setFirstPin("");
                setStep("otp");
              }
              return;
            }
          } else {
            const { error } = await supabase.rpc("customer_set_pin", {
              p_old_pin: firstPinOld.current,
              p_new_pin: pin,
            });
            if (error) {
              logErrorToServer({ error, tag: "CustomerPin:setPin" });
              fail(error.message);
              return;
            }
          }
          setValue("");
          setStep("success");
        } finally {
          setBusy(false);
        }
      }
    },
    [busy, step, mode, firstPin, otp, fail, t]
  );

  const onChangeValue = useCallback(
    (v: string) => {
      setValue(v);
      if (v.length === PIN_LENGTH) {
        if (step === "old" && mode === "change") firstPinOld.current = v;
        submitPin(v);
      }
    },
    [step, mode, submitPin]
  );

  // Kode diverifikasi bersamaan dengan penyetelan PIN baru di server, jadi di
  // sini cukup lanjut ke langkah PIN baru.
  const verifyOtp = useCallback(() => {
    if (otp.length !== OTP_LENGTH || busy) return;
    setStep("new");
  }, [otp, busy]);

  const headerTitle =
    mode === "change" ? t("cPin", "changePin")
    : mode === "forgot" ? t("cPin", "forgotPin")
    : mode === "verify" ? t("cPin", "inputPin")
    : t("cPin", "createPin");

  // Figma "Change PIN.png": langkah PIN baru pada alur ubah/lupa berbunyi
  // "INPUT YOUR NEW PIN"; hanya pembuatan pertama yang "CREATE YOUR NEW PIN".
  const heading =
    step === "success" ? (mode === "change" || mode === "forgot" ? t("cPin", "changedTitle") : t("cPin", "createdTitle"))
    : step === "otp" ? t("cPin", "otpTitle")
    : step === "old" ? (mode === "verify" ? t("cPin", "verifyTitle") : t("cPin", "inputCurrentTitle"))
    : step === "confirm" ? t("cPin", "confirmTitle")
    : mode === "create" ? t("cPin", "createTitle")
    : t("cPin", "inputNewTitle");

  const mmss = `${String(Math.floor(cooldown / 60)).padStart(2, "0")}:${String(cooldown % 60).padStart(2, "0")}`;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      {/* Figma "PIN Changed Successfully.png" tidak punya header — layar terminal. */}
      {step === "success" ? null : <HeaderActions backTo="back" title={headerTitle} hideChat forceDark />}

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <ScrollView
          contentContainerStyle={{
            flexGrow: 1,
            paddingHorizontal: cw(4.3),
            paddingTop: step === "success" ? cw(40) : cw(24),
            paddingBottom: cw(10),
          }}
          keyboardShouldPersistTaps="handled"
        >
          <View style={{ alignItems: "center", marginBottom: cw(6) }}>
            {step === "success" ? (
              <LockCheckIcon size={cw(16)} color={C.primary} />
            ) : step === "otp" ? (
              <VerifyAccountIcon size={cw(16)} color={C.primary} />
            ) : (
              <LockIcon size={cw(16)} color={C.primary} />
            )}
          </View>

          <Text
            style={{
              fontFamily: F.heading,
              fontSize: cw(7),
              color: C.textPrimary,
              textAlign: "center",
              letterSpacing: 0.5,
            }}
          >
            {heading}
          </Text>

          {step === "success" ? (
            <>
              <Text
                style={{
                  fontFamily: F.body,
                  fontSize: cw(3.4),
                  color: C.textSecondary,
                  textAlign: "center",
                  marginTop: cw(2),
                  lineHeight: cw(5),
                }}
              >
                {t("cPin", "changedBody")}
              </Text>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => (next === "member-ready" ? router.replace("/member-ready") : router.back())}
                style={{
                  backgroundColor: C.primary,
                  borderRadius: 12,
                  paddingVertical: cw(4),
                  alignItems: "center",
                  marginTop: cw(8),
                }}
              >
                <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(4), color: C.bg }}>
                  {t("cPin", "continue")}
                </Text>
              </TouchableOpacity>
            </>
          ) : step === "otp" ? (
            <>
              <Text
                style={{
                  fontFamily: F.body,
                  fontSize: cw(3.4),
                  color: C.textSecondary,
                  textAlign: "center",
                  marginTop: cw(2),
                  marginBottom: cw(8),
                }}
              >
                {t("cPin", "otpSubtitle")}
              </Text>

              {/* Keyboard bawaan perangkat (aturan design.md), bukan keypad gambar. */}
              <PinBoxInput value={otp} onChangeText={setOtp} length={OTP_LENGTH} />

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={verifyOtp}
                disabled={otp.length !== OTP_LENGTH || busy}
                style={{
                  backgroundColor: C.primary,
                  borderRadius: 12,
                  paddingVertical: cw(4),
                  alignItems: "center",
                  marginTop: cw(6),
                  opacity: otp.length === OTP_LENGTH && !busy ? 1 : 0.5,
                }}
              >
                <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(4), color: C.bg }}>
                  {t("cPin", "submitCode")}
                </Text>
              </TouchableOpacity>

              <View style={{ flexDirection: "row", justifyContent: "center", gap: cw(1.5), marginTop: cw(4) }}>
                <Text style={{ fontFamily: F.body, fontSize: cw(3.2), color: C.textSecondary }}>
                  {t("cPin", "resendPrompt")}
                </Text>
                {cooldown > 0 ? (
                  <Text style={{ fontFamily: F.body, fontSize: cw(3.2), color: C.textMuted }}>{mmss}</Text>
                ) : (
                  <TouchableOpacity onPress={() => email && sendOtp(email)}>
                    <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.2), color: C.primary }}>
                      {t("cPin", "resend")}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </>
          ) : (
            <Animated.View style={{ marginTop: cw(10), transform: [{ translateX: shake }] }}>
              <PinBoxInput key={step} value={value} onChangeText={onChangeValue} length={PIN_LENGTH} />
              {mode === "verify" || (mode === "change" && step === "old") ? (
                <TouchableOpacity onPress={() => router.replace("/customer/pin?mode=forgot")} style={{ marginTop: cw(6) }}>
                  <Text style={{ fontFamily: F.body, fontSize: cw(3.4), color: C.textPrimary, textAlign: "center" }}>
                    {t("cPin", "forgotLink")}
                  </Text>
                </TouchableOpacity>
              ) : null}
            </Animated.View>
          )}

          {busy ? <ActivityIndicator color={C.primary} style={{ marginTop: cw(6) }} /> : null}
        </ScrollView>
      </KeyboardAvoidingView>
      <SafeAreaView edges={["bottom"]} />
    </View>
  );
}
