import React, { useState } from "react";
import { View, Text, Image, ScrollView, TouchableOpacity } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { ArrowLeftIcon, ChatBubbleOvalLeftEllipsisIcon, StarIcon } from "react-native-heroicons/solid";
import { Navbar } from "../../../components/Navbar";
import { router, useLocalSearchParams } from "expo-router";
export default function ListCoach() {
    const { category } = useLocalSearchParams();
    const [navHeight, setNavHeight] = useState(0);
    const coaches = [
        {
            id: 1,
            name: "Andry Williams",
            category: "Fitness Coaching",
            rating: 4.8,
            price: "Rp. 350.000 / Session",
            image:
                "https://images.unsplash.com/photo-1598970434795-0c54fe7c0648?w=500&q=80",
        },
        {
            id: 2,
            name: "Sarah Johnson",
            category: "Yoga Instructor",
            rating: 4.9,
            price: "Rp. 320.000 / Session",
            image:
                "https://images.unsplash.com/photo-1605296867304-46d5465a13f1?w=500&q=80",
        },
        {
            id: 3,
            name: "Michael Adams",
            category: "Bodybuilding Coach",
            rating: 4.7,
            price: "Rp. 400.000 / Session",
            image:
                "https://images.unsplash.com/photo-1599058917212-d750089bc07e?w=500&q=80",
        },
        {
            id: 4,
            name: "Jessica Brown",
            category: "Cardio Trainer",
            rating: 4.8,
            price: "Rp. 350.000 / Session",
            image:
                "https://images.unsplash.com/photo-1599058917212-d750089bc07e?w=500&q=80",
        },
        {
            id: 5,
            name: "Michael Adams",
            category: "Bodybuilding Coach",
            rating: 4.7,
            price: "Rp. 400.000 / Session",
            image:
                "https://images.unsplash.com/photo-1599058917212-d750089bc07e?w=500&q=80",
        },
        {
            id: 6,
            name: "Jessica Brown",
            category: "Cardio Trainer",
            rating: 4.8,
            price: "Rp. 350.000 / Session",
            image:
                "https://images.unsplash.com/photo-1599058917212-d750089bc07e?w=500&q=80",
        },
        {
            id: 7,
            name: "Michael Adams",
            category: "Bodybuilding Coach",
            rating: 4.7,
            price: "Rp. 400.000 / Session",
            image:
                "https://images.unsplash.com/photo-1599058917212-d750089bc07e?w=500&q=80",
        },
        {
            id: 8,
            name: "Jessica Brown",
            category: "Cardio Trainer",
            rating: 4.8,
            price: "Rp. 350.000 / Session",
            image:
                "https://images.unsplash.com/photo-1599058917212-d750089bc07e?w=500&q=80",
        },
    ];
    const filteredCoaches = category
        ? coaches.filter((c) => c.category === category)
        : coaches;
    return (
        <LinearGradient
            colors={["#000000", "#1C1B1B", "#0D0D0D"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ flex: 1 }} // LinearGradient non-host → style
        >
            <View className="flex-1 px-4 pt-32">
                <View className="absolute top-0 left-0 right-0 flex-row justify-between items-center px-6 pt-16 z-10">
                    <TouchableOpacity
                        activeOpacity={0.8}
                        className="bg-[#2B2518]/80 p-2.5 rounded-full border border-[#D6B24E]/30"
                        onPress={() => router.push("/customer")}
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
                <Text className="text-white text-xl font-semibold mb-5 tracking-wide">
                    {category ? `Coach ${category}` : "All Coaches"}
                </Text>

                <ScrollView showsVerticalScrollIndicator={false}>
                    {coaches.map((coach) => (
                        <View
                            key={coach.id}
                            className="flex-row items-center bg-[#1C1C1E] rounded-3xl mb-5 p-4 shadow-lg"
                        >
                            <Image
                                source={{ uri: coach.image }}
                                className="w-20 h-20 rounded-full mr-4"
                                resizeMode="cover"
                            />
                            <View className="flex-1">
                                <Text className="text-white text-base font-semibold">
                                    {coach.name}
                                </Text>
                                <Text className="text-gray-400 text-sm">{coach.category}</Text>
                                <View className="flex-row items-center mt-1">
                                    <StarIcon color="#FFD700" size={18} />
                                    <Text className="text-gray-300 ml-1">{coach.rating}</Text>
                                </View>
                                <Text className="text-white text-sm mt-1">{coach.price}</Text>
                            </View>
                            <LinearGradient
                                colors={["#E7CA66", "#C79B44", "#BA8D3A"]}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 1 }}
                                className="px-6 py-3 rounded-4xl flex-row justify-center items-center"
                            >
                                <TouchableOpacity
                                    activeOpacity={0.85}
                                    onPress={() => router.push("/customer/coach/detail")}
                                    className="rounded-3xl shadow-lg p-[1.5]"
                                    style={{
                                        shadowColor: "#C79A27",
                                        shadowOffset: { width: 0, height: 6 },
                                        shadowOpacity: 0.4,
                                        shadowRadius: 8,
                                        elevation: 6,
                                    }}
                                >
                                    <Text className="text-black font-semibold text-base tracking-wide">
                                        Book Now
                                    </Text>
                                </TouchableOpacity>
                            </LinearGradient>
                        </View>
                    ))}
                </ScrollView>

                <View
                    style={{ position: "absolute", left: 0, right: 0, bottom: 12 }}
                    onLayout={(e) => setNavHeight(e.nativeEvent.layout.height)}
                >
                    <Navbar />
                </View>
            </View>
        </LinearGradient>
    );
}
