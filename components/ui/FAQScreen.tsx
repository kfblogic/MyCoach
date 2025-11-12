import React, { useState, useMemo, useRef, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Animated,
  Easing,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import {
  ChevronDownIcon,
  ChevronUpIcon,
  ChatBubbleLeftRightIcon,
  ArrowLeftIcon,
  PaperAirplaneIcon,
  MagnifyingGlassIcon,
} from "react-native-heroicons/solid";
import { useRouter } from "expo-router";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";

interface FAQReusableProps {
  role: "trainer" | "customer";
}

const FAQReusable: React.FC<FAQReusableProps> = ({ role }) => {
  const router = useRouter();
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [feedback, setFeedback] = useState("");
  const scrollRef = useRef<ScrollView>(null);

  // router otomatis
  const backTo = role === "customer" ? "/customer/profile" : "/trainer/profile";
  const targetRoute =
    role === "customer"
      ? "/customer/FAQ/customerservice"
      : "/trainer/FAQ/customerservice";

  // animasi expand
  const expandAnim = useRef(new Animated.Value(0)).current;
  const animateExpand = (toValue: number) => {
    Animated.timing(expandAnim, {
      toValue,
      duration: 300,
      easing: Easing.out(Easing.ease),
      useNativeDriver: false,
    }).start();
  };

  // data FAQ kompleks dan bervariasi
  const faqData = useMemo(() => {
    const baseFAQs = [
      {
        question: "How do I track my progress visually?",
        answer:
          "You can upload before-and-after photos, and the AI progress tracker will visualize your improvements using motion and body metrics over time.",
        type: "card-row",
      },
      {
        question: "Can I share my achievements on social media?",
        answer:
          "Yes! Each milestone includes a 'Share Progress' button that generates a customizable post for Instagram, Threads, or TikTok.",
        type: "list",
      },
      {
        question: "What if I want to pause my membership?",
        answer:
          "You can pause anytime via 'Settings > Subscription'. Your progress and history will remain saved for 30 days.",
        type: "card-col",
      },
      {
        question: "Is chat history saved permanently?",
        answer:
          "No, to ensure privacy, your chat history auto-clears after 60 days. You can export it manually before that period.",
        type: "card-row",
      },
      {
        question: "Can I train offline?",
        answer:
          "Download your training plans and video sessions for offline mode through the 'Downloads' section.",
        type: "list",
      },
      {
        question: "What if my internet is unstable?",
        answer:
          "The system auto-switches to low-bandwidth mode and syncs your data when stable connection returns.",
        type: "card-col",
      },
      {
        question: "Can I connect a smartwatch?",
        answer:
          "Absolutely! Connect any supported smartwatch (Apple, Garmin, Fitbit) via Bluetooth to sync heart rate and calorie data.",
        type: "card-row",
      },
      {
        question: "How do I switch between trainers or customers?",
        answer:
          "Go to 'Connections' → Select Profile → Tap 'Switch'. Your previous chat and history will remain accessible.",
        type: "list",
      },
    ];

    const trainerFAQs = [
      {
        question: "How can I monitor customer consistency?",
        answer:
          "Use the dashboard analytics view — you’ll see attendance rate, session scores, and engagement metrics per client.",
        type: "card-row",
      },
      {
        question: "Can I host live group sessions?",
        answer:
          "Yes, use 'Start Group Live' to launch a private room for multiple customers at once with real-time camera grid view.",
        type: "card-col",
      },
    ];

    const customerFAQs = [
      {
        question: "Can I filter trainers by specialization?",
        answer:
          "Yes. From the search bar, choose filters like 'Yoga', 'Strength', or 'Rehabilitation' to find your perfect trainer.",
        type: "card-row",
      },
      {
        question: "Can I see my upcoming sessions on calendar?",
        answer:
          "Go to 'My Schedule' → toggle to 'Calendar View' for a visual monthly overview with color-coded sessions.",
        type: "list",
      },
    ];

    return role === "trainer"
      ? [...baseFAQs, ...trainerFAQs]
      : [...baseFAQs, ...customerFAQs];
  }, [role]);

  const filteredFAQs = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return faqData;
    return faqData.filter((f) => f.question.toLowerCase().includes(q));
  }, [search, faqData]);

  const toggleExpand = (index: number) => {
    const newValue = expandedIndex === index ? null : index;
    setExpandedIndex(newValue);
    animateExpand(newValue !== null ? 1 : 0);
  };

  return (
    <SafeAreaView className="flex-1 bg-black">
      <LinearGradient
        colors={["#000000", "#141414", "#0A0A0A"]}
        style={{ flex: 1 }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          className="flex-1"
        >
          <ScrollView
            ref={scrollRef}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              padding: wp("5%"),
              paddingBottom: hp("10%"),
            }}
          >
            {/* HEADER */}
            <View className="flex-row items-center mb-6">
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => router.push(backTo)}
                className="mr-4 bg-[#E7CA66]/20 rounded-full p-2"
              >
                <ArrowLeftIcon size={wp("5%")} color="#E7CA66" />
              </TouchableOpacity>
              <View>
                <Text
                  style={{ fontSize: wp("6%") }}
                  className="text-[#E7CA66] font-extrabold"
                >
                  Help Center
                </Text>
                <Text className="text-gray-400 text-sm">
                  For {role === "customer" ? "Customer" : "Trainer"} Assistance
                </Text>
              </View>
            </View>

            {/* SEARCH */}
            <View className="flex-row items-center bg-[#111] border border-[#E7CA66]/20 rounded-full px-4 py-2 mb-6">
              <MagnifyingGlassIcon color="#E7CA66" size={wp("5%")} />
              <TextInput
                placeholder="Search topics..."
                placeholderTextColor="#777"
                value={search}
                onChangeText={setSearch}
                className="flex-1 text-white ml-2 text-sm"
              />
            </View>

            {/* FAQ */}
            {filteredFAQs.map((faq, index) => {
              const isExpanded = expandedIndex === index;
              const isRow = faq.type === "card-row";
              const isCol = faq.type === "card-col";

              return (
                <TouchableOpacity
                  key={index}
                  activeOpacity={0.9}
                  onPress={() => toggleExpand(index)}
                  className={`mb-4 ${
                    isRow
                      ? "flex-row items-center"
                      : isCol
                      ? "flex-col"
                      : "flex-col"
                  } bg-[#111111]/90 border border-[#E7CA66]/20 rounded-2xl p-4`}
                  style={{
                    shadowColor: "#E7CA66",
                    shadowOpacity: 0.1,
                    shadowRadius: 8,
                  }}
                >
                  <View className="flex-1">
                    <Text
                      style={{ fontSize: wp("4.2%") }}
                      className="text-[#E7CA66] font-semibold mb-1"
                    >
                      {faq.question}
                    </Text>

                    {isExpanded && (
                      <Animated.View
                        style={{
                          opacity: expandAnim,
                          transform: [
                            {
                              translateY: expandAnim.interpolate({
                                inputRange: [0, 1],
                                outputRange: [10, 0],
                              }),
                            },
                          ],
                        }}
                      >
                        <Text
                          style={{ fontSize: wp("3.6%") }}
                          className="text-gray-300 leading-6 mt-1"
                        >
                          {faq.answer}
                        </Text>
                      </Animated.View>
                    )}
                  </View>
                  {isExpanded ? (
                    <ChevronUpIcon size={wp("5%")} color="#E7CA66" />
                  ) : (
                    <ChevronDownIcon size={wp("5%")} color="#E7CA66" />
                  )}
                </TouchableOpacity>
              );
            })}

            {/* CHAT BUTTON */}
            <TouchableOpacity
              activeOpacity={0.9}
              onPress={() => router.push(targetRoute)}
              className="mt-8 flex-row justify-center items-center bg-[#E7CA66] py-3 rounded-full"
            >
              <ChatBubbleLeftRightIcon color="black" size={wp("5%")} />
              <Text
                style={{ fontSize: wp("4%") }}
                className="text-black font-semibold ml-2"
              >
                Chat with Customer Service
              </Text>
            </TouchableOpacity>

            {/* FEEDBACK */}
            <View className="mt-10">
              <Text
                style={{ fontSize: wp("4.5%") }}
                className="text-[#E7CA66] font-bold mb-3"
              >
                App Feedback
              </Text>
              <TextInput
                placeholder="Tell us what you think about this app..."
                placeholderTextColor="#777"
                value={feedback}
                onChangeText={setFeedback}
                multiline
                numberOfLines={5}
                className="bg-[#121212] text-white border border-[#E7CA66]/20 rounded-2xl p-4 h-[140px]"
              />
              <TouchableOpacity
                activeOpacity={0.9}
                onPress={() => {
                  if (!feedback.trim()) return;
                  setFeedback("");
                  alert("Thank you! Your feedback has been submitted ❤️");
                }}
                className="bg-[#E7CA66] mt-3 py-3 rounded-2xl flex-row justify-center items-center"
              >
                <PaperAirplaneIcon color="black" size={wp("5%")} />
                <Text
                  style={{ fontSize: wp("4%") }}
                  className="text-black font-semibold ml-2"
                >
                  Submit Feedback
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </LinearGradient>
    </SafeAreaView>
  );
};

export default FAQReusable;
