import React, { useState } from "react";
import {
    View,
    Text,
    Image,
    TouchableOpacity,
    ScrollView,
    Dimensions,
    Platform,
    StyleSheet
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import {
    StarIcon,
    ArrowLeftIcon,
    ChatBubbleOvalLeftEllipsisIcon,
} from "react-native-heroicons/outline";
import { Navbar } from "@ui/Navbar";
import { router } from "expo-router";

const { width } = Dimensions.get("window");

export default function CoachDetail() {
    const [navHeight, setNavHeight] = useState(0);

    return (
        <LinearGradient
            colors={["#000000", "#1C1B1B", "#0D0D0D"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ flex: 1 }} // LinearGradient non-host → style
        >
            {/* HEADER */}
            <View className="absolute top-5 left-0 right-0 flex-row justify-between items-center px-6 pt-12 z-10">
                <TouchableOpacity
                    activeOpacity={0.8}
                    className="bg-[#2B2518]/80 p-2.5 rounded-full border border-[#D6B24E]/30"
                    onPress={() => router.push("/customer/coach")}
                >
                    <ArrowLeftIcon size={22} color="#D6B24E" />
                </TouchableOpacity>

                <TouchableOpacity
                    activeOpacity={0.8}
                    className="relative bg-[#2B2518]/80 p-2.5 rounded-full border border-[#D6B24E]/30"
                >
                    <ChatBubbleOvalLeftEllipsisIcon size={22} color="#D6B24E" />
                    <View className="absolute top-1.5 right-1.5 w-2.5 h-2.5 bg-[#D6B24E] rounded-full" />
                </TouchableOpacity>
            </View>

            {/* MAIN CONTENT */}
            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{
                    paddingBottom: navHeight + 32,
                    paddingHorizontal: 20,
                    paddingTop: 150,
                }}
            >
                {/* COACH IMAGE CARD */}
                <View className="bg-[#121010] rounded-3xl p-5 items-center shadow-lg shadow-black/40">
                    <Image
                        source={{ uri: "https://i.ibb.co/6txDqLz/coach.jpg" }}
                        className="w-full rounded-3xl mb-4"
                        style={{
                            height: width * 0.8,
                            resizeMode: "cover",
                        }}
                    />

                    {/* NAME */}
                    <Text className="text-[#D6B24E] text-2xl font-bold tracking-wide">
                        James Lucas
                    </Text>
                    <Text className="text-white/70 text-sm mt-1 font-medium">
                        Coach Cardio
                    </Text>

                    {/* RATING */}
                    <View className="flex-row items-center mt-2">
                        {[...Array(5)].map((_, i) => (
                            <StarIcon key={i} size={18} color="#FFD700" />
                        ))}
                        <Text className="text-white ml-1 font-medium">5.0</Text>
                    </View>

                    {/* DESCRIPTION */}
                    <Text className="text-white/70 text-center mt-4 text-sm leading-5 px-2">
                        Certified personal coach specialized in cardio and endurance
                        training. Over 5 years of experience helping clients reach their
                        fitness goals with effective and sustainable programs.
                    </Text>
                </View>

                {/* SERVICES */}
                <View className="mt-8">
                    <Text className="text-white text-lg font-semibold mb-4">Services</Text>
                    <View className="flex-row justify-between flex-wrap">
                        <View className="bg-[#3A3324] rounded-2xl px-4 py-4 w-[48%] mb-3">
                            <Text className="text-[#D6B24E] font-semibold text-base mb-1">
                                Personal Training
                            </Text>
                            <Text className="text-white text-sm">
                                Rp. 350.000 / Session
                            </Text>
                        </View>

                        <View className="bg-[#3A3324] rounded-2xl px-4 py-4 w-[48%] mb-3 justify-center items-center">
                            <Text className="text-[#D6B24E] font-semibold text-base">
                                Workout Video
                            </Text>
                        </View>
                    </View>
                </View>

                {/* EXPERIENCE & CLIENTS */}
                <View className="mt-8 flex-row justify-between bg-[#1A1812] rounded-3xl py-5 px-2">
                    {[
                        { value: "5+", label: "Years Experience" },
                        { value: "120+", label: "Clients Trained" },
                        { value: "4", label: "Programs Offered" },
                    ].map((item, idx) => (
                        <View key={idx} className="items-center flex-1">
                            <Text className="text-[#D6B24E] text-lg font-bold">
                                {item.value}
                            </Text>
                            <Text className="text-white/70 text-xs mt-1 text-center">
                                {item.label}
                            </Text>
                        </View>
                    ))}
                </View>

                {/* ACTION BUTTONS */}
                <View style={styles.buttonContainer}>
                    <LinearGradient
                        colors={["#D6B24E", "#9A7B28"]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={styles.gradientContainer}
                    >
                        <TouchableOpacity style={[styles.button, styles.leftButton]}>
                            <Text style={styles.buttonText}>Chat</Text>
                        </TouchableOpacity>

                        <TouchableOpacity style={[styles.button, styles.rightButton]}>
                            <Text style={styles.buttonText}>Book Now</Text>
                        </TouchableOpacity>
                    </LinearGradient>
                </View>
            </ScrollView>

            {/* BOTTOM NAVBAR */}
            <View
                style={{ position: "absolute", left: 0, right: 0, bottom: 12 }}
                onLayout={(e) => setNavHeight(e.nativeEvent.layout.height)}
            >
                <Navbar />
            </View>

        </LinearGradient>
    );
}
const styles = StyleSheet.create({
    buttonContainer: {
        marginTop: 40,
        width: "100%",
        alignItems: "center",
    },
    gradientContainer: {
        flexDirection: "row",
        width: "100%",
        borderRadius: 16,
        overflow: "hidden",
        shadowColor: "#D6B24E",
        shadowOpacity: 0.25,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 4 },
        elevation: 8,
    },
    button: {
        flex: 1,
        paddingVertical: 16,
        alignItems: "center",
        justifyContent: "center",
    },
    leftButton: {
        borderRightWidth: 1,
        borderRightColor: "rgba(0,0,0,0.2)",
    },
    rightButton: {
        borderLeftWidth: 0,
        borderLeftColor: "rgba(255,255,255,0.15)",
    },
    buttonText: {
        color: "#000",
        fontWeight: "bold",
        fontSize: 16,
        letterSpacing: 0.5,
    },
});