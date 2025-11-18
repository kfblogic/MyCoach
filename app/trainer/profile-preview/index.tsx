import React from "react";
import { View, Text, ScrollView, Image } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import {
    ArrowLeftIcon,
    StarIcon,
    ChartBarIcon,
    UsersIcon,
    IdentificationIcon,
} from "react-native-heroicons/solid";

import {
    widthPercentageToDP as wp,
    heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import BackHeader from "my-coach/components/ui/BackHeader";

export default function TrainerPreview() {
    const router = useRouter();

    const trainer = {
        name: "John Doe",
        email: "john@example.com",
        phone: "+62 812 3456 7890",
        address: "Jl. Kemang Raya No.12, Jakarta Selatan",
        gender: "Male",
        bio: "Certified Fitness Trainer with 7+ years experience specializing in body transformation, functional movement, and high-performance athletic training.",
        rating: 4.9,
        totalTraining: 128,
        totalClients: 87,
        certificateImages: [
            "https://i.pravatar.cc/150?img=5",
            "https://i.pravatar.cc/150?img=5",
            "https://i.pravatar.cc/150?img=5",
        ],
        categories: ["Strength", "Cardio", "Mobility", "Conditioning"],
        avatar: "https://i.imgur.com/0y8Ftya.jpeg",
    };

    return (
        <LinearGradient
            colors={["#000000", "#1C1B1B", "#0D0D0D"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ flex: 1 }}
        >
            <BackHeader title="Preview Profile" backTo="/trainer" />
            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: hp("5%") }}
                className="px-6"
            >
                {/* HEADER */}

                {/* PROFILE CARD */}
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
                            source={{ uri: trainer?.avatar || "https://i.pravatar.cc/500" }}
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
                            {trainer?.name || "-"}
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
                                {trainer?.gender || "-"}
                            </Text>
                        </View>
                    </View>

                    {/* STATS SECTION */}
                    <View className="flex-row justify-between mt-8 px-3">

                        {/* RATING */}
                        <View className="items-center">
                            <View className="bg-[#d6b25e]/20 w-14 h-14 rounded-2xl items-center justify-center border border-[#d6b25e]/40">
                                <StarIcon color="#d6b25e" size={28} />
                            </View>
                            <Text className="text-white text-xl font-bold mt-2">
                                {trainer?.rating || 0}
                            </Text>
                            <Text className="text-gray-400 text-xs">Rating</Text>
                        </View>

                        {/* TOTAL TRAININGS */}
                        <View className="items-center">
                            <View className="bg-[#d6b25e]/20 w-14 h-14 rounded-2xl items-center justify-center border border-[#d6b25e]/40">
                                <ChartBarIcon color="#d6b25e" size={28} />
                            </View>
                            <Text className="text-white text-xl font-bold mt-2">
                                {trainer?.totalTraining || 0}
                            </Text>
                            <Text className="text-gray-400 text-xs">Trainings</Text>
                        </View>

                        {/* CLIENTS */}
                        <View className="items-center">
                            <View className="bg-[#d6b25e]/20 w-14 h-14 rounded-2xl items-center justify-center border border-[#d6b25e]/40">
                                <UsersIcon color="#d6b25e" size={28} />
                            </View>
                            <Text className="text-white text-xl font-bold mt-2">
                                {trainer?.totalClients || 0}
                            </Text>
                            <Text className="text-gray-400 text-xs">Clients</Text>
                        </View>

                    </View>
                </View>


                {/* ABOUT SECTION */}
                <View
                    style={{ padding: wp("5%"), borderRadius: wp("6%") }}
                    className="bg-white/5 backdrop-blur-2xl mt-6"
                >
                    <Text className="text-[#d6b25e] text-xl font-bold mb-4">
                        About Trainer
                    </Text>

                    <Text className="text-gray-300 mb-2">
                        <Text className="text-[#d6b25e]">Email:</Text> {trainer.email}
                    </Text>
                    <Text className="text-gray-300 mb-2">
                        <Text className="text-[#d6b25e]">Phone:</Text> {trainer.phone}
                    </Text>

                    <Text className="text-gray-300 mb-2">
                        <Text className="text-[#d6b25e]">Address:</Text> {trainer.address}
                    </Text>

                    <Text className="text-gray-300 mb-2">
                        <Text className="text-[#d6b25e]">Gender:</Text> {trainer.gender}
                    </Text>

                    <Text className="text-gray-300 leading-6">
                        <Text className="text-[#d6b25e]">Bio:</Text> {trainer.bio}
                    </Text>
                </View>

                {/* CATEGORIES */}
                <View
                    style={{ padding: wp("5%"), borderRadius: wp("6%") }}
                    className="bg-white/5 backdrop-blur-2xl mt-6"
                >
                    <Text className="text-[#d6b25e] text-xl font-bold mb-3">
                        Expertise Category
                    </Text>

                    <View className="flex-row flex-wrap gap-2">
                        {trainer.categories.map((cat, idx) => (
                            <View
                                key={idx}
                                style={{
                                    paddingVertical: hp("0.7%"),
                                    paddingHorizontal: wp("3%"),
                                }}
                                className="bg-[#1e1e1e] border border-[#d6b25e]/40 rounded-full"
                            >
                                <Text className="text-[#d6b25e] font-semibold">{cat}</Text>
                            </View>
                        ))}
                    </View>
                </View>

                {/* CERTIFICATES */}
                <View
                    style={{
                        padding: wp("5%"),
                        borderRadius: wp("6%"),
                    }}
                    className="bg-white/5 backdrop-blur-2xl mt-6"
                >
                    <Text className="text-[#d6b25e] text-xl font-bold mb-4">
                        Certificates
                    </Text>

                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={{ paddingRight: wp("5%") }}
                    >
                        {trainer.certificateImages.map((img, idx) => (
                            <View key={idx} className="mr-4">
                                <Image
                                    source={{ uri: img }}
                                    style={{
                                        width: wp("70%"),
                                        height: hp("22%"),
                                        borderRadius: wp("4%"),
                                    }}
                                    className="border border-[#2a2a2a] shadow-xl shadow-black/70"
                                />
                            </View>
                        ))}
                    </ScrollView>
                </View>
            </ScrollView>
        </LinearGradient>
    );
}
