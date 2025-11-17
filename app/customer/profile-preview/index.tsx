import React, { useState } from "react";
import {
    View,
    Text,
    Image,
    ScrollView,
    TouchableOpacity,
    Modal,
    Dimensions,
    StyleSheet,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";

// Icons
import {
    MapPinIcon,
    CheckBadgeIcon,
    XMarkIcon,
    PencilSquareIcon,
    ClockIcon,
    UserCircleIcon,
    IdentificationIcon,
    ScaleIcon,
    ArrowsUpDownIcon,
} from "react-native-heroicons/solid";

import { LinearGradient } from "expo-linear-gradient";
import { useProfile } from "@hooks/useProfile";

import {
    widthPercentageToDP as wp,
    heightPercentageToDP as hp,
} from "react-native-responsive-screen";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

type StatusType = "completed";

const statusStyles: Record<
    StatusType,
    {
        gradient: string;
        iconColor: string;
        bgColor: string;
        Icon: any;
    }
> = {
    completed: {
        gradient: "from-[#1C1B1B] via-[#0D0D0D] to-[#000000]",
        iconColor: "#22c55e",
        bgColor: "bg-[#22c55e]/15",
        Icon: CheckBadgeIcon,
    },
};

/* ---------------------------------------------------------
   DUMMY HISTORY
--------------------------------------------------------- */
const HISTORY_DATA = [
    {
        id: 1,
        status_group: "completed",
        category_names: ["Strength", "HIIT"],
        coach_name: "Coach Rian",
        sessions: [1, 2, 3],
        first_date: "12 Jan 2025",
        duration: "45 Minutes",
        feedback: "Your form is getting much better—keep the pace!",
        exercisesDone: ["Push Up", "Squat", "Bench Press"],
        nutrition: ["High Protein", "Avoid Sugar", "Drink 2L Water"],
    },
];

/* ---------------------------------------------------------
   MAIN COMPONENT
--------------------------------------------------------- */
export default function CustomerProfilePreview() {
    const router = useRouter();
    const { loading, profile } = useProfile();

    const [history] = useState(HISTORY_DATA);
    const [selected, setSelected] = useState<any>(null);
    const [modalVisible, setModalVisible] = useState(false);

    if (loading) {
        return (
            <View className="flex-1 bg-black justify-center items-center">
                <Text className="text-[#E7CA66] text-lg font-semibold">
                    Loading...
                </Text>
            </View>
        );
    }

    return (
        <LinearGradient
            colors={["#000000", "#1C1B1B", "#0D0D0D"]}
            style={{ flex: 1 }}
        >
            <SafeAreaView className="flex-1">
                <ScrollView
                    showsVerticalScrollIndicator={false}
                    className="pt-6"
                >
                    {/* ===========================================================================
                       TOP HEADER — BLACK PREMIUM HEADER (Instagram x Facebook Style)
                    ============================================================================ */}
                    <View
                        className="w-full px-6 pb-10"
                        style={{
                            paddingTop: hp("2%"),
                            paddingBottom: hp("4%"),
                        }}
                    >
                        <View className="items-center">
                            {/* ======================================================
                               PROFILE AVATAR — Super Premium Glow + Depth
                            ====================================================== */}
                            <View className="relative">
                                {/* Outer Glow */}
                                <View
                                    style={{
                                        width: wp("46%"),
                                        height: wp("46%"),
                                        borderRadius: wp("50%"),
                                        position: "absolute",
                                        top: -wp("4%"),
                                        left: -wp("4%"),
                                        backgroundColor: "rgba(199,155,68,0.15)",
                                        filter: "blur(40px)",
                                    }}
                                />

                                {/* Inner Avatar */}
                                <View
                                    style={{
                                        width: wp("38%"),
                                        height: wp("38%"),
                                        borderRadius: wp("50%"),
                                        overflow: "hidden",
                                        backgroundColor: "#0A0A0A",
                                        borderWidth: 2,
                                        borderColor: "rgba(231,202,102,0.35)",
                                        shadowColor: "#E7CA66",
                                        shadowOpacity: 0.25,
                                        shadowRadius: 20,
                                        shadowOffset: { width: 0, height: 4 },
                                    }}
                                >
                                    <Image
                                        source={{
                                            uri:
                                                profile?.avatar_url ||
                                                "https://i.pravatar.cc/500",
                                        }}
                                        style={{
                                            width: "100%",
                                            height: "100%",
                                        }}
                                    />
                                </View>
                            </View>

                            {/* ======================================================
                               USER NAME — Clean, Bold, Instagram-like
                            ====================================================== */}
                            <Text
                                style={{
                                    color: "#E7CA66",
                                    marginTop: hp("2%"),
                                    fontSize: wp("7%"),
                                    fontWeight: "800",
                                    letterSpacing: 1,
                                    textAlign: "center",
                                }}
                            >
                                {profile?.full_name || "-"}
                            </Text>

                            {/* Gender */}
                            <View
                                className="flex-row items-center mt-2 px-4 py-2 rounded-full bg-[#0D0D0D]/70 border border-[#E7CA66]/30"
                                style={{
                                    marginTop: hp("1.2%"),
                                    paddingHorizontal: wp("4%"),
                                    paddingVertical: hp("0.9%"),
                                }}
                            >
                                <IdentificationIcon size={18} color="#E7CA66" />
                                <Text
                                    style={{
                                        color: "#e5e5e5",
                                        marginLeft: 8,
                                        fontSize: wp("3.5%"),
                                        letterSpacing: 0.3,
                                    }}
                                >
                                    {profile?.gender || "-"}
                                </Text>
                            </View>
                        </View>

                        {/* ======================================================
                           STATS — Minimalist Counters Like Instagram
                        ====================================================== */}
                        <View
                            className="flex-row justify-around mt-8 border border-[#E7CA66]/15 bg-[#0d0d0d]/40 rounded-3xl py-5"
                            style={{
                                paddingVertical: hp("2%"),
                                borderRadius: wp("6%"),
                            }}
                        >
                            {[
                                {
                                    label: "Training",
                                    value: history.length,
                                },
                                {
                                    label: "Categories",
                                    value: 7,
                                },
                                {
                                    label: "Exercises",
                                    value: 25,
                                },
                            ].map((item, idx) => (
                                <View key={idx} className="items-center">
                                    <Text
                                        style={{
                                            color: "#E7CA66",
                                            fontSize: wp("5%"),
                                            fontWeight: "700",
                                        }}
                                    >
                                        {item.value}
                                    </Text>
                                    <Text
                                        style={{
                                            color: "#aaa",
                                            fontSize: wp("3.2%"),
                                            marginTop: 3,
                                        }}
                                    >
                                        {item.label}
                                    </Text>
                                </View>
                            ))}
                        </View>

                        {/* ===========================================================================
                           ABOUT/BIO — Clean Facebook-like Box
                        ============================================================================ */}
                        <View
                            className="mt-10 bg-[#0D0D0D]/60 border border-[#E7CA66]/20 rounded-3xl p-6 shadow-xl"
                            style={{ marginTop: hp("4%") }}
                        >
                            <Text
                                style={{
                                    color: "#E7CA66",
                                    fontSize: wp("4.5%"),
                                    fontWeight: "700",
                                    marginBottom: hp("1.5%"),
                                }}
                            >
                                About Member
                            </Text>

                            <Text
                                style={{
                                    color: "#d1d1d1",
                                    fontSize: wp("3.6%"),
                                    lineHeight: wp("5.2%"),
                                }}
                            >
                                {profile?.bio || "No bio added yet."}
                            </Text>
                        </View>

                        {/* ===========================================================================
                           PHYSICAL INFO — Better Layout, Clean Icons, Instagram feel
                        ============================================================================ */}
                        <View
                            className="mt-6 bg-[#0D0D0D]/60 border border-[#E7CA66]/20 rounded-3xl p-6 shadow-xl"
                            style={{ marginTop: hp("3%") }}
                        >
                            <Text
                                style={{
                                    color: "#E7CA66",
                                    fontSize: wp("4.5%"),
                                    fontWeight: "700",
                                    marginBottom: hp("2%"),
                                }}
                            >
                                Physical Information
                            </Text>

                            {/* Weight */}
                            <View
                                className="flex-row justify-between items-center mb-6"
                                style={{
                                    marginBottom: hp("2%"),
                                }}
                            >
                                <View className="flex-row items-center">
                                    <ScaleIcon
                                        size={wp("6%")}
                                        color="#C79B44"
                                    />
                                    <Text
                                        style={{
                                            marginLeft: 10,
                                            color: "#eee",
                                            fontSize: wp("4%"),
                                        }}
                                    >
                                        Weight
                                    </Text>
                                </View>
                                <Text
                                    style={{
                                        color: "#E7CA66",
                                        fontSize: wp("4.2%"),
                                        fontWeight: "700",
                                    }}
                                >
                                    {profile?.weight ?? "-"} kg
                                </Text>
                            </View>

                            {/* Height */}
                            <View className="flex-row justify-between items-center">
                                <View className="flex-row items-center">
                                    <ArrowsUpDownIcon
                                        size={wp("6%")}
                                        color="#C79B44"
                                    />
                                    <Text
                                        style={{
                                            marginLeft: 10,
                                            color: "#eee",
                                            fontSize: wp("4%"),
                                        }}
                                    >
                                        Height
                                    </Text>
                                </View>
                                <Text
                                    style={{
                                        color: "#E7CA66",
                                        fontSize: wp("4.2%"),
                                        fontWeight: "700",
                                    }}
                                >
                                    {profile?.height ?? "-"} cm
                                </Text>
                            </View>
                        </View>

                        {/* ===========================================================================
                           ADDRESS — Modern Facebook Box
                        ============================================================================ */}
                        <View
                            className="mt-6 bg-[#0D0D0D]/60 border border-[#E7CA66]/20 rounded-3xl p-6 shadow-xl"
                            style={{ marginTop: hp("3%") }}
                        >
                            <Text
                                style={{
                                    color: "#E7CA66",
                                    fontSize: wp("4.5%"),
                                    fontWeight: "700",
                                    marginBottom: hp("2%"),
                                }}
                            >
                                Address
                            </Text>

                            <View className="flex-row items-start">
                                <MapPinIcon size={22} color="#C79B44" />
                                <Text
                                    style={{
                                        marginLeft: 12,
                                        color: "#ddd",
                                        fontSize: wp("3.8%"),
                                        lineHeight: wp("5.5%"),
                                        flex: 1,
                                    }}
                                >
                                    {profile?.address || "-"}
                                </Text>
                            </View>
                        </View>

                        {/* ===========================================================================
                           ACTION BUTTONS (Edit Profile / Edit Address)
                           Redesigned to look more luxurious
                        ============================================================================ */}
                        <View
                            className="mt-10 space-y-5"
                            style={{ marginTop: hp("5%") }}
                        >
                            {/* Edit Profile */}
                            <TouchableOpacity
                                onPress={() =>
                                    router.push("/customer/profile/edit")
                                }
                                className="rounded-full overflow-hidden mb-4"
                                style={styles.btnShadow}
                            >
                                <LinearGradient
                                    colors={["#E7CA66", "#C79B44", "#B8860B"]}
                                    style={styles.bigButton}
                                >
                                    <PencilSquareIcon size={20} color="black" />
                                    <Text style={styles.bigButtonText}>
                                        Edit Customer Profile
                                    </Text>
                                </LinearGradient>
                            </TouchableOpacity>

                            {/* Edit Address */}
                            <TouchableOpacity
                                onPress={() => router.push("/customer/address")}
                                className="rounded-full overflow-hidden"
                                style={styles.btnShadow}
                            >
                                <LinearGradient
                                    colors={["#C79B44", "#B8860B", "#8F6A2B"]}
                                    style={styles.bigButton}
                                >
                                    <MapPinIcon size={20} color="black" />
                                    <Text style={styles.bigButtonText}>
                                        Edit Customer Address
                                    </Text>
                                </LinearGradient>
                            </TouchableOpacity>
                        </View>

                        {/* ===========================================================================
                           TRAINING HISTORY (REBUILT)
                           Elegant list — Instagram timeline style
                        ============================================================================ */}
                        <Text
                            style={{
                                color: "#E7CA66",
                                fontSize: wp("5%"),
                                fontWeight: "700",
                                marginTop: hp("5%"),
                                marginBottom: hp("2%"),
                            }}
                        >
                            Training History
                        </Text>

                        {history.map((item) => {
                            const { gradient, iconColor, bgColor, Icon } =
                                statusStyles[
                                item.status_group as StatusType
                                ];

                            return (
                                <TouchableOpacity
                                    key={item.id}
                                    onPress={() => {
                                        setSelected(item);
                                        setModalVisible(true);
                                    }}
                                    className="rounded-3xl overflow-hidden mb-6"
                                    style={{
                                        borderWidth: 1,
                                        borderColor:
                                            "rgba(231,202,102,0.15)",
                                        backgroundColor: "#0D0D0D",
                                    }}
                                >
                                    <View
                                        className={`p-6 bg-gradient-to-r ${gradient}`}
                                    >
                                        <View className="flex-row justify-between items-center">
                                            <View
                                                style={{
                                                    flex: 1,
                                                    paddingRight: wp("3%"),
                                                }}
                                            >
                                                <Text
                                                    style={{
                                                        color: "#E7CA66",
                                                        fontSize: wp("4.5%"),
                                                        fontWeight: "700",
                                                    }}
                                                >
                                                    {item.category_names.join(
                                                        " • "
                                                    )}
                                                </Text>

                                                <Text
                                                    style={{
                                                        color: "#bbb",
                                                        fontSize: wp("3.3%"),
                                                        marginTop: 4,
                                                    }}
                                                >
                                                    {item.coach_name} •{" "}
                                                    {item.sessions.length}{" "}
                                                    sessions
                                                </Text>

                                                <Text
                                                    style={{
                                                        color: "#777",
                                                        fontSize: wp("3%"),
                                                        marginTop: 4,
                                                    }}
                                                >
                                                    {item.first_date} •{" "}
                                                    {item.duration}
                                                </Text>
                                            </View>

                                            <View
                                                className={`w-14 h-14 rounded-2xl ${bgColor} items-center justify-center shadow-lg`}
                                            >
                                                <Icon
                                                    color={iconColor}
                                                    size={26}
                                                />
                                            </View>
                                        </View>
                                    </View>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                </ScrollView>

                {/* ==========================================================
                   DO NOT MODIFY — MODAL REMAINS THE SAME (as requested)
                ========================================================== */}
                <Modal transparent visible={modalVisible} animationType="fade">
                    <View className="flex-1 bg-black/70 justify-center items-center px-6">
                        {/* WRAPPER MODAL */}
                        <View
                            className="bg-[#0D0D0D] w-full rounded-3xl p-7 border border-[#C79B44]/30 max-h-[85%] shadow-2xl shadow-black"
                        >
                            {/* CLOSE BUTTON */}
                            <TouchableOpacity
                                onPress={() => setModalVisible(false)}
                                className="absolute right-6 top-6 z-20"
                            >
                                <XMarkIcon size={28} color="#C79B44" />
                            </TouchableOpacity>

                            <ScrollView
                                showsVerticalScrollIndicator={false}
                                className="mt-12"
                            >
                                <Text className="text-[#E7CA66] text-xl font-bold mb-6 tracking-wide">
                                    Training Details
                                </Text>

                                {/* COACH */}
                                <View className="flex-row items-center mb-3">
                                    <UserCircleIcon size={22} color="#C79B44" />
                                    <Text className="text-gray-300 ml-3 text-[15px]">
                                        {selected?.coach_name}
                                    </Text>
                                </View>

                                <View className="flex-row items-center mb-4">
                                    <ClockIcon size={22} color="#E7CA66" />
                                    <Text className="text-gray-300 ml-3 text-[15px]">
                                        {selected?.first_date} • {selected?.duration}
                                    </Text>
                                </View>

                                {/* TRAINING TYPE */}
                                <Text className="text-[#C79B44] text-[16px] font-semibold mb-1">
                                    Training Type
                                </Text>
                                <Text className="text-gray-300 text-[14px]">
                                    {selected?.category_names.join(" • ")}
                                </Text>

                                {/* FEEDBACK */}
                                <Text className="text-[#E7CA66] text-lg font-semibold mt-7">
                                    Coach Feedback
                                </Text>
                                <Text className="text-gray-300 leading-6 mt-1 text-[14px]">
                                    {selected?.feedback}
                                </Text>

                                {/* EXERCISES */}
                                <Text className="text-[#E7CA66] mt-7 font-semibold text-lg">
                                    Exercises
                                </Text>

                                {selected?.exercisesDone?.map((ex: any, i: any) => (
                                    <View key={i} className="flex-row items-center mt-2">
                                        <View className="w-2 h-2 bg-[#C79B44] rounded-full mr-3" />
                                        <Text className="text-gray-300 text-[14px]">{ex}</Text>
                                    </View>
                                ))}

                                {/* NUTRITION */}
                                <Text className="text-[#E7CA66] mt-7 font-semibold text-lg">
                                    Nutrition
                                </Text>

                                {selected?.nutrition?.map((n: any, i: any) => (
                                    <View key={i} className="flex-row items-center mt-2">
                                        <View className="w-2 h-2 bg-[#B8860B] rounded-full mr-3" />
                                        <Text className="text-gray-300 text-[14px]">{n}</Text>
                                    </View>
                                ))}
                            </ScrollView>
                        </View>
                    </View>
                </Modal>

            </SafeAreaView>
        </LinearGradient>
    );
}

/* ---------------------------------------------------------
   EXTRA STYLES (Only where non-tailwind is needed)
--------------------------------------------------------- */
const styles = StyleSheet.create({
    btnShadow: {
        shadowColor: "#000",
        shadowOpacity: 0.25,
        shadowOffset: { width: 0, height: 4 },
        shadowRadius: 8,
    },
    bigButton: {
        paddingVertical: 18,
        borderRadius: 999,
        flexDirection: "row",
        justifyContent: "center",
        alignItems: "center",
    },
    bigButtonText: {
        color: "black",
        fontWeight: "700",
        marginLeft: 10,
        fontSize: wp("4%"),
        letterSpacing: 0.3,
    },
});
