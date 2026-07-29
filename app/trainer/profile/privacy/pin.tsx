// trainer/profile/privacy/pin.tsx
import React, { useState, useRef, useEffect } from "react";
import {
    View,
    Text,
    TouchableOpacity,
    Animated,
    ScrollView,
    KeyboardAvoidingView,
    Platform,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { LockClosedIcon, CheckCircleIcon } from "react-native-heroicons/solid";
import HeaderActions from "@ui/BackChatHeader";
import { supabase } from "@lib/supabase";
import { useTrainerPinStatus } from "@hooks/trainer/useTrainerPinStatus";
import { useTheme } from "@hooks/useTheme";
import PinBoxInput from "@components/trainer/PinBoxInput";
import { showAppAlert } from "@components/ui/AppAlert";

/* ============================================================
   TRAINER PIN Screen — Figma_Trainer "Input PIN" style
   ============================================================ */

export default function TrainerPinScreen() {
    const { colors } = useTheme();
    const router = useRouter();

    const { hasPin, loading: pinLoading, reload } = useTrainerPinStatus();
    const [failedAttempts, setFailedAttempts] = useState(0);
    const [step, setStep] = useState<"old" | "new" | "confirm" | "success">("old");

    useEffect(() => {
        if (hasPin === null) return;
        setStep(hasPin ? "old" : "new");
    }, [hasPin]);

    const [oldPin, setOldPin] = useState("");
    const [newPin, setNewPin] = useState("");
    const [confirmPin, setConfirmPin] = useState("");

    const shakeAnim = useRef(new Animated.Value(0)).current;

    const triggerShake = () => {
        Animated.sequence([
            Animated.timing(shakeAnim, { toValue: 15, duration: 60, useNativeDriver: true }),
            Animated.timing(shakeAnim, { toValue: -15, duration: 60, useNativeDriver: true }),
            Animated.timing(shakeAnim, { toValue: 10, duration: 60, useNativeDriver: true }),
            Animated.timing(shakeAnim, { toValue: 0, duration: 60, useNativeDriver: true }),
        ]).start();
    };

    const handleSubmitOldPin = async () => {
        if (!oldPin || oldPin.length !== 6) {
            triggerShake();
            return showAppAlert({ type: "warning", title: "PIN Tidak Valid", message: "PIN harus 6 digit." });
        }

        const { data, error } = await supabase.rpc("trainer_verify_pin", {
            p_pin: oldPin,
        });

        if (error) {
            logErrorToServer({ error, tag: "TrainerPinScreen:trainer_verify_pin" });
            triggerShake();
            return showAppAlert({ type: "error", title: "Error", message: "Gagal memverifikasi PIN." });
        }

        if (!data) {
            triggerShake();
            setOldPin("");
            const attempts = failedAttempts + 1;
            setFailedAttempts(attempts);

            if (attempts >= 3) {
                showAppAlert({
                    type: "warning",
                    title: "Terlalu Banyak Percobaan",
                    message: "PIN salah 3 kali. Gunakan Forgot PIN untuk verifikasi ulang lewat email.",
                    actions: [{ label: "OK", onPress: () => router.push("/trainer/profile/privacy/forgot-pin") }],
                });
                return;
            }

            return showAppAlert({ type: "warning", title: "PIN Salah", message: `Percobaan: ${attempts}/3` });
        }

        setStep("new");
    };

    const handleSubmitNewPin = () => {
        if (newPin.length !== 6) {
            triggerShake();
            return showAppAlert({ type: "warning", title: "PIN Tidak Valid", message: "PIN harus 6 digit." });
        }
        setStep("confirm");
    };

    const handleConfirmPin = async () => {
        if (confirmPin !== newPin) {
            triggerShake();
            setConfirmPin("");
            return showAppAlert({ type: "warning", title: "Tidak Cocok", message: "Konfirmasi PIN tidak sama dengan PIN baru." });
        }

        const { data, error } = await supabase.rpc("trainer_set_pin", {
            p_old_pin: hasPin ? oldPin : null,
            p_new_pin: newPin,
        });

        if (error) {
            logErrorToServer({ error, tag: "TrainerPinScreen:trainer_set_pin" });
            triggerShake();
            return showAppAlert({ type: "error", title: "Error", message: "Gagal menyimpan PIN." });
        }

        if (!data) {
            triggerShake();
            return showAppAlert({ type: "error", title: "Error", message: "Gagal menyimpan PIN." });
        }

        setOldPin("");
        setNewPin("");
        setConfirmPin("");
        setFailedAttempts(0);
        reload();
        setStep("success");
    };

    const stepValue =
        step === "old" ? oldPin : step === "new" ? newPin : confirmPin;
    const setStepValue =
        step === "old" ? setOldPin : step === "new" ? setNewPin : setConfirmPin;

    const onSubmit = () => {
        if (step === "old") return handleSubmitOldPin();
        if (step === "new") return handleSubmitNewPin();
        return handleConfirmPin();
    };

    return (
        <LinearGradient colors={colors.gradient} style={{ flex: 1 }}>
            <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1">
                <ScrollView contentContainerStyle={{ paddingBottom: 90 }} showsVerticalScrollIndicator={false}>
                    <View className="px-4 pt-10 pb-3">
                        <HeaderActions
                            backTo="/trainer/profile/privacy"
                            title={hasPin ? "Change PIN" : "Create PIN"}
                            hideChat
                        />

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
                            {step === "old" && "INPUT YOUR PIN"}
                            {step === "new" && (hasPin ? "SET NEW PIN" : "CREATE YOUR PIN")}
                            {step === "confirm" && "CONFIRM YOUR PIN"}
                            {step === "success" && (hasPin ? "PIN CHANGED SUCCESSFULLY" : "PIN CREATED SUCCESSFULLY")}
                        </Text>

                        <Text className="text-gray-400 text-center mt-2 text-[15px]">
                            {step === "old" && "Enter your 6-digit PIN to continue"}
                            {step === "new" && "Set up your 6-digit PIN to secure your trainer account."}
                            {step === "confirm" && "Re-enter your new PIN to confirm"}
                            {step === "success" && "Your new PIN is now active. Use it the next time you sign in to your account."}
                        </Text>
                    </View>

                    {step === "success" ? (
                        <View className="mx-6 mt-8">
                            <TouchableOpacity onPress={() => router.back()} className="mt-2">
                                <LinearGradient
                                    colors={["#E7CA66", "#D0A750", "#B98733"]}
                                    start={{ x: 0, y: 0 }}
                                    end={{ x: 1, y: 1 }}
                                    style={{
                                        borderRadius: 18,
                                        paddingVertical: 16,
                                        alignItems: "center",
                                        shadowColor: "#E7CA66",
                                        shadowOffset: { width: 0, height: 4 },
                                        shadowOpacity: 0.35,
                                        shadowRadius: 4.5,
                                        elevation: 6,
                                    }}
                                >
                                    <Text className="text-black text-xl font-extrabold tracking-wide">
                                        Continue
                                    </Text>
                                </LinearGradient>
                            </TouchableOpacity>
                        </View>
                    ) : (
                        <Animated.View
                            className="mx-6 mt-8"
                            style={{ transform: [{ translateX: shakeAnim }] }}
                        >
                            <View className="mb-6">
                                <PinBoxInput key={step} value={stepValue} onChangeText={setStepValue} length={6} />
                            </View>

                            {step === "old" && (
                                <TouchableOpacity
                                    onPress={() => router.push("/trainer/profile/privacy/forgot-pin")}
                                    className="mb-6"
                                >
                                    <Text className="text-[#E7CA66] text-center text-sm">Forgot PIN?</Text>
                                </TouchableOpacity>
                            )}

                            {hasPin && step === "old" && (
                                <Text className="text-gray-400 text-center text-sm mb-4 tracking-wide">
                                    {3 - failedAttempts} attempts remaining
                                </Text>
                            )}

                            <TouchableOpacity onPress={onSubmit} className="mt-2">
                                <LinearGradient
                                    colors={["#E7CA66", "#D0A750", "#B98733"]}
                                    start={{ x: 0, y: 0 }}
                                    end={{ x: 1, y: 1 }}
                                    style={{
                                        borderRadius: 18,
                                        paddingVertical: 16,
                                        alignItems: "center",
                                        shadowColor: "#E7CA66",
                                        shadowOffset: { width: 0, height: 4 },
                                        shadowOpacity: 0.35,
                                        shadowRadius: 4.5,
                                        elevation: 6,
                                    }}
                                >
                                    <Text className="text-black text-xl font-extrabold tracking-wide">
                                        Continue
                                    </Text>
                                </LinearGradient>
                            </TouchableOpacity>
                        </Animated.View>
                    )}
                </ScrollView>
            </KeyboardAvoidingView>
        </LinearGradient>
    );
}
