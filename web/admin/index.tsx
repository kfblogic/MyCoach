import React, { useState, useRef, useEffect } from "react";
import {
    View,
    Text,
    ScrollView,
    TouchableOpacity,
    Image,
    TextInput,
    Dimensions,
    Animated,
    Pressable,
    useWindowDimensions,
} from "react-native";
import {
    ChartBarIcon,
    UserGroupIcon,
    CurrencyDollarIcon,
    BellIcon,
    MagnifyingGlassIcon,
    ClipboardDocumentIcon,
    SparklesIcon,
    Bars3Icon,
    XMarkIcon,
} from "react-native-heroicons/outline";
import { BarChart, PieChart } from "react-native-chart-kit";
import { LinearGradient } from "expo-linear-gradient";
import AdminSidebar from "my-coach/web/components/ui/AdminSidebar";

const screenWidth = Dimensions.get("window").width;

export default function DashboardScreen() {
    const [isSidebarOpen, setIsSidebarOpen] = useState(screenWidth > 1024);
    const sidebarAnim = useRef(new Animated.Value(isSidebarOpen ? 1 : 0)).current;

    useEffect(() => {
        Animated.timing(sidebarAnim, {
            toValue: isSidebarOpen ? 1 : 0,
            duration: 300,
            useNativeDriver: false,
        }).start();
    }, [isSidebarOpen]);

    const sidebarWidth = sidebarAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [0, 260], // width sidebar
    });

    const contentMargin = sidebarAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [0, 260],
    });

    const barData = {
        labels: ["Jan", "Feb", "Mar", "Apr", "May", "Jun"],
        datasets: [{ data: [22, 30, 27, 35, 40, 45] }],
    };

    const pieData = [
        {
            name: "Online",
            population: 58,
            color: "#E7CA66",
            legendFontColor: "#ccc",
            legendFontSize: 12,
        },
        {
            name: "Offline",
            population: 32,
            color: "#C79B44",
            legendFontColor: "#ccc",
            legendFontSize: 12,
        },
        {
            name: "Hybrid",
            population: 10,
            color: "#B8860B",
            legendFontColor: "#ccc",
            legendFontSize: 12,
        },
    ];

    const chartConfig = {
        backgroundGradientFrom: "#0D0D0D",
        backgroundGradientTo: "#0D0D0D",
        color: (opacity = 1) => `rgba(231, 202, 102, ${opacity})`,
        labelColor: (opacity = 1) => `rgba(255, 255, 255, ${opacity})`,
        barPercentage: 0.6,
        fillShadowGradientOpacity: 1,
    };
    const { width } = useWindowDimensions();
    const fadeAnim = useRef(new Animated.Value(0)).current;
    const scaleAnim = useRef(new Animated.Value(0.95)).current;

    // Animasi muncul
    useEffect(() => {
        Animated.parallel([
            Animated.timing(fadeAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
            Animated.spring(scaleAnim, { toValue: 1, friction: 6, useNativeDriver: true }),
        ]).start();
    }, []);

    // Hitung lebar chart otomatis
    const chartWidth = Math.max(width * 0.85, barData.labels.length * 70);
    return (
        <LinearGradient
            colors={["#000000", "#1A1A1A", "#0D0D0D"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ flex: 1 }}
        >
            <View className="flex-1 flex-row relative">
                {/* Sidebar Animated */}
                <Animated.View
                    style={{
                        width: sidebarWidth,
                        overflow: "hidden",
                        borderRightWidth: isSidebarOpen ? 1 : 0,
                        borderColor: "#2A2A2A",
                    }}
                >
                    <AdminSidebar isOpen={isSidebarOpen} />
                </Animated.View>


                {/* Main Content */}
                <Animated.View
                    style={{
                        flex: 1,
                        marginLeft: contentMargin.interpolate({
                            inputRange: [0, 260],
                            outputRange: [0, 0], // tetap 0 agar scroll tetap penuh
                        }),
                    }}
                >
                    <ScrollView className="px-6 py-5">
                        {/* Header */}
                        <View className="flex-row items-center justify-between mb-6">
                            {/* Toggle Button */}
                            <Pressable
                                onPress={() => setIsSidebarOpen(!isSidebarOpen)}
                                className="bg-[#E7CA66]/10 p-3 rounded-xl mr-3"
                            >
                                {isSidebarOpen ? (
                                    <XMarkIcon color="#E7CA66" size={20} />
                                ) : (
                                    <Bars3Icon color="#E7CA66" size={20} />
                                )}
                            </Pressable>

                            {/* Search */}
                            <View className="flex-row items-center bg-[#1C1B1B] rounded-xl px-3 py-2 flex-1 mr-6">
                                <MagnifyingGlassIcon color="#E7CA66" size={18} />
                                <TextInput
                                    placeholder="Search reports, trainers, analytics..."
                                    placeholderTextColor="#777"
                                    className="ml-2 text-white flex-1"
                                />
                            </View>

                            <View className="flex-row items-center space-x-4">
                                <TouchableOpacity className="bg-[#E7CA66]/10 p-2 rounded-xl">
                                    <BellIcon color="#E7CA66" size={20} />
                                </TouchableOpacity>
                                <Image
                                    source={{ uri: "https://i.pravatar.cc/150?img=5" }}
                                    className="w-10 h-10 rounded-full border border-[#E7CA66]"
                                />
                            </View>
                        </View>

                        {/* Page Title */}
                        <View className="mb-6">
                            <Text className="text-[#E7CA66] text-3xl md:text-4xl font-extrabold mb-1">
                                Admin Dashboard
                            </Text>
                            <Text className="text-gray-400 text-sm">
                                Analytics overview of trainers, clients, and revenue streams.
                            </Text>
                        </View>

                        {/* Summary Cards */}
                        <View className="flex-row flex-wrap justify-between mb-6">
                            {[
                                {
                                    icon: CurrencyDollarIcon,
                                    title: "Total Revenue",
                                    value: "$82,467",
                                    subtitle: "+15% from last month",
                                },
                                {
                                    icon: UserGroupIcon,
                                    title: "Active Clients",
                                    value: "1,246",
                                    subtitle: "+42 joined this week",
                                },
                                {
                                    icon: ChartBarIcon,
                                    title: "Trainer Performance",
                                    value: "94%",
                                    subtitle: "↑ Strong engagement",
                                },
                                {
                                    icon: ClipboardDocumentIcon,
                                    title: "Pending Tasks",
                                    value: "23",
                                    subtitle: "4 overdue items",
                                },
                            ].map((item, i) => (
                                <View
                                    key={i}
                                    className="bg-[#1C1B1B] w-[48%] sm:w-[47%] md:w-[48%] lg:w-[23%] rounded-2xl p-5 mb-4 border border-[#2A2A2A]"
                                >
                                    <View className="flex-row justify-between items-center">
                                        <item.icon color="#E7CA66" size={26} />
                                        <SparklesIcon color="#E7CA66" size={18} />
                                    </View>
                                    <Text className="text-white text-base font-semibold mt-2">
                                        {item.title}
                                    </Text>
                                    <Text className="text-[#E7CA66] text-2xl font-bold mt-1">
                                        {item.value}
                                    </Text>
                                    <Text className="text-gray-400 text-xs mt-1">
                                        {item.subtitle}
                                    </Text>
                                </View>
                            ))}
                        </View>

                        <View className="flex-row flex-wrap justify-between mb-6">
                            {/* 🟡 Pie Chart Card */}
                            <Animated.View
                                style={{
                                    opacity: fadeAnim,
                                    transform: [{ scale: scaleAnim }],
                                    flexBasis: screenWidth < 768 ? "100%" : "48%",
                                }}
                            >
                                <View className="bg-[#1C1B1B] rounded-2xl p-5 border border-[#2A2A2A] mb-4 shadow-lg shadow-black/30">
                                    <Text className="text-[#E7CA66] font-semibold mb-4 text-lg">
                                        Revenue Distribution
                                    </Text>

                                    <PieChart
                                        data={pieData}
                                        width={chartWidth}
                                        height={screenWidth < 400 ? 100 : 240}
                                        chartConfig={chartConfig}
                                        accessor="population"
                                        backgroundColor="transparent"
                                        paddingLeft="15"
                                        absolute
                                    />

                                    <Text className="text-gray-400 text-center text-xs mt-3">
                                        Showing percentage distribution by category
                                    </Text>
                                </View>
                            </Animated.View>

                            {/* 📊 Bar Chart Card */}
                            <Animated.View
                                style={{
                                    opacity: fadeAnim,
                                    transform: [{ scale: scaleAnim }],
                                    flexBasis: screenWidth < 768 ? "100%" : "48%",
                                }}
                            >
                                <View className="bg-[#1C1B1B] rounded-2xl p-5 border border-[#2A2A2A] mb-4 shadow-lg shadow-black/30">
                                    <Text className="text-[#E7CA66] font-semibold mb-3 text-lg">
                                        Monthly Revenue Growth
                                    </Text>

                                    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                                        <BarChart
                                            data={barData}
                                            width={Math.max(chartWidth, 500)}
                                            height={250}
                                            yAxisLabel="$"
                                            yAxisSuffix="k"
                                            fromZero
                                            showValuesOnTopOfBars
                                            withInnerLines
                                            chartConfig={{
                                                ...chartConfig,
                                                barPercentage: 0.6,
                                                fillShadowGradient: "#E7CA66",
                                                fillShadowGradientOpacity: 0.9,
                                                propsForBackgroundLines: {
                                                    strokeDasharray: "",
                                                    stroke: "#2A2A2A",
                                                },
                                            }}
                                            style={{
                                                borderRadius: 16,
                                                marginRight: 10,
                                            }}
                                        />
                                    </ScrollView>

                                    <Text className="text-gray-400 text-center text-xs mt-3">
                                        Monthly revenue trend visualization
                                    </Text>
                                </View>
                            </Animated.View>
                        </View>

                        {/* Trainers Table */}
                        <View className="bg-[#1C1B1B] rounded-2xl p-5 border border-[#2A2A2A] mb-8">
                            <Text className="text-[#E7CA66] text-lg font-semibold mb-4">
                                Top Performing Trainers
                            </Text>
                            {[
                                { name: "Renee Winters", clients: 28, rating: "4.9★", status: "Active" },
                                { name: "Liam Chen", clients: 25, rating: "4.8★", status: "On Leave" },
                                { name: "Mika Tan", clients: 24, rating: "4.7★", status: "Active" },
                                { name: "Jude Park", clients: 21, rating: "4.6★", status: "Active" },
                            ].map((t, i) => (
                                <View
                                    key={i}
                                    className="flex-row justify-between items-center py-3 border-b border-[#2A2A2A]"
                                >
                                    <View className="flex-row items-center space-x-3">
                                        <Image
                                            source={{ uri: `https://i.pravatar.cc/150?img=${i + 6}` }}
                                            className="w-8 h-8 rounded-full"
                                        />
                                        <Text className="text-white font-semibold">{t.name}</Text>
                                    </View>
                                    <Text className="text-gray-300 text-sm">{t.clients} Clients</Text>
                                    <Text className="text-[#E7CA66] text-sm">{t.rating}</Text>
                                    <Text
                                        className={`text-sm font-semibold ${t.status === "Active" ? "text-green-400" : "text-yellow-500"
                                            }`}
                                    >
                                        {t.status}
                                    </Text>
                                </View>
                            ))}
                        </View>

                        {/* Footer */}
                        <View className="items-center mb-4">
                            <Text className="text-gray-500 text-xs">
                                © 2025 MyCoach Admin Panel. All Rights Reserved.
                            </Text>
                        </View>
                    </ScrollView>
                </Animated.View>
            </View>
        </LinearGradient>
    );
}
