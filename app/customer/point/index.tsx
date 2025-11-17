import React, { useState, useEffect } from "react";
import { View, Text, TouchableOpacity, TextInput, ScrollView, Modal } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as SecureStore from "expo-secure-store";
import {
    GiftIcon,
    PlusCircleIcon,
    MinusCircleIcon,
    XMarkIcon,
} from "react-native-heroicons/solid";
import { LinearGradient } from "expo-linear-gradient";
import HeaderActions from "my-coach/components/ui/BackChatHeader";

export default function HistoryPoint() {
    const [points, setPoints] = useState(0);
    const [history, setHistory] = useState<any[]>([]);
    const [modalVisible, setModalVisible] = useState(false);
    const [userCode, setUserCode] = useState("");
    const [friendCode, setFriendCode] = useState("");
    const [filter, setFilter] = useState("ALL");

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        const storedPoints = await SecureStore.getItemAsync("userPoints");
        const storedHistory = await SecureStore.getItemAsync("userHistory");
        const storedCode = await SecureStore.getItemAsync("userCode");

        setPoints(storedPoints ? Number(storedPoints) : 0);
        setHistory(storedHistory ? JSON.parse(storedHistory) : []);

        if (!storedCode) {
            const newCode = "CUST-" + Math.floor(100000 + Math.random() * 900000);
            await SecureStore.setItemAsync("userCode", newCode);
            setUserCode(newCode);
        } else {
            setUserCode(storedCode);
        }
    };

    const saveData = async (newPoints: number, newHistory: any[]) => {
        await SecureStore.setItemAsync("userPoints", String(newPoints));
        await SecureStore.setItemAsync("userHistory", JSON.stringify(newHistory));
    };

    // Claim referral points
    const handleClaimReferral = async () => {
        if (!friendCode.trim()) return;

        const newPoints = points + 100;
        const newHistoryEntry = {
            id: Date.now(),
            type: "in",
            amount: 100,
            desc: "Referral reward",
            date: new Date().toISOString(),
        };

        const updatedHistory = [newHistoryEntry, ...history];
        setPoints(newPoints);
        setHistory(updatedHistory);
        saveData(newPoints, updatedHistory);

        setFriendCode("");
        setModalVisible(false);
    };

    const filteredHistory = history.filter((item) =>
        filter === "ALL"
            ? true
            : filter === "IN"
                ? item.type === "in"
                : item.type === "out"
    );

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
                    <Text className="text-gray-400 text-sm">Total Available Points</Text>
                    <Text className="text-[#E7CA66] text-5xl font-extrabold mt-1">{points}</Text>

                    <TouchableOpacity
                        onPress={() => setModalVisible(true)}
                        className="bg-[#C79B44] rounded-xl py-3 mt-5 flex-row items-center justify-center"
                    >
                        <GiftIcon size={22} color="black" />
                        <Text className="text-black ml-2 font-bold text-base">Claim Points</Text>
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
                            onPress={() => setFilter(item.key)}
                            className={`px-4 py-2 rounded-full border 
              ${filter === item.key
                                    ? "border-[#E7CA66] bg-[#1A1818]"
                                    : "border-neutral-700"
                                }`}
                        >
                            <Text
                                className={`${filter === item.key ? "text-[#E7CA66]" : "text-gray-400"
                                    }`}
                            >
                                {item.label}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </View>

                {/* LIST HISTORY */}
                <ScrollView className="mt-2 flex-1">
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
                                className={`font-bold text-lg ${item.type === "in" ? "text-[#E7CA66]" : "text-[#B8860B]"
                                    }`}
                            >
                                {item.type === "in" ? "+" : "-"} {item.amount}
                            </Text>
                        </View>
                    ))}
                </ScrollView>
                <Modal
                    visible={modalVisible}
                    transparent
                    animationType="fade"   // fade / slide
                    onRequestClose={() => setModalVisible(false)}
                >
                    <View className="flex-1 bg-black/60 justify-center items-center px-6">

                        <View className="bg-[#1A1818] w-full rounded-2xl p-6 border border-[#C79B44]/40">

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
                                Share your code with a friend. When they create an account using
                                your code, you both earn{" "}
                                <Text className="text-[#E7CA66] font-bold">100 bonus points</Text>.
                            </Text>

                            {/* USER CODE BOX */}
                            <View className="bg-[#0C0C0C] rounded-xl p-4 border border-[#C79B44]/30 mb-5">
                                <Text className="text-[#C79B44] text-xs">Your Referral Code</Text>
                                <Text className="text-[#E7CA66] text-xl font-extrabold mt-1">
                                    {userCode}
                                </Text>
                            </View>

                            {/* FRIEND CODE INPUT */}
                            <TextInput
                                placeholder="Enter friend's referral code"
                                placeholderTextColor="#bba773"
                                className="bg-[#0C0C0C] border border-[#C79B44]/40 text-[#F3E8C9] p-4 rounded-xl mb-4"
                                value={friendCode}
                                onChangeText={setFriendCode}
                            />

                            {/* CLAIM REWARD */}
                            <TouchableOpacity
                                onPress={handleClaimReferral}
                                className="bg-[#C79B44] rounded-xl py-3 items-center"
                            >
                                <Text className="text-black font-bold text-base">Claim Reward</Text>
                            </TouchableOpacity>

                        </View>

                    </View>
                </Modal>

            </SafeAreaView>
        </LinearGradient>
    );
}
