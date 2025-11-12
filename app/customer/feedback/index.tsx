import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { StarIcon, CheckCircleIcon } from "react-native-heroicons/solid";
import Animated, {
  FadeIn,
  FadeOut,
  ZoomIn,
  ZoomOut,
} from "react-native-reanimated";
import { widthPercentageToDP as wp } from "react-native-responsive-screen";
import { useRouter } from "expo-router";

const FeedbackScreen: React.FC<{ onCloseModal?: () => void }> = ({
  onCloseModal,
}) => {
  const [trainerRating, setTrainerRating] = useState(0);
  const [trainerFeedback, setTrainerFeedback] = useState("");
  const [appRating, setAppRating] = useState(0);
  const [appFeedback, setAppFeedback] = useState("");
  const [showSuccess, setShowSuccess] = useState(false);

  const router = useRouter();

  const trainingDetails = {
    category: "Strength & Conditioning",
    coach: "Coach Riko",
    session: "3 of 6",
    time: "10:00 - 11:00 AM",
    trainer: "FitLife Academy",
  };

  // Load draft feedback if any
  useEffect(() => {
    (async () => {
      const saved = await AsyncStorage.getItem("feedback_draft");
      if (saved) {
        const parsed = JSON.parse(saved);
        setTrainerRating(parsed.trainerRating || 0);
        setTrainerFeedback(parsed.trainerFeedback || "");
        setAppRating(parsed.appRating || 0);
        setAppFeedback(parsed.appFeedback || "");
      }
    })();
  }, []);

  // Auto save draft to local storage
  useEffect(() => {
    const data = { trainerRating, trainerFeedback, appRating, appFeedback };
    AsyncStorage.setItem("feedback_draft", JSON.stringify(data));
  }, [trainerRating, trainerFeedback, appRating, appFeedback]);

  const handleSubmit = async () => {
    if (
      !trainerRating ||
      !trainerFeedback.trim() ||
      !appRating ||
      !appFeedback.trim()
    ) {
      Alert.alert("Incomplete", "Please fill out all fields before submitting.");
      return;
    }

    await AsyncStorage.removeItem("feedback_draft");
    setShowSuccess(true);

    setTimeout(() => {
      setShowSuccess(false);
      onCloseModal?.();
      router.push("/customer");
    }, 2000);
  };

  const RatingStars = ({
    rating,
    setRating,
  }: {
    rating: number;
    setRating: (n: number) => void;
  }) => (
    <View className="flex-row items-center justify-center my-3">
      {[1, 2, 3, 4, 5].map((n) => (
        <TouchableOpacity key={n} onPress={() => setRating(n)} activeOpacity={0.8}>
          <StarIcon
            size={wp(8)}
            color={n <= rating ? "#E7CA66" : "#444"}
            style={{ marginHorizontal: 4 }}
          />
        </TouchableOpacity>
      ))}
    </View>
  );

  return (
    <LinearGradient
      colors={["#000000", "#1C1B1B", "#0D0D0D"]}
      style={{ flex: 1, paddingHorizontal: 20, paddingTop: 60 }}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 120 }}
        >
          {/* Header */}
          <Text className="text-[#E7CA66] text-center text-2xl font-bold mb-8 tracking-wide">
            Training Feedback
          </Text>

          {/* Detail Pelatihan */}
          <View className="bg-[#1B1B1B]/90 rounded-2xl p-5 border border-[#E7CA66]/20 mb-8 shadow-lg shadow-black/50">
            {Object.entries(trainingDetails).map(([key, val], i) => (
              <Text key={i} className="text-gray-300 text-sm mb-2">
                <Text className="text-[#E7CA66] font-semibold capitalize">
                  {key}:{" "}
                </Text>
                {val}
              </Text>
            ))}
          </View>

          {/* Feedback untuk Pelatih */}
          <Text className="text-[#E7CA66] text-lg font-semibold mb-2">
            How was your training with the coach?
          </Text>
          <RatingStars rating={trainerRating} setRating={setTrainerRating} />

          <TextInput
            value={trainerFeedback}
            onChangeText={setTrainerFeedback}
            placeholder="Share your experience with your coach..."
            placeholderTextColor="#666"
            multiline
            textAlignVertical="top"
            className="bg-[#121212] border border-[#E7CA66]/30 rounded-2xl text-gray-200 p-4 h-[160px] mb-10 shadow-inner"
          />

          {/* Feedback untuk Aplikasi */}
          <Text className="text-[#E7CA66] text-lg font-semibold mb-2">
            How do you rate the app experience?
          </Text>
          <RatingStars rating={appRating} setRating={setAppRating} />

          <TextInput
            value={appFeedback}
            onChangeText={setAppFeedback}
            placeholder="Share your thoughts about the app..."
            placeholderTextColor="#666"
            multiline
            textAlignVertical="top"
            className="bg-[#121212] border border-[#E7CA66]/30 rounded-2xl text-gray-200 p-4 h-[160px]"
          />

          {/* Tombol Submit */}
          <TouchableOpacity onPress={handleSubmit} activeOpacity={0.9} className="mt-10">
            <LinearGradient
              colors={["#E7CA66", "#C79B44", "#B8860B"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                borderRadius: 9999,
                paddingVertical: 16,
                alignItems: "center",
                justifyContent: "center",
                shadowColor: "#E7CA66",
                shadowOffset: { width: 0, height: 3 },
                shadowOpacity: 0.3,
                shadowRadius: 8,
                elevation: 8,
              }}
            >
              <Text className="text-black font-bold text-lg tracking-wide">
                Submit Feedback
              </Text>
            </LinearGradient>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Animasi Success */}
      {showSuccess && (
        <Animated.View
          entering={FadeIn.duration(200).springify().damping(12)}
          exiting={FadeOut.duration(600)}
          className="absolute inset-0 bg-black/60 justify-center items-center"
        >
          <Animated.View
            entering={ZoomIn.springify().damping(8)}
            exiting={ZoomOut}
            className="bg-[#1B1B1B]/95 rounded-3xl px-10 py-12 border border-[#E7CA66]/30 items-center shadow-lg shadow-black/40"
          >
            <CheckCircleIcon size={wp(20)} color="#E7CA66" />
            <Text className="text-[#E7CA66] text-2xl font-bold mt-4">
              Feedback Sent
            </Text>
            <Text className="text-gray-300 mt-2 text-center text-base w-[80%]">
              Your responses have been submitted successfully. Redirecting you
              to home...
            </Text>
          </Animated.View>
        </Animated.View>
      )}
    </LinearGradient>
  );
};

export default FeedbackScreen;
