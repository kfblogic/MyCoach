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
import { LockClosedIcon, CheckCircleIcon } from "react-native-heroicons/solid";
import PinBoxInput from "@ui/PinBoxInput";
import OtpInput from "@components/auth/OtpInput";
import HeaderActions from "@ui/BackChatHeader";
import { showAppAlert } from "@ui/AppAlert";
import { supabase } from "@lib/supabase";
import { logErrorToServer } from "@lib/errorLogger";
import { useTranslation } from "@lib/i18n/useTranslation";
import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";

const PIN_LENGTH = 4;

type Mode = "create" | "change" | "forgot" | "verify";
type Step = "otp" | "old" | "new" | "confirm" | "success";

/**
 * Single screen for every customer PIN state in Figma (Create PIN, Input PIN,
 * Change PIN, Forgot PIN, PIN Changed Successfully). They are the same box row
 * with different copy and a different terminal action, so this is one file with
 * a small state machine rather than five near-identical screens.
 *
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

  // Forgot flow re-verifies identity by emailing an OTP first.
  useEffect(() => {
    if (mode !== "forgot") return;
    (async () => {
      const { data } = await supabase.auth.getUser();
      const mail = data.user?.email ?? null;
      setEmail(mail);
      if (!mail) return;
      const { error } = await supabase.auth.signInWithOtp({ email: mail });
      if (error) {
        logErrorToServer({ error, tag: "CustomerPin:sendOtp" });
        showAppAlert({ type: "error", title: "Gagal", message: "Tidak bisa mengirim kode ke email kamu." });
      }
    })();
  }, [mode]);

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
          const rpc = mode === "forgot" ? "customer_reset_pin" : "customer_set_pin";
          const args = mode === "forgot" ? { p_new_pin: pin } : { p_old_pin: firstPinOld.current, p_new_pin: pin };
          const { error } = await supabase.rpc(rpc, args as never);
          if (error) {
            logErrorToServer({ error, tag: "CustomerPin:setPin" });
            fail(error.message);
            return;
          }
          setValue("");
          setStep("success");
        } finally {
          setBusy(false);
        }
      }
    },
    [busy, step, mode, firstPin, fail, t]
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

  const verifyOtp = useCallback(async () => {
    if (!email || otp.length !== 6) return;
    setBusy(true);
    try {
      const { error } = await supabase.auth.verifyOtp({ email, token: otp, type: "email" });
      if (error) {
        setOtp("");
        showAppAlert({ type: "error", title: "Kode salah", message: error.message });
        return;
      }
      setStep("new");
    } finally {
      setBusy(false);
    }
  }, [email, otp]);

  const headerTitle =
    mode === "change" ? t("cPin", "changePin")
    : mode === "forgot" ? t("cPin", "forgotPin")
    : mode === "verify" ? t("cPin", "inputPin")
    : t("cPin", "createPin");

  const heading =
    step === "success" ? (mode === "change" || mode === "forgot" ? t("cPin", "changedTitle") : t("cPin", "createdTitle"))
    : step === "old" ? (mode === "verify" ? t("cPin", "verifyTitle") : t("cPin", "inputCurrentTitle"))
    : step === "confirm" ? t("cPin", "confirmTitle")
    : mode === "forgot" ? t("cPin", "inputNewTitle")
    : t("cPin", "createTitle");

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <HeaderActions backTo="back" title={headerTitle} hideChat />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: cw(6), paddingTop: cw(24), paddingBottom: cw(10) }}
          keyboardShouldPersistTaps="handled"
        >
          <View style={{ alignItems: "center", marginBottom: cw(6) }}>
            <View>
              <LockClosedIcon size={cw(16)} color={C.primary} />
              {step === "success" ? (
                <View style={{ position: "absolute", bottom: -2, right: -6, backgroundColor: C.primary, borderRadius: 999 }}>
                  <CheckCircleIcon size={cw(5)} color={C.bg} />
                </View>
              ) : null}
            </View>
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
                onPress={() =>
                  next === "member-ready" ? router.replace("/member-ready") : router.back()
                }
                style={{
                  backgroundColor: C.primary,
                  borderRadius: 12,
                  paddingVertical: cw(4),
                  alignItems: "center",
                  marginTop: cw(8),
                }}
              >
                <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(4), color: C.bg }}>
                  {t("common", "confirm")}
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
                {t("cAuth", "otpSubtitle")}
              </Text>
              <OtpInput value={otp} onChange={setOtp} onComplete={verifyOtp} />
            </>
          ) : (
            <Animated.View style={{ marginTop: cw(10), transform: [{ translateX: shake }] }}>
              <PinBoxInput
                key={step}
                value={value}
                onChangeText={onChangeValue}
                length={PIN_LENGTH}
              />
              {mode === "verify" || (mode === "change" && step === "old") ? (
                <TouchableOpacity
                  onPress={() => router.replace("/customer/pin?mode=forgot")}
                  style={{ marginTop: cw(6) }}
                >
                  <Text style={{ fontFamily: F.body, fontSize: cw(3.4), color: C.primary, textAlign: "center" }}>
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
