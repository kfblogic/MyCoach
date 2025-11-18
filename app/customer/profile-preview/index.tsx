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
    UsersIcon,
    ChartBarIcon,
    StarIcon,
    BookmarkSquareIcon,
    CalendarDaysIcon,
} from "react-native-heroicons/solid";

import { LinearGradient } from "expo-linear-gradient";
import { useProfile } from "@hooks/useProfile";

import {
    widthPercentageToDP as wp,
    heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import BackHeader from "my-coach/components/ui/BackHeader";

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
            style={{ flex: 1}}
        >
            <View className="flex-1 pt-2">
                <BackHeader title="Preview Profile" backTo="/customer" />

                <ScrollView
                    showsVerticalScrollIndicator={false}
                    className="mt-[-]"
                >
                    {/* ===========================================================================
                       TOP HEADER — BLACK PREMIUM HEADER (Instagram x Facebook Style)
                    ============================================================================ */}
                    <View
                        style={{
                            padding: wp("5%"),
                            borderRadius: wp("6%"),
                        }}
                        className=" backdrop-blur-2xl shadow-2xl shadow-black/80"
                    >
                        <View
                            style={{
                                padding: wp("5%"),
                                borderRadius: wp("6%"),
                            }}
                            className="backdrop-blur-2xl shadow-2xl shadow-black/80"
                        >
                            {/* TOP — AVATAR & NAME */}
                            <View className="items-center mt-4">

                                {/* AVATAR */}
                                <Image
                                    source={{
                                        uri: profile?.avatar_url || "https://i.pravatar.cc/500",
                                    }}
                                    style={{
                                        width: wp("32%"),
                                        height: wp("32%"),
                                        borderRadius: wp("20%"),
                                    }}
                                    className="border-2 border-[#d6b25e] mb-3"
                                />

                                {/* NAME */}
                                <Text
                                    style={{
                                        color: "white",
                                        fontSize: wp("8%"),
                                        fontWeight: "800",
                                        letterSpacing: 1,
                                    }}
                                >
                                    {profile?.full_name || "-"}
                                </Text>

                                {/* GENDER BADGE */}
                                <View
                                    className="flex-row items-center mt-2 px-4 py-2 rounded-full bg-[#0D0D0D]/70 border border-[#d6b25e]/40"
                                >
                                    <IdentificationIcon color="#d6b25e" size={wp("4.5%")} />
                                    <Text
                                        style={{
                                            color: "#e5e5e5",
                                            marginLeft: 8,
                                            fontSize: wp("3.5%"),
                                            letterSpacing: 0.4,
                                        }}
                                    >
                                        {profile?.gender || "-"}
                                    </Text>
                                </View>
                            </View>

                            {/* STATS SECTION — SAME LAYOUT & STYLE */}
                            <View className="flex-row justify-between mt-8 px-3">

                                {/* TOTAL TRAININGS */}
                                <View className="items-center">
                                    <View className="bg-[#d6b25e]/20 w-14 h-14 rounded-2xl items-center justify-center border border-[#d6b25e]/40">
                                        <BookmarkSquareIcon color="#d6b25e" size={28} />
                                    </View>
                                    <Text className="text-white text-xl font-bold mt-2">
                                        {history?.length || 0}
                                    </Text>
                                    <Text className="text-gray-400 text-xs">Trainings</Text>
                                </View>

                                {/* TOTAL SESSIONS */}
                                <View className="items-center">
                                    <View className="bg-[#d6b25e]/20 w-14 h-14 rounded-2xl items-center justify-center border border-[#d6b25e]/40">
                                        <UsersIcon color="#d6b25e" size={28} />
                                    </View>
                                    <Text className="text-white text-xl font-bold mt-2">
                                        {2}
                                    </Text>
                                    <Text className="text-gray-400 text-xs">Sessions</Text>
                                </View>

                                {/* YEARS TOGETHER */}
                                <View className="items-center">
                                    <View className="bg-[#d6b25e]/20 w-14 h-14 rounded-2xl items-center justify-center border border-[#d6b25e]/40">
                                        <CalendarDaysIcon color="#d6b25e" size={28} />
                                    </View>
                                    <Text className="text-white text-xl font-bold mt-2">
                                        {2}
                                    </Text>
                                    <Text className="text-gray-400 text-xs">Years Together</Text>
                                </View>

                            </View>
                        </View>




                        {/* ===========================================================================
                           ABOUT/BIO — Clean Facebook-like Box
                        ============================================================================ */}
                        <View
                            style={{ padding: wp("5%"), borderRadius: wp("6%") }}
                            className="bg-white/5 backdrop-blur-2xl mt-6"
                        >
                            <Text className="text-[#d6b25e] text-xl font-bold mb-4">
                                Member Information
                            </Text>

                            {/* Phone */}
                            <Text className="text-gray-300 mb-2">
                                <Text className="text-[#d6b25e]">Phone: </Text>
                                {profile?.phone || "No phone provided"}
                            </Text>

                            {/* Address */}
                            <Text className="text-gray-300 mb-2">
                                <Text className="text-[#d6b25e]">Address: </Text>
                                {profile?.address || "-"}
                            </Text>

                            {/* Gender */}
                            <Text className="text-gray-300 mb-2">
                                <Text className="text-[#d6b25e]">Gender: </Text>
                                {profile?.gender || "-"}
                            </Text>

                            {/* Bio */}
                            <Text className="text-gray-300 leading-6">
                                <Text className="text-[#d6b25e]">Bio: </Text>
                                {profile?.bio || "No bio added yet."}
                            </Text>
                        </View>




                        {/* ===========================================================================
                           PHYSICAL INFO — Better Layout, Clean Icons, Instagram feel
                        ============================================================================ */}
                        <View
                            className="mt-6 bg-white/5 border rounded-3xl p-6 shadow-xl"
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
                                        backgroundColor: "rgba(255,255,255,0.05)",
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

            </View>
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
