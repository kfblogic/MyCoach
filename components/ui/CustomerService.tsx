import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Image,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { C } from "@components/auth/AuthTokens";
import {
  UserFigmaIcon as UserIcon,
  ChatIcon as CpuChipIcon,
  ChatIcon as ChatBubbleLeftRightIcon,
  SendIcon as PaperAirplaneIcon,
  PhotoIcon,
  LocationIcon as MapPinIcon,
  BackIconFigma as ArrowLeftIcon,
} from "@lib/icons";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import { useTheme } from "@hooks/useTheme";

interface CustomerServiceProps {
  role: "trainer" | "customer";
}

interface ChatMessage {
  id: string;
  sender: "user" | "bot" | "cs";
  text?: string;
  image?: string;
  location?: string;
}

const CustomerServiceReusable: React.FC<CustomerServiceProps> = ({ role }) => {
  const router = useRouter();
  const { theme, colors } = useTheme();
  const isLight = theme === "light";
  const textClass = isLight ? "text-[#0a0a0a]" : "text-white";
  const subtextClass = isLight ? "text-gray-600" : "text-gray-400";
  const [chatMode, setChatMode] = useState<
    "select" | "bot" | "human" | "human-chat"
  >("select");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const insets = useSafeAreaInsets();

  // Template pertanyaan berdasarkan role
  const questionTemplates =
    role === "trainer"
      ? [
          "How can I view my customer's progress?",
          "How do I mark a session as completed?",
          "How do I edit my training notes?",
          "What should I do if the customer is absent?",
        ]
      : [
          "How do I book a training session?",
          "How do I cancel a session?",
          "How can I choose a trainer?",
          "How do I leave feedback?",
        ];

  // Jawaban bot
  const botResponses: Record<string, string[]> = {
    "how can i view my customer's progress?": [
      "You can view progress in the 'Progress Tracker' menu.",
      "Tap the customer's name to see detailed progress and performance charts.",
    ],
    "how do i mark a session as completed?": [
      "Open the session detail page.",
      "Tap 'Finish Training' and confirm to mark it as completed.",
    ],
    "how do i edit my training notes?": [
      "Open the completed training session.",
      "Scroll down and tap 'Edit Notes'.",
    ],
    "what should i do if the customer is absent?": [
      "Wait for 15 minutes.",
      "Then mark the session as 'No Show' to record it automatically.",
    ],
    "how do i book a training session?": [
      "Go to the 'Open to Work Trainer' page.",
      "Select a category and tap 'Book Now'.",
    ],
    "how do i cancel a session?": [
      "Go to 'My Sessions'.",
      "Select your session and tap 'Cancel Session'.",
    ],
    "how can i choose a trainer?": [
      "You can browse available trainers and pick one that matches your needs.",
    ],
    "how do i leave feedback?": [
      "Open the 'Feedback' page and fill out your rating and comment.",
    ],
  };

  // ====== Kirim pesan ke bot ======
  const sendMessage = (text: string) => {
    if (!text.trim()) return;
    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      sender: "user",
      text,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsTyping(true);

    setTimeout(() => {
      const lower = text.trim().toLowerCase();
      const replies = botResponses[lower];
      if (replies) {
        replies.forEach((r, i) =>
          setTimeout(() => {
            setMessages((prev) => [
              ...prev,
              { id: Date.now().toString() + i, sender: "bot", text: r },
            ]);
            if (i === replies.length - 1) setIsTyping(false);
          }, 1000 * (i + 1))
        );
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: Date.now().toString(),
            sender: "bot",
            text:
              "Sorry, I don’t quite understand that. Please contact our customer service for direct assistance.",
          },
        ]);
        setIsTyping(false);
      }
    }, 800);
  };

  // ====== Upload gambar ======
  const sendImage = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.7,
    });
    if (!res.canceled) {
      const newMsg: ChatMessage = {
        id: Date.now().toString(),
        sender: "user",
        image: res.assets[0].uri,
      };
      setMessages((prev) => [...prev, newMsg]);
    }
  };

  // ====== Kirim lokasi ======
  const sendLocation = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") {
      alert("Location permission denied.");
      return;
    }
    const loc = await Location.getCurrentPositionAsync({});
    const coords = `Lat: ${loc.coords.latitude.toFixed(
      3
    )}, Lon: ${loc.coords.longitude.toFixed(3)}`;
    const newMsg: ChatMessage = {
      id: Date.now().toString(),
      sender: "user",
      location: coords,
    };
    setMessages((prev) => [...prev, newMsg]);
  };

  // Scroll otomatis
  useEffect(() => {
    scrollRef.current?.scrollToEnd({ animated: true });
  }, [messages, isTyping]);

  // Delay masuk ke human chat
  useEffect(() => {
    if (chatMode === "human") {
      const timer = setTimeout(() => setChatMode("human-chat"), 5000);
      return () => clearTimeout(timer);
    }
  }, [chatMode]);

  // ====== UI ======
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={{ flex: 1, backgroundColor: colors.bg }}
    >
      <SafeAreaView edges={["top"]} style={{ flex: 1 }}>
        <LinearGradient colors={[C.bg, C.bg]} style={{ flex: 1 }}>
          {/* ================= SELECT MODE ================= */}
          {chatMode === "select" && (
            <View className="flex-1 justify-center items-center px-8">
              {/* Back Button */}
              <TouchableOpacity
                onPress={() =>
                  router.push(
                    role === "trainer" ? "/trainer/FAQ" : "/customer/FAQ"
                  )
                }
                className="absolute top-5 left-5 border rounded-full p-2"
                style={{ backgroundColor: colors.iconSurface, borderColor: colors.border }}
              >
                <ArrowLeftIcon color="#E7CA66" size={wp("6%")} />
              </TouchableOpacity>

              <ChatBubbleLeftRightIcon color="#E7CA66" size={wp("15%")} />
              <Text
                style={{ fontSize: wp("5%") }}
                className="text-[#E7CA66] font-bold mt-5 text-center"
              >
                Choose Support Method
              </Text>
              <Text className={`${subtextClass} mt-2 text-center`}>
                Would you like to talk to our Bot or Customer Service?
              </Text>

              <TouchableOpacity
                onPress={() => setChatMode("bot")}
                activeOpacity={0.9}
                className="bg-[#E7CA66] mt-6 w-full py-3 rounded-xl"
              >
                <Text className="text-black text-center font-semibold text-base">
                  Chat with Bot
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setChatMode("human")}
                activeOpacity={0.9}
                className="border border-[#E7CA66]/60 mt-3 w-full py-3 rounded-xl"
              >
                <Text className="text-[#E7CA66] text-center font-semibold text-base">
                  Chat with Customer Service
                </Text>
              </TouchableOpacity>
            </View>
          )}


          {/* ================== BOT CHAT ================== */}
          {chatMode === "bot" && (
            <View className="flex-1">
              {/* HEADER */}
              <View
                className="flex-row items-center justify-between px-5 py-4 border-b"
                style={{ backgroundColor: colors.surface, borderColor: colors.border }}
              >
                <View className="flex-row items-center space-x-3">
                  <CpuChipIcon color="#E7CA66" size={wp("6%")} />
                  <Text className="text-[#E7CA66] font-bold text-lg">
                    Smart Assistant Bot
                  </Text>
                </View>
                <TouchableOpacity onPress={() => setChatMode("select")}>
                  <Text className={`${subtextClass} text-sm`}>Back</Text>
                </TouchableOpacity>
              </View>

              {/* MESSAGES */}
              <ScrollView
                ref={scrollRef}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{
                  paddingBottom: hp("2%"),
                  paddingHorizontal: wp("4%"),
                }}
              >
                {/* Template always visible */}
                <View className="mt-3">
                  <Text className={`${subtextClass} mb-2 font-semibold`}>
                    Quick Questions:
                  </Text>
                  <View className="flex-wrap flex-row justify-between">
                    {questionTemplates.map((q, i) => (
                      <TouchableOpacity
                        key={i}
                        onPress={() => sendMessage(q)}
                        activeOpacity={0.8}
                        className="border rounded-xl px-4 py-2 mb-2 w-[48%]"
                        style={{ backgroundColor: colors.surface, borderColor: colors.border }}
                      >
                        <Text
                          style={{ fontSize: wp("3.2%") }}
                          className="text-[#E7CA66] text-center"
                        >
                          {q}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>

                {/* Chat history */}
                {messages.map((msg) => (
                  <View
                    key={msg.id}
                    className={`my-2 flex-row ${
                      msg.sender === "user" ? "justify-end" : "justify-start"
                    }`}
                  >
                    {msg.image ? (
                      <Image
                        source={{ uri: msg.image }}
                        style={{
                          width: wp("45%"),
                          height: wp("45%"),
                          borderRadius: 12,
                        }}
                      />
                    ) : msg.location ? (
                      <View className="bg-[#E7CA66] rounded-xl p-3 max-w-[80%]">
                        <Text className="text-black font-semibold">
                          📍 {msg.location}
                        </Text>
                      </View>
                    ) : (
                      <View
                        className={`rounded-2xl p-3 max-w-[80%] ${
                          msg.sender === "user"
                            ? "bg-[#E7CA66]"
                            : ""
                        }`}
                        style={
                          msg.sender === "user"
                            ? undefined
                            : { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }
                        }
                      >
                        <Text
                          className={`${
                            msg.sender === "user"
                              ? "text-black"
                              : textClass
                          }`}
                        >
                          {msg.text}
                        </Text>
                      </View>
                    )}
                  </View>
                ))}

                {isTyping && (
                  <View className="mt-2">
                    <ActivityIndicator color="#E7CA66" size="small" />
                  </View>
                )}
              </ScrollView>

              {/* INPUT */}
              <View
                style={{ paddingBottom: Math.max(insets.bottom, 12), backgroundColor: colors.surface, borderColor: colors.border }}
                className="border-t px-4 pt-3 flex-row items-center"
              >
                <TouchableOpacity onPress={sendImage} className="mr-3">
                  <PhotoIcon color="#E7CA66" size={wp("6%")} />
                </TouchableOpacity>
                <TouchableOpacity onPress={sendLocation} className="mr-3">
                  <MapPinIcon color="#E7CA66" size={wp("6%")} />
                </TouchableOpacity>
                <TextInput
                  placeholder="Type a message..."
                  placeholderTextColor={colors.placeholder}
                  value={input}
                  onChangeText={setInput}
                  className="flex-1 rounded-full px-4 py-2 border"
                  style={{ backgroundColor: colors.input, borderColor: colors.border, color: colors.text }}
                />
                <TouchableOpacity
                  onPress={() => sendMessage(input)}
                  className="ml-3 bg-[#E7CA66] p-2.5 rounded-full"
                >
                  <PaperAirplaneIcon color="black" size={wp("5%")} />
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* ================== WAITING ================== */}
          {chatMode === "human" && (
            <View className="flex-1 justify-center items-center px-6">
              <ActivityIndicator size="large" color="#E7CA66" />
              <Text className="text-[#E7CA66] font-bold mt-4 text-lg">
                Connecting to Customer Service...
              </Text>
              <Text className={`${subtextClass} text-center mt-2`}>
                Please wait a moment, you are currently in the queue.
              </Text>
            </View>
          )}

          {/* ================== HUMAN CHAT ================== */}
          {chatMode === "human-chat" && (
            <View className="flex-1">
              <View
                className="flex-row items-center justify-between px-5 py-4 border-b"
                style={{ backgroundColor: colors.surface, borderColor: colors.border }}
              >
                <View className="flex-row items-center space-x-3">
                  <UserIcon color="#E7CA66" size={wp("6%")} />
                  <Text className="text-[#E7CA66] font-bold text-lg">
                    Customer Service Online
                  </Text>
                </View>
                <TouchableOpacity onPress={() => setChatMode("select")}>
                  <ArrowLeftIcon color="#E7CA66" size={wp("6%")} />
                </TouchableOpacity>
              </View>

              <ScrollView
                ref={scrollRef}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{
                  paddingBottom: hp("2%"),
                  paddingHorizontal: wp("4%"),
                }}
              >
                {messages.map((msg) => (
                  <View
                    key={msg.id}
                    className={`my-2 flex-row ${
                      msg.sender === "user" ? "justify-end" : "justify-start"
                    }`}
                  >
                    <View
                      className={`rounded-2xl p-3 max-w-[80%] ${
                        msg.sender === "user"
                          ? "bg-[#E7CA66]"
                          : ""
                      }`}
                      style={
                        msg.sender === "user"
                          ? undefined
                          : { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }
                      }
                    >
                      <Text
                        className={`${
                          msg.sender === "user"
                            ? "text-black"
                            : textClass
                        }`}
                      >
                        {msg.text}
                      </Text>
                    </View>
                  </View>
                ))}
              </ScrollView>

              <View
                style={{ paddingBottom: Math.max(insets.bottom, 12), backgroundColor: colors.surface, borderColor: colors.border }}
                className="border-t px-4 pt-3 flex-row items-center"
              >
                <TouchableOpacity onPress={sendImage} className="mr-3">
                  <PhotoIcon color="#E7CA66" size={wp("6%")} />
                </TouchableOpacity>
                <TouchableOpacity onPress={sendLocation} className="mr-3">
                  <MapPinIcon color="#E7CA66" size={wp("6%")} />
                </TouchableOpacity>
                <TextInput
                  placeholder="Type a message..."
                  placeholderTextColor={colors.placeholder}
                  value={input}
                  onChangeText={setInput}
                  className="flex-1 rounded-full px-4 py-2 border"
                  style={{ backgroundColor: colors.input, borderColor: colors.border, color: colors.text }}
                />
                <TouchableOpacity
                  onPress={() =>
                    setMessages((prev) => [
                      ...prev,
                      { id: Date.now().toString(), sender: "user", text: input },
                      {
                        id: Date.now().toString() + "cs",
                        sender: "cs",
                        text:
                          "Thank you for contacting us. How can we help you today?",
                      },
                    ])
                  }
                  className="ml-3 bg-[#E7CA66] p-2.5 rounded-full"
                >
                  <PaperAirplaneIcon color="black" size={wp("5%")} />
                </TouchableOpacity>
              </View>
            </View>
          )}
        </LinearGradient>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
};

export default CustomerServiceReusable;
