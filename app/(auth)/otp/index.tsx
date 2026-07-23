import React, { useEffect, useRef, useState } from "react";
import { View, Text, TouchableOpacity, StatusBar, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { RFValue } from "react-native-responsive-fontsize";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { router, useLocalSearchParams } from "expo-router";
import { supabase } from "@lib/supabase";
import { logErrorToServer } from "@lib/errorLogger";
import { C, F } from "@components/auth/AuthTokens";
import { OtpVerifyIcon, BackIcon } from "@components/auth/icons";
import OtpInput from "@components/auth/OtpInput";
import { safeBack } from "@lib/auth/safeBack";

const RESEND_SECONDS = 60;

export default function Otp() {
  const { email, role } = useLocalSearchParams<{ email?: string; role?: string }>();
  const effectiveRole = role === "trainer" ? "trainer" : "customer";

  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(RESEND_SECONDS);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    timerRef.current = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const finishAndRoute = () => {
    router.replace(effectiveRole === "trainer" ? "/trainer-ready" : "/customer");
  };

  const submitCode = async (finalCode?: string) => {
    const token = finalCode ?? code;
    if (!email) {
      setErrorText("Email tidak ditemukan. Silakan ulangi pendaftaran.");
      return;
    }
    if (token.length !== 6) {
      setErrorText("Masukkan 6 digit kode verifikasi.");
      return;
    }
    setErrorText(null);
    setLoading(true);
    try {
      const { error } = await supabase.auth.verifyOtp({
        email: String(email),
        token,
        type: "signup",
      });
      if (error) {
        const msg = (error.message || "").toLowerCase();
        if (msg.includes("expired")) {
          setErrorText("Kode sudah kadaluarsa. Kirim ulang kode baru.");
        } else if (msg.includes("invalid") || msg.includes("token")) {
          setErrorText("Kode verifikasi salah. Coba lagi.");
        } else {
          setErrorText(
            "Verifikasi OTP belum aktif untuk aplikasi ini. Hubungi admin untuk mengaktifkan template email OTP di Supabase."
          );
        }
        logErrorToServer({ error, tag: "Otp:submitCode" });
        setCode("");
        return;
      }
      finishAndRoute();
    } catch (e: any) {
      setErrorText(e?.message ?? "Gagal memverifikasi kode.");
      setCode("");
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!email || secondsLeft > 0) return;
    setResending(true);
    setErrorText(null);
    try {
      const { error } = await supabase.auth.resend({ type: "signup", email: String(email) });
      if (error) {
        logErrorToServer({ error, tag: "Otp:handleResend" });
        setErrorText("Gagal mengirim ulang kode.");
        return;
      }
      setSecondsLeft(RESEND_SECONDS);
    } catch (e: any) {
      setErrorText(e?.message ?? "Gagal mengirim ulang kode.");
    } finally {
      setResending(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />
      <SafeAreaView style={{ flex: 1 }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            paddingHorizontal: wp("5%"),
            paddingTop: hp("1%"),
            paddingBottom: hp("1.5%"),
          }}
        >
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => safeBack("/sign-in")}
            style={{
              width: wp("10%"),
              height: wp("10%"),
              borderRadius: wp("5%"),
              backgroundColor: C.surface,
              borderWidth: 1,
              borderColor: C.border,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <BackIcon size={18} color={C.primary} />
          </TouchableOpacity>
          <Text style={{ fontFamily: F.body, fontSize: RFValue(14), color: C.textPrimary, marginLeft: 12, fontWeight: "600" }}>
            OTP
          </Text>
        </View>

        <View style={{ flex: 1, paddingHorizontal: wp("7%") }}>
          <View style={{ alignItems: "center", marginBottom: hp("3%") }}>
            <OtpVerifyIcon size={72} />
            <Text
              style={{
                fontFamily: F.heading,
                fontSize: RFValue(26),
                color: C.textPrimary,
                letterSpacing: 0.5,
                marginTop: hp("2%"),
                textAlign: "center",
              }}
            >
              VERIFY YOUR ACCOUNT
            </Text>
            <Text
              style={{
                fontFamily: F.body,
                fontSize: RFValue(13),
                color: C.textSecondary,
                textAlign: "center",
                lineHeight: RFValue(13) * 1.5,
                marginTop: 8,
                paddingHorizontal: wp("6%"),
              }}
            >
              Input the 6-digit verification code to proceed
            </Text>
          </View>

          {errorText && (
            <View style={{ backgroundColor: C.errorSurface, borderRadius: 10, padding: 12, marginBottom: 14, borderLeftWidth: 3, borderLeftColor: C.error }}>
              <Text style={{ fontFamily: F.body, fontSize: RFValue(12), color: C.error }}>{errorText}</Text>
            </View>
          )}

          <OtpInput value={code} onChange={setCode} onComplete={(c) => submitCode(c)} />

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => submitCode()}
            disabled={loading}
            style={{
              backgroundColor: loading ? C.primaryHover : C.primary,
              borderRadius: 12,
              paddingVertical: hp("1.8%"),
              alignItems: "center",
              justifyContent: "center",
              marginTop: hp("3%"),
              opacity: loading ? 0.8 : 1,
            }}
          >
            {loading ? <ActivityIndicator color="#1C1C1C" /> : (
              <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(14), color: "#1C1C1C", letterSpacing: 0.5 }}>
                Submit Code
              </Text>
            )}
          </TouchableOpacity>

          <View style={{ alignItems: "center", marginTop: hp("2%") }}>
            <Text style={{ fontFamily: F.body, fontSize: RFValue(12), color: C.textSecondary }}>
              Didn't receive the code?{" "}
              {secondsLeft > 0 ? (
                <Text style={{ color: C.textMuted }}>00:{secondsLeft.toString().padStart(2, "0")}</Text>
              ) : (
                <Text onPress={handleResend} style={{ color: C.link, fontWeight: "600" }}>
                  {resending ? "Mengirim..." : "Kirim ulang"}
                </Text>
              )}
            </Text>
            <Text
              onPress={() => safeBack("/sign-in")}
              style={{ fontFamily: F.body, fontSize: RFValue(12), color: C.link, marginTop: 8 }}
            >
              Entered the wrong email? Change Email
            </Text>
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}
