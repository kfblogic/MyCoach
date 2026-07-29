// trainer/profile/privacy/forgot-pin.tsx
import React, { useEffect, useRef, useState } from "react";
import {
    View,
    Text,
    TouchableOpacity,
    ScrollView,
    KeyboardAvoidingView,
    Platform,
    ActivityIndicator,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { LockClosedIcon, CheckCircleIcon } from "react-native-heroicons/solid";
import HeaderActions from "@ui/BackChatHeader";
import { supabase } from "@lib/supabase";
import { useTheme } from "@hooks/useTheme";
import PinBoxInput from "@components/trainer/PinBoxInput";
import OtpInput from "@components/auth/OtpInput";
import { showAppAlert } from "@components/ui/AppAlert";

const RESEND_SECONDS = 60;

/* ============================================================
   Forgot PIN — re-verify identity via email OTP, then set a
   fresh PIN (bypasses the old-PIN check via trainer_reset_pin).
   ============================================================ */

export default function ForgotPin() {
    const { colors } = useTheme();
    const router = useRouter();

    const [step, setStep] = useState<"sending" | "otp" | "new" | "confirm" | "success">("sending");
    const [email, setEmail] = useState<string | null>(null);
    const [code, setCode] = useState("");
    const [newPin, setNewPin] = useState("");
    const [confirmPin, setConfirmPin] = useState("");
    const [loading, setLoading] = useState(false);
    const [secondsLeft, setSecondsLeft] = useState(RESEND_SECONDS);
    const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

    const sendOtp = async (targetEmail: string) => {
        const { error } = await supabase.auth.signInWithOtp({
            email: targetEmail,
            options: { shouldCreateUser: false },
        });
        if (error) {
            logErrorToServer({ error, tag: "ForgotPin:sendOtp" });
            showAppAlert({
                type: "error",
                title: "Error",
                message: "Gagal mengirim kode verifikasi ke email kamu.",
                actions: [{ label: "OK", onPress: () => router.back() }],
            });
            return false;
        }
        return true;
    };

    useEffect(() => {
        (async () => {
            const { data } = await supabase.auth.getUser();
            const userEmail = data.user?.email;
            if (!userEmail) {
                showAppAlert({
                    type: "error",
                    title: "Error",
                    message: "Email akun tidak ditemukan.",
                    actions: [{ label: "OK", onPress: () => router.back() }],
                });
                return;
            }
            setEmail(userEmail);
            const ok = await sendOtp(userEmail);
            if (ok) setStep("otp");
        })();
    }, []);

    useEffect(() => {
        if (step !== "otp") return;
        timerRef.current = setInterval(() => {
            setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
        }, 1000);
        return () => {
            if (timerRef.current) clearInterval(timerRef.current);
        };
    }, [step]);

    const handleResend = async () => {
        if (!email || secondsLeft > 0) return;
        setLoading(true);
        const ok = await sendOtp(email);
        setLoading(false);
        if (ok) setSecondsLeft(RESEND_SECONDS);
    };

    const verifyOtp = async (finalCode?: string) => {
        const token = finalCode ?? code;
        if (!email || token.length !== 6) return;
        setLoading(true);
        try {
            const { error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
            if (error) {
                logErrorToServer({ error, tag: "ForgotPin:verifyOtp" });
                showAppAlert({ type: "error", title: "Kode Salah", message: "Kode verifikasi salah atau kadaluarsa." });
                setCode("");
                return;
            }
            setStep("new");
        } finally {
            setLoading(false);
        }
    };

    const submitNewPin = () => {
        if (newPin.length !== 6) {
            showAppAlert({ type: "warning", title: "PIN Tidak Valid", message: "PIN harus 6 digit." });
            return;
        }
        setStep("confirm");
    };

    const submitConfirmPin = async () => {
        if (confirmPin !== newPin) {
            showAppAlert({ type: "warning", title: "Tidak Cocok", message: "Konfirmasi PIN tidak sama dengan PIN baru." });
            setConfirmPin("");
            return;
        }
        setLoading(true);
        try {
            const { data, error } = await supabase.rpc("trainer_reset_pin", { p_new_pin: newPin });
            if (error || !data) {
                logErrorToServer({ error, tag: "ForgotPin:trainer_reset_pin" });
                showAppAlert({ type: "error", title: "Error", message: "Gagal menyimpan PIN baru." });
                return;
            }
            setStep("success");
        } finally {
            setLoading(false);
        }
    };

    return (
        <LinearGradient colors={colors.gradient} style={{ flex: 1 }}>
            <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1">
                <ScrollView contentContainerStyle={{ paddingBottom: 90, flexGrow: 1 }} showsVerticalScrollIndicator={false}>
                    <View className="px-4 pt-10 pb-3">
                        <HeaderActions backTo="/trainer/profile/privacy/pin" title="Forgot PIN" hideChat />

                        <View className="items-center mt-24 mb-4">
                            <View className="w-16 h-16 rounded-full items-center justify-center" style={{ backgroundColor: "#312E24" }}>
                                {step === "success" ? (
                                    <View>
                                        <LockClosedIcon size={28} color="#EFD36A" />
                                        <View style={{ position: "absolute", bottom: -4, right: -6, backgroundColor: "#EFD36A", borderRadius: 8 }}>
                                            <CheckCircleIcon size={14} color="#1C1C1C" />
                                        </View>
                                    </View>
                                ) : (
                                    <LockClosedIcon size={28} color="#EFD36A" />
                                )}
                            </View>
                        </View>

                        <Text className="text-[#E7CA66] text-2xl font-extrabold text-center tracking-wide">
                            {step === "sending" && "FORGOT PIN"}
                            {step === "otp" && "VERIFY YOUR ACCOUNT"}
                            {step === "new" && "INPUT YOUR NEW PIN"}
                            {step === "confirm" && "CONFIRM YOUR NEW PIN"}
                            {step === "success" && "PIN CHANGED SUCCESSFULLY"}
                        </Text>

                        <Text className="text-gray-400 text-center mt-2 text-[15px] px-2">
                            {step === "sending" && "Mengirim kode verifikasi ke email kamu..."}
                            {step === "otp" && `Masukkan 6 digit kode yang dikirim ke ${email ?? "email kamu"}`}
                            {step === "new" && "Buat PIN baru 6 digit untuk akun trainer kamu."}
                            {step === "confirm" && "Masukkan ulang PIN baru untuk konfirmasi."}
                            {step === "success" && "PIN baru kamu sudah aktif. Gunakan untuk transaksi berikutnya."}
                        </Text>
                    </View>

                    {step === "sending" && (
                        <View className="items-center mt-10">
                            <ActivityIndicator color="#E7CA66" size="large" />
                        </View>
                    )}

                    {step === "otp" && (
                        <View className="mx-4 mt-6">
                            <OtpInput value={code} onChange={setCode} onComplete={(c) => verifyOtp(c)} />
                            <View className="items-center mt-4">
                                <Text className="text-gray-400 text-sm">
                                    Tidak menerima kode?{" "}
                                    {secondsLeft > 0 ? (
                                        <Text className="text-gray-500">00:{secondsLeft.toString().padStart(2, "0")}</Text>
                                    ) : (
                                        <Text className="text-[#E7CA66] font-semibold" onPress={handleResend}>
                                            Kirim ulang
                                        </Text>
                                    )}
                                </Text>
                            </View>
                            {loading && <ActivityIndicator color="#E7CA66" style={{ marginTop: 16 }} />}
                        </View>
                    )}

                    {(step === "new" || step === "confirm") && (
                        <View className="mx-6 mt-8">
                            <View className="mb-6">
                                <PinBoxInput
                                    key={step}
                                    value={step === "new" ? newPin : confirmPin}
                                    onChangeText={step === "new" ? setNewPin : setConfirmPin}
                                    length={6}
                                />
                            </View>

                            <TouchableOpacity onPress={step === "new" ? submitNewPin : submitConfirmPin} disabled={loading}>
                                <LinearGradient
                                    colors={["#E7CA66", "#D0A750", "#B98733"]}
                                    start={{ x: 0, y: 0 }}
                                    end={{ x: 1, y: 1 }}
                                    style={{ borderRadius: 18, paddingVertical: 16, alignItems: "center", opacity: loading ? 0.8 : 1 }}
                                >
                                    {loading ? (
                                        <ActivityIndicator color="#1C1C1C" />
                                    ) : (
                                        <Text className="text-black text-xl font-extrabold tracking-wide">Continue</Text>
                                    )}
                                </LinearGradient>
                            </TouchableOpacity>
                        </View>
                    )}

                    {step === "success" && (
                        <View className="mx-6 mt-8">
                            <TouchableOpacity onPress={() => router.replace("/trainer/profile/privacy")}>
                                <LinearGradient
                                    colors={["#E7CA66", "#D0A750", "#B98733"]}
                                    start={{ x: 0, y: 0 }}
                                    end={{ x: 1, y: 1 }}
                                    style={{ borderRadius: 18, paddingVertical: 16, alignItems: "center" }}
                                >
                                    <Text className="text-black text-xl font-extrabold tracking-wide">Continue</Text>
                                </LinearGradient>
                            </TouchableOpacity>
                        </View>
                    )}
                </ScrollView>
            </KeyboardAvoidingView>
        </LinearGradient>
    );
}
