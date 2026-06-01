// trainer/profile/privacy/pin.tsx
import React, { useState, useRef, useEffect } from "react";
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    Alert,
    Animated,
    ScrollView,
    KeyboardAvoidingView,
    Platform,
    TouchableWithoutFeedback,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import HeaderActions from "@ui/BackChatHeader";
import { supabase } from "@lib/supabase";
import { useTrainerPinStatus } from "@hooks/trainer/useTrainerPinStatus";
import { useTheme } from "@hooks/useTheme";


/* ============================================================
   TRAINER PIN Screen — Premium eWallet UI
   ============================================================ */

export default function TrainerPinScreen() {
    const { colors } = useTheme();
    const router = useRouter();

    /* Simulate if trainer already has PIN */
    const { hasPin, loading: pinLoading, reload } = useTrainerPinStatus();
    const [failedAttempts, setFailedAttempts] = useState(0);
    const [step, setStep] = useState<"old" | "new" | "confirm" | "password">(
        "old"
    );

    useEffect(() => {
        if (hasPin === null) return;
        // kalau belum punya PIN, langsung ke step "new"
        setStep(hasPin ? "old" : "new");
    }, [hasPin]);

    /* PIN states */
    const [oldPin, setOldPin] = useState("");
    const [newPin, setNewPin] = useState("");
    const [confirmPin, setConfirmPin] = useState("");

    /* Password fallback */
    const [password, setPassword] = useState("");

    /* PIN visibility */
    const [showPin, setShowPin] = useState(false);

    /* Shake Animation */
    const shakeAnim = useRef(new Animated.Value(0)).current;

    const hiddenInputRef = useRef<TextInput>(null);


    const triggerShake = () => {
        Animated.sequence([
            Animated.timing(shakeAnim, { toValue: 15, duration: 60, useNativeDriver: true }),
            Animated.timing(shakeAnim, { toValue: -15, duration: 60, useNativeDriver: true }),
            Animated.timing(shakeAnim, { toValue: 10, duration: 60, useNativeDriver: true }),
            Animated.timing(shakeAnim, { toValue: 0, duration: 60, useNativeDriver: true }),
        ]).start();
    };

    /* ============================================================
       Logic
       ============================================================ */
    const handleSubmitOldPin = async () => {
        if (!oldPin || oldPin.length !== 6) {
            triggerShake();
            return Alert.alert("Invalid PIN", "PIN must be 6 digits.");
        }

        const { data, error } = await supabase.rpc("trainer_verify_pin", {
            p_pin: oldPin,
        });

        if (error) {
            logErrorToServer({
                error: error,
                tag: "TrainerPinScreen:trainer_verify_pin"
            })
            triggerShake();
            return Alert.alert("Error", "Gagal memverifikasi PIN.");
        }

        if (!data) {
            triggerShake();
            const attempts = failedAttempts + 1;
            setFailedAttempts(attempts);

            if (attempts >= 3) return setStep("password");

            return Alert.alert("Incorrect PIN", `Attempts: ${attempts}/3`);
        }

        // PIN benar
        setStep("new");
    };


    const handleSubmitNewPin = () => {
        if (newPin.length !== 6) {
            triggerShake();
            return Alert.alert("Invalid PIN", "PIN must be exactly 6 digits.");
        }
        setStep("confirm");
    };

    const handleConfirmPin = async () => {
        if (confirmPin !== newPin) {
            triggerShake();
            return Alert.alert("Mismatch", "Your confirmation does not match.");
        }

        if (newPin.length !== 6) {
            triggerShake();
            return Alert.alert("Invalid PIN", "PIN must be exactly 6 digits.");
        }

        // kalau sudah punya PIN -> kirim old_pin
        // kalau belum punya -> old_pin null
        const { data, error } = await supabase.rpc("trainer_set_pin", {
            p_old_pin: hasPin ? oldPin : null,
            p_new_pin: newPin,
        });

        if (error) {
            logErrorToServer({
                error: error,
                tag: "TrainerPinScreen:trainer_set_pin"
            })
            triggerShake();
            return Alert.alert("Error", "c.");
        }

        if (!data) {
            triggerShake();
            return Alert.alert("Error", "PIN lama salah.");
        }

        Alert.alert("Success", hasPin ? "PIN updated successfully!" : "PIN created.");

        setOldPin("");
        setNewPin("");
        setConfirmPin("");
        setFailedAttempts(0);
        reload(); // refresh status PIN
        setStep("old");
    };


    const handlePasswordVerification = () => {
        const correctPassword = "trainer123";

        if (password !== correctPassword) {
            triggerShake();
            return Alert.alert("Wrong Password", "Your password is incorrect.");
        }

        Alert.alert("Verified", "Password confirmed. Continue.");
        setFailedAttempts(0);
        setStep("new");
    };

    /* ============================================================
       Get state based on step
       ============================================================ */
    const getCurrentPinState = () => {
        if (step === "old") return [oldPin, setOldPin] as const;
        if (step === "new") return [newPin, setNewPin] as const;
        if (step === "confirm") return [confirmPin, setConfirmPin] as const;
        return ["", () => { }] as const;
    };

    const [currentPin, setCurrentPin] = getCurrentPinState();

    /* ============================================================
       PIN Boxes (Premium eWallet Style)
       ============================================================ */
    const renderPinBoxes = (value: string) => (
        <TouchableWithoutFeedback
            onPress={() => hiddenInputRef.current?.focus()}
        >
            <View className="flex-row justify-between items-center mx-auto w-full max-w-[340px]">
                {[...Array(6)].map((_, index) => {
                    const filled = value[index];

                    return (
                        <View
                            key={index}
                            className={`w-12 h-14 rounded-2xl items-center justify-center border 
                ${filled ? "border-[#E7CA66] bg-[#1C1A14]" : "border-[#2A2A2A] bg-[#141414]"}
              `}
                        >
                            <Text className="text-white text-2xl font-bold">
                                {filled ? (showPin ? filled : "•") : ""}
                            </Text>
                        </View>
                    );
                })}
            </View>
        </TouchableWithoutFeedback>
    );

    /* ============================================================
       UI
       ============================================================ */
    return (
        <LinearGradient
            colors={colors.gradient}
            style={{ flex: 1 }}
        >
            <KeyboardAvoidingView
                behavior={Platform.OS === "ios" ? "padding" : undefined}
                className="flex-1"
            >
                <ScrollView contentContainerStyle={{ paddingBottom: 90 }} showsVerticalScrollIndicator={false}>

                    {/* HEADER */}
                    <View className="px-4 pt-10 pb-3">
                        <HeaderActions
                            backTo="/trainer/profile/privacy"
                            onPressChat={() => router.push("/trainer/message/TrainerChatList")}
                        />

                        <Text className="text-[#E7CA66] text-2xl font-extrabold text-center mt-10 mb-8 tracking-wide">
                            PIN Settings
                        </Text>

                        <Text className="text-gray-400 text-center mt-2 text-[15px]">
                            {hasPin
                                ? "Manage or update your security PIN anytime."
                                : "Set up your 6-digit PIN to secure your trainer account."
                            }
                        </Text>
                    </View>

                    {/* CARD */}
                    <Animated.View
                        className="mx-4 mt-8 rounded-3xl"
                        style={{
                            backgroundColor: "#141414",
                            paddingVertical: 32,
                            paddingHorizontal: 28,
                            borderRadius: 32,
                            transform: [{ translateX: shakeAnim }],
                            shadowColor: "#E7CA66",
                            shadowOpacity: 0.15,
                            shadowRadius: 20,
                            shadowOffset: { width: 0, height: 6 },
                            elevation: 10,
                        }}
                    >
                        {/* TITLE */}
                        <Text className="text-[#E7CA66] text-2xl font-extrabold text-center mb-6 tracking-wide">
                            {step === "old" && "Enter Current PIN"}
                            {step === "new" && (hasPin ? "Set New PIN" : "Create Your PIN")}
                            {step === "confirm" && "Confirm New PIN"}
                            {step === "password" && "Verify Password"}
                        </Text>

                        {/* PIN INPUT */}
                        {(step === "old" || step === "new" || step === "confirm") && (
                            <View className="flex-col items-center mb-10">

                                {/* PIN DOTS */}
                                <View className="flex-row space-x-3 mb-6">
                                    {renderPinBoxes(currentPin)}
                                </View>

                                {/* Eye Toggle */}
                                {/* <TouchableOpacity
                                    onPress={() => setShowPin(!showPin)}
                                    className="p-3 bg-[#1E1E1E] rounded-full border border-[#E7CA66]/30"
                                >
                                    {showPin ? (
                                        <EyeSlashIcon size={28} color="#E7CA66" />
                                    ) : (
                                        <EyeIcon size={28} color="#E7CA66" />
                                    )}
                                </TouchableOpacity> */}

                                {/* Hidden Input */}
                                <TextInput
                                    ref={hiddenInputRef}
                                    value={currentPin}
                                    onChangeText={(txt) => setCurrentPin(txt.replace(/[^0-9]/g, ""))}
                                    keyboardType="number-pad"
                                    maxLength={6}
                                    secureTextEntry={!showPin}
                                    style={{
                                        position: "absolute",
                                        opacity: 0,
                                        zIndex: -1,
                                    }}
                                />
                            </View>
                        )}

                        {/* PASSWORD MODE */}
                        {step === "password" && (
                            <View className="mb-8">

                                <Text className="text-[#E7CA66] mb-2 font-semibold text-lg">
                                    Login Password
                                </Text>

                                <View className="bg-[#1D1D1D] border border-[#E7CA66]/20 rounded-2xl px-4 py-4">
                                    <TextInput
                                        value={password}
                                        onChangeText={setPassword}
                                        placeholder="Enter password"
                                        placeholderTextColor="#777"
                                        secureTextEntry
                                        className="text-white text-lg"
                                    />
                                </View>
                            </View>
                        )}

                        {/* BUTTON */}
                        <TouchableOpacity
                            onPress={() => {
                                if (step === "old") return handleSubmitOldPin();
                                if (step === "new") return handleSubmitNewPin();
                                if (step === "confirm") return handleConfirmPin();
                                if (step === "password") return handlePasswordVerification();
                            }}
                            className="mt-2"
                        >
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

                        {/* Attempts */}
                        {hasPin && step === "old" && (
                            <Text className="text-gray-400 text-center text-sm mt-4 tracking-wide">
                                {3 - failedAttempts} attempts remaining
                            </Text>
                        )}
                    </Animated.View>

                </ScrollView>
            </KeyboardAvoidingView>
        </LinearGradient>
    );
}
