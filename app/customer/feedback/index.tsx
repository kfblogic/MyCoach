import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ScrollView,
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
import { useRouter, useLocalSearchParams } from "expo-router";
import { supabase } from "@lib/supabase";
import { showAppAlert } from "@components/ui/AppAlert";

const FeedbackScreen: React.FC<{ onCloseModal?: () => void }> = ({
  onCloseModal,
}) => {
  const params = useLocalSearchParams<{
    bookingId?: string;
    trainerId?: string;
    category?: string;
    coachName?: string;
    date?: string;
    time?: string;
    sessionTime?: string;
  }>();

  const [trainerRating, setTrainerRating] = useState(0);
  const [trainerFeedback, setTrainerFeedback] = useState("");
  const [appRating, setAppRating] = useState(0);
  const [appFeedback, setAppFeedback] = useState("");
  const [showSuccess, setShowSuccess] = useState(false);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [loadingInitial, setLoadingInitial] = useState(true);

  const router = useRouter();

  // Feedback + konfirmasi selesai berlaku PER SESI, bukan per booking.
  const sessionDateVal = params.date ?? "";
  const sessionTimeVal = (params.time || params.sessionTime || "").slice(0, 5);
  const draftKey = `feedback_draft:${params.bookingId ?? ""}:${sessionDateVal}:${sessionTimeVal}`;

  const trainingDetails = {
    category: params.category ?? "Personal Coaching",
    coach: params.coachName ?? "Coach",
    session: params.date && params.time
      ? `${params.date} • ${params.time}`
      : params.date ?? "",
    time: params.time ?? "",
    trainer: "MyCoach App", // bebas, cuma label
  };

  // Load draft feedback if any
  const loadDraft = async () => {
    const saved = await AsyncStorage.getItem(draftKey);
    if (!saved) return;

    try {
      const parsed = JSON.parse(saved);
      setTrainerRating(parsed.trainerRating || 0);
      setTrainerFeedback(parsed.trainerFeedback || "");
      setAppRating(parsed.appRating || 0);
      setAppFeedback(parsed.appFeedback || "");
    } catch {
      // abaikan jika JSON rusak
    }
  };

  useEffect(() => {
    (async () => {
      try {
        // Kalau tidak ada bookingId, fallback ke draft lokal saja
        if (!params.bookingId) {
          await loadDraft();
          return;
        }

        // Ambil user saat ini
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError || !user) {
          // Kalau gagal ambil user, fallback ke draft lokal
          await loadDraft();
          return;
        }

        // Cek apakah sudah ada feedback di server
        const { data: existing, error } = await supabase
          .from("training_feedbacks")
          .select(
            "trainer_rating, trainer_feedback, app_rating, app_feedback, customer_id"
          )
          .eq("booking_id", params.bookingId)
          .eq("customer_id", user.id)
          .eq("session_date", sessionDateVal)
          .eq("session_time", sessionTimeVal)
          .maybeSingle();

        if (error) {
          // error select → anggap belum ada, pakai draft lokal saja
          logErrorToServer({
            error: error,
            tag: "FeedBack:load training_feedback"
          })
          await loadDraft();
          return;
        }

        if (existing) {
          // Prefill dari server
          setTrainerRating(existing.trainer_rating ?? 0);
          setTrainerFeedback(existing.trainer_feedback ?? "");
          setAppRating(existing.app_rating ?? 0);
          setAppFeedback(existing.app_feedback ?? "");
          setHasSubmitted(true);

          // draft lokal tidak dibutuhkan lagi
          await AsyncStorage.removeItem(draftKey);
        } else {
          // Kalau belum ada feedback di server → pakai draft lokal kalau ada
          await loadDraft();
        }
      } catch (e) {
        logErrorToServer({
          error: e,
          tag: "FeedBack:load training_feedback(catch)"
        })
        // Kalau ada error lain, minimal coba ambil draft
        await loadDraft();
      } finally {
        setLoadingInitial(false);
      }
    })();
  }, [params.bookingId, sessionDateVal, sessionTimeVal]);


  // Auto save draft to local storage
  useEffect(() => {
    // Jangan autosave saat masih proses load awal,
    // dan jangan simpan draft kalau sudah ada feedback di server
    if (loadingInitial || hasSubmitted) return;

    const data = { trainerRating, trainerFeedback, appRating, appFeedback };
    AsyncStorage.setItem(draftKey, JSON.stringify(data)).catch(() => { });
  }, [trainerRating, trainerFeedback, appRating, appFeedback, loadingInitial, hasSubmitted]);


  const handleSubmit = async () => {
    if (hasSubmitted) {
      showAppAlert({ type: "info", title: "Info", message: "You have already submitted feedback for this training." });
      return;
    }

    if (
      !trainerRating ||
      !trainerFeedback.trim() ||
      !appRating ||
      !appFeedback.trim()
    ) {
      showAppAlert({ type: "warning", title: "Incomplete", message: "Please fill out all fields before submitting." });
      return;
    }

    if (!params.bookingId || !params.trainerId) {
      showAppAlert({
        type: "error",
        title: "Error",
        message: "Feedback context is missing. Please go to this page from your training history.",
      });
      return;
    }

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        showAppAlert({ type: "error", title: "Error", message: "Unable to get current user." });
        return;
      }

      const { error } = await supabase.from("training_feedbacks").insert({
        booking_id: params.bookingId,
        customer_id: user.id,
        trainer_id: params.trainerId,
        session_date: sessionDateVal || null,
        session_time: sessionTimeVal || null,
        trainer_rating: trainerRating,
        trainer_feedback: trainerFeedback.trim(),
        app_rating: appRating,
        app_feedback: appFeedback.trim(),
      });

      if (error) {
        console.error(error);
        showAppAlert({ type: "error", title: "Error", message: "Failed to submit feedback." });
        return;
      }

      try {
        const { error: ratingErr } = await supabase.rpc(
          "update_trainer_rating",
          {
            p_trainer_id: params.trainerId,
          }
        );

        if (ratingErr) {
          logErrorToServer({
            error: ratingErr,
            tag: "FeedBack:update trainer_rating"
          })
        }
      } catch (e2) {
        logErrorToServer({
          error: e2,
          tag: "FeedBack:update trainer_rating(catch)"
        })
      }

      // Konfirmasi selesai: update session ke completed + panggil RPC complete_booking_session
      if (params.bookingId && params.date && sessionTimeVal) {
        try {
          const { data: bk } = await supabase
            .from("bookings")
            .select("sessions, trainer_id")
            .eq("id", params.bookingId)
            .maybeSingle();

          if (bk?.sessions) {
            const updatedSessions = (bk.sessions as any[]).map((s: any) => {
              const sTime = String(s.time ?? "").slice(0, 5);
              if (s.date === params.date && sTime === sessionTimeVal && s.status === "waiting_customer_confirm") {
                return { ...s, status: "completed", confirmed_at: new Date().toISOString() };
              }
              return s;
            });
            await supabase
              .from("bookings")
              .update({ sessions: updatedSessions, updated_at: new Date().toISOString() })
              .eq("id", params.bookingId);
          }

          // Panggil RPC untuk income trainer + poin
          await supabase.rpc("complete_booking_session", {
            p_trainer_id: bk?.trainer_id ?? params.trainerId,
            p_booking_id: params.bookingId,
            p_session_date: params.date,
            p_session_time: sessionTimeVal,
          });
        } catch (completeErr) {
          logErrorToServer({ error: completeErr, tag: "FeedBack:complete_booking_session" });
        }
      }

      await AsyncStorage.removeItem(draftKey);
      setHasSubmitted(true);           // ⬅️ tandai sudah submit
      setShowSuccess(true);

      setTimeout(() => {
        setShowSuccess(false);
        onCloseModal?.();
        router.push("/customer");
      }, 2000);
    } catch (e) {
      console.error(e);
      showAppAlert({ type: "error", title: "Error", message: "Unexpected error while submitting feedback." });
    }
  };



  const RatingStars = ({
    rating,
    setRating,
    disabled,
  }: {
    rating: number;
    setRating: (n: number) => void;
    disabled?: boolean;
  }) => (
    <View className="flex-row items-center justify-center my-3">
      {[1, 2, 3, 4, 5].map((n) => (
        <TouchableOpacity
          key={n}
          onPress={() => {
            if (!disabled) setRating(n);
          }}
          activeOpacity={disabled ? 1 : 0.8}
        >
          <StarIcon
            size={wp(8)}
            color={n <= rating ? "#E7CA66" : "#444"}
            style={{ marginHorizontal: 4, opacity: disabled ? 0.7 : 1 }}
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
        behavior={Platform.OS === "ios" ? "padding" : undefined}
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
          <RatingStars
            rating={trainerRating}
            setRating={setTrainerRating}
            disabled={hasSubmitted}
          />

          <TextInput
            value={trainerFeedback}
            onChangeText={setTrainerFeedback}
            editable={!hasSubmitted}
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
          <RatingStars
            rating={appRating}
            setRating={setAppRating}
            disabled={hasSubmitted}
          />

          <TextInput
            value={appFeedback}
            onChangeText={setAppFeedback}
            editable={!hasSubmitted}
            placeholder="Share your thoughts about the app..."
            placeholderTextColor="#666"
            multiline
            textAlignVertical="top"
            className="bg-[#121212] border border-[#E7CA66]/30 rounded-2xl text-gray-200 p-4 h-[160px]"
          />

          {/* Tombol Submit */}
          <TouchableOpacity
            onPress={handleSubmit}
            activeOpacity={hasSubmitted ? 1 : 0.9}
            disabled={hasSubmitted}
            className={`mt-10 ${hasSubmitted ? "opacity-60" : ""}`}
          >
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
                {hasSubmitted ? "Feedback already submitted" : "Submit Feedback"}
              </Text>
            </LinearGradient>
          </TouchableOpacity>

          {hasSubmitted && (
            <Text className="text-neutral-400 text-xs text-center mt-2">
              You have already submitted feedback for this training.
            </Text>
          )}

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
