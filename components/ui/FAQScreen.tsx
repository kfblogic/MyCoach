import React, { useState, useMemo, useRef, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  Dimensions,
  Linking,
  RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import {
  ChevronDownIcon,
  ChevronUpIcon,
  ChevronRightIcon,
  ChatBubbleLeftRightIcon,
  ArrowLeftIcon,
  MagnifyingGlassIcon,
  PaperAirplaneIcon,
  FireIcon,
  SparklesIcon,
  EnvelopeIcon,
  PhoneIcon,
  CameraIcon,
} from "react-native-heroicons/solid";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import { useFaqRealtime } from "@hooks/useFaqRealtime";
import { useTheme } from "@hooks/useTheme";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

// =========================================================
// MAIN COMPONENT
// =========================================================

interface FAQReusableProps {
  role: "trainer" | "customer";
}

const FAQReusable: React.FC<FAQReusableProps> = ({ role }) => {
  const router = useRouter();
  const { theme, colors } = useTheme();
  const isLight = theme === "light";
  const textClass = isLight ? "text-[#0a0a0a]" : "text-white";
  const subtextClass = isLight ? "text-gray-600" : "text-gray-400";

  // STATE
  const { faqs, categories, trendingFaqs, loading, error, reload } = useFaqRealtime(role);
  const [expanded, setExpanded] = useState<number | null>(null);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [feedback, setFeedback] = useState("");
  const [activeTab, setActiveTab] = useState<"faq" | "contact">("faq");
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await reload();
    } finally {
      setRefreshing(false);
    }
  };

  const CONTACT_ROWS = [
    { key: "email", label: "Email", value: "support@mycoachid.com", Icon: EnvelopeIcon, onPress: () => Linking.openURL("mailto:support@mycoachid.com") },
    { key: "whatsapp", label: "WhatsApp", value: "+62 21 8129 7213", Icon: PhoneIcon, onPress: () => Linking.openURL("https://wa.me/622181297213") },
    { key: "instagram", label: "Instagram", value: "@mycoachid", Icon: CameraIcon, onPress: () => Linking.openURL("https://instagram.com/mycoachid") },
  ];

  // Animations
  const animExpand = useRef(new Animated.Value(0)).current;
  const fadeHero = useRef(new Animated.Value(0)).current;
  const fadeList = useRef(new Animated.Value(0)).current;

  // Animate header + list
  useEffect(() => {
    Animated.sequence([
      Animated.timing(fadeHero, {
        toValue: 1,
        duration: 600,
        easing: Easing.out(Easing.exp),
        useNativeDriver: true,
      }),
      Animated.timing(fadeList, {
        toValue: 1,
        duration: 600,
        easing: Easing.out(Easing.exp),
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  // Smooth expand
  const triggerAnim = (open: boolean) => {
    Animated.timing(animExpand, {
      toValue: open ? 1 : 0,
      duration: 300,
      easing: Easing.ease,
      useNativeDriver: false,
    }).start();
  };

  // FAQ DATA
  const faqList = useMemo(() => {
    return [
      {
        category: "Account",
        q: "How do I edit my personal information?",
        a: "Open Profile → Settings → Personal Info. From there, you can change name, number, gender, weight, height, goals, and privacy settings.",
      },
      {
        category: "Account",
        q: "What if I forget my password?",
        a: "Tap 'Forgot Password' at login. Enter your email and follow the instructions to receive a secure recovery link.",
      },
      {
        category: "Training",
        q: "How do I check my upcoming sessions?",
        a: "Go to Schedule → Calendar. All sessions will appear with time, trainer notes, and program tags.",
      },
      {
        category: "Training",
        q: "Can I request a new training plan?",
        a: "Yes. Visit Training Plans → Request New Plan. Your trainer will design a custom plan for your goals.",
      },
      {
        category: "Technical",
        q: "Why are my videos buffering?",
        a: "The app adjusts video resolution to match your internet speed. Slow or unstable networks may reduce video quality temporarily.",
      },
      {
        category: "Technical",
        q: "Is offline mode available?",
        a: "Yes. Download your workout videos for offline access. They remain available for 7 days.",
      },
      {
        category: "Subscription",
        q: "Can I pause my membership?",
        a: "Memberships can be paused for up to 30 days. Go to Billing → Pause Subscription.",
      },
      {
        category: "Subscription",
        q: "Do you offer refunds?",
        a: "Refunds are available within 24 hours of accidental purchase. Contact support to request one.",
      },
      {
        category: "Support",
        q: "How do I contact customer service?",
        a: "Tap the 'Chat with Support' button to connect instantly with our assistance team.",
      },
      {
        category: "Support",
        q: "Is my chat saved?",
        a: "Chats are automatically deleted after 60 days for privacy unless you manually export them.",
      },
    ];
  }, []);

  // FILTERING
  const visibleFAQ = useMemo(() => {
    const list = faqs ?? [];
    return list.filter((item) => {
      const categoryMatch =
        selectedCategory === "All" || item.category === selectedCategory;
      const searchMatch = item.question
        .toLowerCase()
        .includes(search.toLowerCase());
      return categoryMatch && searchMatch;
    });
  }, [faqs, selectedCategory, search]);

  const toggleExpand = (index: number) => {
    const opening = expanded !== index;
    setExpanded(opening ? index : null);
    triggerAnim(opening);
  };
  return (
    <LinearGradient
      colors={colors.gradient}
      style={{ flex: 1 }}
    >
      <SafeAreaView className="flex-1 ">
        <KeyboardAvoidingView
          className="flex-1"
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: hp("10%") }}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor="#E7CA66" colors={["#E7CA66"]} />}
          >
            <Animated.View
              style={{
                opacity: fadeHero,
                transform: [
                  {
                    translateY: fadeHero.interpolate({
                      inputRange: [0, 1],
                      outputRange: [20, 0],
                    }),
                  },
                ],
              }}
            >
              <View className="px-6 mt-5 mb-3 flex-row items-center">
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => router.back()}
                  className="mr-4 bg-[#E7CA66]/20 rounded-full p-2"
                >
                  <ArrowLeftIcon size={wp("5%")} color="#E7CA66" />
                </TouchableOpacity>

                <View className="ml-4">
                  <Text
                    className="font-extrabold"
                    style={{
                      color: "#E7CA66",
                      fontSize: wp("7.3%"),
                      letterSpacing: 0.5,
                    }}
                  >
                    Help Center
                  </Text>

                  <Text className={`${subtextClass} mt-1`} style={{ fontSize: wp("3.8%") }}>
                    Support for {role === "customer" ? "Customer" : "Trainer"}
                  </Text>
                </View>
              </View>

              <View className="mx-6 mt-4">
                <LinearGradient
                  colors={["#E7CA66", "#C79B44", "#BA8D3A"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={{
                    padding: 4,
                    borderRadius: 20,
                    opacity: 0.85,
                  }}
                >
                  <View className="rounded-2xl px-6 py-5" style={{ backgroundColor: isLight ? "#FFFBEB" : "#000000" }}>
                    <Text
                      className={`${textClass} font-semibold`}
                      style={{ fontSize: wp("5%") }}
                    >
                      What can we help you with?
                    </Text>
                    <Text
                      className={`${subtextClass} mt-2 leading-6 w-[90%]`}
                      style={{ fontSize: wp("3.8%") }}
                    >
                      Browse top questions or search for answers instantly.
                    </Text>
                  </View>
                </LinearGradient>
              </View>
            </Animated.View>

            {/* ======================================================
                PILL TABS: FAQ / Contact Us
              ====================================================== */}
            <View className="flex-row mx-6 mt-6" style={{ gap: 10 }}>
              {(["faq", "contact"] as const).map((t) => {
                const active = activeTab === t;
                return (
                  <TouchableOpacity
                    key={t}
                    onPress={() => setActiveTab(t)}
                    activeOpacity={0.9}
                    style={{
                      paddingHorizontal: 20,
                      paddingVertical: 10,
                      borderRadius: 999,
                      backgroundColor: active ? "#E7CA66" : colors.surface,
                      borderWidth: 1,
                      borderColor: active ? "#E7CA66" : colors.border,
                    }}
                  >
                    <Text style={{ color: active ? "#111" : "#E7CA66", fontWeight: "700", fontSize: wp("3.6%") }}>
                      {t === "faq" ? "FAQ" : "Contact Us"}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {activeTab === "contact" && (
              <View className="mx-6 mt-6" style={{ gap: 12 }}>
                {CONTACT_ROWS.map((row) => (
                  <TouchableOpacity
                    key={row.key}
                    onPress={row.onPress}
                    activeOpacity={0.85}
                    className="flex-row items-center justify-between rounded-2xl px-5 py-4 border"
                    style={{ backgroundColor: colors.surface, borderColor: colors.border }}
                  >
                    <View className="flex-row items-center" style={{ gap: 12 }}>
                      <row.Icon size={22} color="#E7CA66" />
                      <View>
                        <Text className={`${textClass} font-semibold`} style={{ fontSize: wp("3.8%") }}>{row.label}</Text>
                        <Text className={subtextClass} style={{ fontSize: wp("3.3%") }}>{row.value}</Text>
                      </View>
                    </View>
                    <ChevronRightIcon size={18} color="#888" />
                  </TouchableOpacity>
                ))}

                <TouchableOpacity
                  onPress={() => router.push(role === "trainer" ? "/trainer/FAQ/customerservice" : "/customer/FAQ/customerservice")}
                  activeOpacity={0.85}
                  className="flex-row items-center justify-between rounded-2xl px-5 py-4 border"
                  style={{ backgroundColor: colors.surface, borderColor: colors.border }}
                >
                  <View className="flex-row items-center" style={{ gap: 12 }}>
                    <ChatBubbleLeftRightIcon size={22} color="#E7CA66" />
                    <Text className={`${textClass} font-semibold`} style={{ fontSize: wp("3.8%") }}>Chat with Customer Service</Text>
                  </View>
                  <ChevronRightIcon size={18} color="#888" />
                </TouchableOpacity>
              </View>
            )}

            {/* ======================================================
                SEARCH BAR (Glass + Floating)
              ====================================================== */}
            {activeTab === "faq" && (
            <>
            <View className="mx-6 mt-6">
              <LinearGradient
                colors={["#E7CA6630", "#C79B4430", "#BA8D3A20"]}
                style={{
                  borderRadius: 20,
                  padding: 4,
                }}
              >
                <View
                  className="rounded-2xl px-4 py-3 flex-row items-center border"
                  style={{ backgroundColor: colors.input, borderColor: colors.border }}
                >
                  <MagnifyingGlassIcon size={20} color="#C79B44" />
                  <TextInput
                    placeholder="Search for answers..."
                    placeholderTextColor={colors.placeholder}
                    value={search}
                    onChangeText={setSearch}
                    className="ml-3 flex-1"
                    style={{ fontSize: wp("3.8%"), color: colors.text }}
                  />
                </View>
              </LinearGradient>
            </View>

            {/* ======================================================
                CATEGORY SELECTOR (Premium Tags)
              ====================================================== */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="mt-5 pl-6"
            >
              {categories.map((cat, idx) => {
                const active = selectedCategory === cat;

                return (
                  <TouchableOpacity
                    key={idx}
                    onPress={() => setSelectedCategory(cat)}
                    activeOpacity={0.9}
                    style={{
                      width: "auto",
                      paddingHorizontal: 18,
                      marginRight: 12,
                      paddingVertical: 10,
                      borderRadius: 30,
                      backgroundColor: active ? "#E7CA66" : colors.surface,
                      borderWidth: 1,
                      borderColor: active ? "#E7CA66" : colors.border,
                    }}
                  >
                    <Text
                      style={{
                        color: active ? "black" : "#E7CA66",
                        fontWeight: "600",
                        fontSize: wp("3.5%"),
                      }}
                    >
                      {cat}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* ======================================================
                TRENDING SECTION (Luxury Cards)
              ====================================================== */}
            <View className="mt-10 px-6">
              <View className="flex-row items-center mb-4">
                <FireIcon size={20} color="#E7CA66" />
                <Text
                  className="ml-2 text-[#E7CA66] font-semibold"
                  style={{ fontSize: wp("4.5%") }}
                >
                  Trending FAQs
                </Text>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                className="flex-row"
              >
                {(trendingFaqs.length > 0 ? trendingFaqs : faqs).slice(0, 4).map((item, index) => (
                  <LinearGradient
                    key={index}
                    colors={["#E7CA6622", "#C79B4422", "#BA8D3A22"]}
                    style={{
                      marginRight: 16,
                      borderRadius: 20,
                      padding: 1,
                      width: SCREEN_WIDTH * 0.7,
                    }}
                  >
                    <View
                      className="rounded-2xl p-5 border"
                      style={{ backgroundColor: colors.surface, borderColor: colors.border }}
                    >
                      <Text
                        className="text-[#E7CA66] font-semibold mb-2"
                        style={{ fontSize: wp("4%") }}
                      >
                        {item.question}
                      </Text>
                      <Text
                        className={`${subtextClass} leading-6`}
                        style={{ fontSize: wp("3.5%") }}
                      >
                        {item.answer}
                      </Text>
                    </View>
                  </LinearGradient>
                ))}
              </ScrollView>
            </View>

            {/* ======================================================
                FAQ LIST (Ultra Premium Cards)
              ====================================================== */}
            <Animated.View
              style={{
                opacity: fadeList,
                transform: [
                  {
                    translateY: fadeList.interpolate({
                      inputRange: [0, 1],
                      outputRange: [20, 0],
                    }),
                  },
                ],
              }}
            >
              <View className="mt-10 px-6">
                {loading && visibleFAQ.length === 0 && (
                  <Text className="text-gray-400">Loading FAQs...</Text>
                )}
                {error && (
                  <Text className="text-red-400 mb-3">
                    Failed to load FAQs: {error}
                  </Text>
                )}
                {visibleFAQ.map((item, index) => {
                  const active = expanded === index;

                  return (
                    <TouchableOpacity
                      key={index}
                      activeOpacity={0.93}
                      onPress={() => toggleExpand(index)}
                      style={{
                        marginBottom: 20,
                        padding: 0,
                      }}
                    >
                      <LinearGradient
                        colors={["#E7CA6615", "#C79B4415", "#BA8D3A15"]}
                        style={{
                          borderRadius: 22,
                          padding: 2.5,
                        }}
                      >
                        <View
                          className="border rounded-2xl px-5 py-5"
                          style={{ backgroundColor: colors.surface, borderColor: colors.border }}
                        >
                          {/* QUESTION */}
                          <View className="flex-row justify-between items-center">
                            <Text
                              className="text-[#E7CA66] font-semibold w-[80%]"
                              style={{
                                fontSize: wp("4.2%"),
                                lineHeight: wp("6%"),
                              }}
                            >
                              {item.question}
                            </Text>

                            {active ? (
                              <ChevronUpIcon size={24} color="#E7CA66" />
                            ) : (
                              <ChevronDownIcon size={24} color="#E7CA66" />
                            )}
                          </View>

                          {/* ANSWER */}
                          {active && (
                            <Animated.View
                              style={{
                                marginTop: 12,
                                opacity: animExpand,
                                transform: [
                                  {
                                    translateY: animExpand.interpolate({
                                      inputRange: [0, 1],
                                      outputRange: [10, 0],
                                    }),
                                  },
                                ],
                              }}
                            >
                              <Text
                                className={`${subtextClass} leading-7`}
                                style={{
                                  fontSize: wp("3.6%"),
                                }}
                              >
                                {item.answer}
                              </Text>
                            </Animated.View>
                          )}
                          {!loading && visibleFAQ.length === 0 && !error && (
                            <Text className={subtextClass}>
                              No FAQs found for this category or search.
                            </Text>
                          )}
                        </View>
                      </LinearGradient>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </Animated.View>

            {/* ======================================================
                CHAT SUPPORT BUTTON (Glass Premium)
              ====================================================== */}
            <View className="mt-10 mx-6">
              <LinearGradient
                colors={["#E7CA6640", "#C79B4440", "#BA8D3A40"]}
                style={{
                  borderRadius: 40,
                  padding: 1.5,
                }}
              >
                <TouchableOpacity
                  onPress={() => router.push(role === "trainer" ? "/trainer/FAQ/customerservice" : "/customer/FAQ/customerservice")}
                  activeOpacity={0.9}
                  className="rounded-full flex-row items-center justify-center py-4 border"
                  style={{ backgroundColor: colors.surface, borderColor: colors.border }}
                >
                  <ChatBubbleLeftRightIcon size={22} color="#E7CA66" />
                  <Text
                    className="text-[#E7CA66] ml-2 font-semibold"
                    style={{ fontSize: wp("4%") }}
                  >
                    Chat with Customer Service
                  </Text>
                </TouchableOpacity>
              </LinearGradient>
            </View>

            {/* ======================================================
                FEEDBACK SECTION (Luxury Look)
              ====================================================== */}
            <View className="mt-14 mx-6 mb-20">
              <View className="flex-row items-center mb-3">
                <SparklesIcon size={20} color="#E7CA66" />
                <Text
                  className="text-[#E7CA66] ml-2 font-semibold"
                  style={{ fontSize: wp("4.5%") }}
                >
                  App Feedback
                </Text>
              </View>

              <LinearGradient
                colors={["#E7CA6620", "#C79B4420", "#BA8D3A20"]}
                style={{
                  borderRadius: 24,
                  padding: 1.5,
                }}
              >
                <View className="rounded-2xl p-4" style={{ backgroundColor: colors.input }}>
                  <TextInput
                    placeholder="Tell us how we can improve..."
                    placeholderTextColor={colors.placeholder}
                    value={feedback}
                    onChangeText={setFeedback}
                    style={{
                      color: colors.text,
                      minHeight: 130,
                      fontSize: wp("3.8%"),
                      lineHeight: wp("6%"),
                    }}
                    multiline
                  />

                  {/* Character Counter */}
                  <Text
                    className="text-gray-500 text-right mt-2"
                    style={{ fontSize: wp("3.2%") }}
                  >
                    {feedback.length}/300
                  </Text>
                </View>
              </LinearGradient>

              {/* SUBMIT BUTTON */}
              <TouchableOpacity
                disabled={!feedback.trim()}
                onPress={() => {
                  setFeedback("");
                  alert("Thank you for your feedback!");
                }}
                className="mt-4 rounded-full py-3 flex-row justify-center items-center"
                style={{
                  backgroundColor: feedback.trim()
                    ? "#E7CA66"
                    : "#E7CA6640",
                }}
              >
                <PaperAirplaneIcon size={20} color="black" />
                <Text
                  className="text-black ml-2 font-semibold"
                  style={{ fontSize: wp("4%") }}
                >
                  Submit Feedback
                </Text>
              </TouchableOpacity>
            </View>
            </>
            )}

          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
};

export default FAQReusable;
