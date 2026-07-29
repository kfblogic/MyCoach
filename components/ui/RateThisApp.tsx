// components/ui/RateThisApp.tsx
import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { StarIcon } from "react-native-heroicons/solid";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import { supabase } from "@lib/supabase";
import { useTheme } from "@hooks/useTheme";
import { showAppAlert } from "@components/ui/AppAlert";

interface RateThisAppProps {
  title?: string;
  onSubmit?: (payload: {
    rating: number;
    bug: string;
    need: string;
    suggestion: string;
  }) => void;
}

const RateThisApp: React.FC<RateThisAppProps> = ({
  title = "Rate This App",
  onSubmit,
}) => {
  const [rating, setRating] = useState(0);
  const [bug, setBug] = useState("");
  const [need, setNeed] = useState("");
  const [suggestion, setSuggestion] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { theme, colors } = useTheme();
  const textClass = theme === "light" ? "text-[#0a0a0a]" : "text-white";

  const handleSubmit = async () => {
    if (submitting) return;

    if (rating === 0 && !bug.trim() && !need.trim() && !suggestion.trim()) {
      showAppAlert({ type: "warning", title: "Feedback kosong", message: "Silakan isi rating atau salah satu field feedback." });
      return;
    }

    try {
      setSubmitting(true);

      // Ambil user yang sedang login
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        logErrorToServer({
          error: userError,
          tag: "RateThisApp:handleSubmit(getUser)"
        })
        showAppAlert({ type: "error", title: "Butuh login", message: "Silakan login terlebih dahulu sebelum memberi feedback." });
        return;
      }

      // Insert ke tabel feedback_app
      const { error } = await supabase.from("feedback_app").insert({
        user_id: user.id,
        rating,
        bug: bug.trim() || null,
        need: need.trim() || null,
        suggestion: suggestion.trim() || null,
      });

      if (error) {
        logErrorToServer({
          error: error,
          tag: "RateThisApp:handleSubmit(insert feedback_app)"
        })
        showAppAlert({ type: "error", title: "Gagal", message: "Terjadi kesalahan saat menyimpan feedback." });
        return;
      }

      // Kalau parent mau tahu hasil submit
      onSubmit?.({
        rating,
        bug,
        need,
        suggestion,
      });

      showAppAlert({ type: "success", title: "Terima kasih!", message: "Feedback kamu sudah tersimpan 🙏" });

      // Reset form
      setRating(0);
      setBug("");
      setNeed("");
      setSuggestion("");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <LinearGradient
      colors={colors.gradient}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ flex: 1, paddingTop: 2 }}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: wp(6),
            paddingVertical: hp(3),
          }}
        >
          {/* Title */}
          {!!title && (
            <Text
              className={`${textClass} font-semibold mb-4 text-center`}
              style={{ fontSize: wp(5) }}
            >
              {title}
            </Text>
          )}

          {/* Rating */}
          <Text
            className={`${textClass} font-medium mb-3`}
            style={{ fontSize: wp(4) }}
          >
            How do you rate this app?
          </Text>

          <View className="flex-row mb-8 justify-center">
            {[1, 2, 3, 4, 5].map((index) => (
              <TouchableOpacity
                key={index}
                onPress={() => setRating(index)}
                activeOpacity={0.7}
                style={{ marginHorizontal: wp(1.2) }}
              >
                <StarIcon
                  size={wp(9)}
                  color={rating >= index ? "#E7CA66" : theme === "light" ? "#D1D5DB" : "#3E3D3D"}
                />
              </TouchableOpacity>
            ))}
          </View>

          {/* Input bug */}
          <Text
            className={`${textClass} font-medium mb-2`}
            style={{ fontSize: wp(4) }}
          >
            Bug / Error you found
          </Text>
          <TextInput
            value={bug}
            onChangeText={setBug}
            placeholder="Describe the issue you experienced"
            placeholderTextColor={colors.placeholder}
            multiline
            className="rounded-2xl p-4 mb-6"
            style={{
              minHeight: hp(13),
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: colors.input,
              color: colors.text,
              textAlignVertical: "top",
            }}
          />

          {/* Input needs */}
          <Text
            className={`${textClass} font-medium mb-2`}
            style={{ fontSize: wp(4) }}
          >
            Feature or need not yet fulfilled
          </Text>
          <TextInput
            value={need}
            onChangeText={setNeed}
            placeholder="Tell us what you wish to have in this app"
            placeholderTextColor={colors.placeholder}
            multiline
            className="rounded-2xl p-4 mb-6"
            style={{
              minHeight: hp(13),
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: colors.input,
              color: colors.text,
              textAlignVertical: "top",
            }}
          />

          {/* Suggestion */}
          <Text
            className={`${textClass} font-medium mb-2`}
            style={{ fontSize: wp(4) }}
          >
            Suggestions about UI / Information
          </Text>
          <TextInput
            value={suggestion}
            onChangeText={setSuggestion}
            placeholder="Share your thoughts for improvements"
            placeholderTextColor={colors.placeholder}
            multiline
            className="rounded-2xl p-4 mb-8"
            style={{
              minHeight: hp(13),
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: colors.input,
              color: colors.text,
              textAlignVertical: "top",
            }}
          />

          {/* Submit button */}
          <TouchableOpacity
            onPress={handleSubmit}
            activeOpacity={0.85}
            disabled={submitting}
          >
            <LinearGradient
              colors={
                submitting
                  ? ["#777777", "#555555", "#444444"]
                  : ["#E7CA66", "#C79B44", "#B8860B"]
              }
              className="rounded-2xl"
              style={{
                paddingVertical: hp(2),
                borderRadius: 9999,
                alignItems: "center",
                justifyContent: "center",
                shadowColor: "#000",
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.25,
                shadowRadius: 3.5,
                elevation: 5,
              }}
            >
              <Text
                className="text-black text-center font-semibold"
                style={{ fontSize: wp(4.6) }}
              >
                {submitting ? "Submitting..." : "Submit Feedback"}
              </Text>
            </LinearGradient>
          </TouchableOpacity>

          <View style={{ height: hp(3) }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
};

export default RateThisApp;
