// Complete the Final Evaluation — Figma Bookings/Booking Successful.png
// (nama file Figma menyesatkan; isinya form evaluasi akhir booking, bukan
// notifikasi "booking berhasil"). Ditampilkan setelah semua sesi booking
// selesai. "Coach Notes" read-only, dirakit dari training_session_reports
// .feedback tiap sesi. Training/Nutrition Recommendation ditulis trainer,
// disimpan ke bookings.training_recommendation / .nutrition_recommendation.

import React, { useCallback, useEffect, useState } from "react";
import {
  View, Text, TouchableOpacity, ScrollView, TextInput, ActivityIndicator, RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import {
  BookingsCompleteIcon as ClipboardDocumentCheckIcon, ChevronUpIcon, ChevronDownIcon,
  NotesIcon as DocumentTextIcon, FireIcon, GiftIcon as CakeIcon,
} from "@lib/icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { useTheme } from "@hooks/useTheme";
import { supabase } from "@lib/supabase";
import { showAppAlert } from "@components/ui/AppAlert";
import { C } from "@components/auth/AuthTokens";

function Section({
  icon, title, expanded, onToggle, colors, children,
}: {
  icon: React.ReactNode; title: string; expanded: boolean; onToggle: () => void;
  colors: any; children: React.ReactNode;
}) {
  return (
    <View style={{
      backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.border,
      marginBottom: hp("1.5%"), overflow: "hidden",
    }}>
      <TouchableOpacity
        onPress={onToggle}
        style={{ flexDirection: "row", alignItems: "center", padding: 14, gap: 10 }}
      >
        {icon}
        <Text style={{ color: colors.text, fontWeight: "600", fontSize: 14, flex: 1 }}>{title}</Text>
        {expanded ? <ChevronUpIcon size={16} color={colors.subtext} /> : <ChevronDownIcon size={16} color={colors.subtext} />}
      </TouchableOpacity>
      {expanded && <View style={{ paddingHorizontal: 14, paddingBottom: 14 }}>{children}</View>}
    </View>
  );
}

export default function FinalEvaluationScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { bookingId } = useLocalSearchParams<{ bookingId: string }>();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [coachNotes, setCoachNotes] = useState("");
  const [trainingRec, setTrainingRec] = useState("");
  const [nutritionRec, setNutritionRec] = useState("");
  const [notesOpen, setNotesOpen] = useState(true);
  const [trainingOpen, setTrainingOpen] = useState(true);
  const [nutritionOpen, setNutritionOpen] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // silent=true dipakai saat pull-to-refresh: hanya Coach Notes (rollup read-only)
  // yang di-refetch, draft Training/Nutrition Recommendation yang sedang diketik
  // trainer TIDAK ditimpa supaya tidak hilang.
  const loadData = useCallback(async (silent = false) => {
    if (!bookingId) return;
    if (!silent) setLoading(true);
    try {
      const [{ data: booking }, { data: reports }] = await Promise.all([
        supabase.from("bookings")
          .select("training_recommendation, nutrition_recommendation")
          .eq("id", bookingId).maybeSingle(),
        supabase.from("training_session_reports")
          .select("feedback, session_date, session_time")
          .eq("booking_id", bookingId)
          .order("session_date", { ascending: true }),
      ]);

      if (!silent) {
        setTrainingRec(booking?.training_recommendation || "");
        setNutritionRec(booking?.nutrition_recommendation || "");
      }
      setCoachNotes(
        (reports ?? [])
          .map((r: any) => (r.feedback || "").trim())
          .filter(Boolean)
          .join("\n\n") || "Belum ada catatan dari sesi sebelumnya."
      );
    } finally {
      if (!silent) setLoading(false);
    }
  }, [bookingId]);

  useEffect(() => { loadData(); }, [loadData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadData(true);
    setRefreshing(false);
  }, [loadData]);

  const handleSubmit = async () => {
    if (!bookingId) return;
    setSubmitting(true);
    try {
      const { error } = await supabase.from("bookings").update({
        training_recommendation: trainingRec.trim() || null,
        nutrition_recommendation: nutritionRec.trim() || null,
        final_evaluation_submitted_at: new Date().toISOString(),
      }).eq("id", bookingId);

      if (error) { showAppAlert({ type: "error", title: "Gagal Menyimpan", message: error.message }); return; }
      showAppAlert({
        type: "success",
        title: "Tersimpan",
        message: "Evaluasi akhir berhasil dikirim.",
        actions: [{ label: "OK", onPress: () => router.back() }],
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <LinearGradient colors={[C.bg, C.bg]} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }}>
        {loading ? (
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
            <ActivityIndicator color="#E7CA66" />
          </View>
        ) : (
          <ScrollView
            contentContainerStyle={{ padding: wp("5%"), paddingBottom: hp("4%") }}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#E7CA66" colors={["#E7CA66"]} />}
          >
            <View style={{ alignItems: "center", marginTop: hp("2%"), marginBottom: hp("3%") }}>
              <View style={{
                width: 72, height: 72, borderRadius: 18, backgroundColor: "#E7CA66",
                alignItems: "center", justifyContent: "center", marginBottom: 16,
              }}>
                <ClipboardDocumentCheckIcon size={36} color="#000" />
              </View>
              <Text style={{ color: colors.text, fontWeight: "bold", fontSize: 20, textAlign: "center", letterSpacing: 0.3 }}>
                COMPLETE THE FINAL EVALUATION
              </Text>
              <Text style={{ color: colors.subtext, fontSize: 13, textAlign: "center", marginTop: 8, lineHeight: 19 }}>
                You've completed all training sessions. Please submit your final evaluation to
                successfully complete this booking.
              </Text>
            </View>

            <Section
              icon={<DocumentTextIcon size={18} color="#E7CA66" />}
              title="Coach Notes" expanded={notesOpen} onToggle={() => setNotesOpen((v) => !v)} colors={colors}
            >
              <View style={{
                backgroundColor: colors.surfaceMuted, borderRadius: 10, padding: 12,
                borderWidth: 1, borderColor: colors.border,
              }}>
                <Text style={{ color: colors.subtext, fontSize: 13, lineHeight: 19 }}>{coachNotes}</Text>
              </View>
            </Section>

            <Section
              icon={<FireIcon size={18} color="#E7CA66" />}
              title="Training Recommendation" expanded={trainingOpen} onToggle={() => setTrainingOpen((v) => !v)} colors={colors}
            >
              <TextInput
                value={trainingRec}
                onChangeText={setTrainingRec}
                placeholder="Write training recommendation"
                placeholderTextColor={colors.placeholder}
                multiline
                style={{
                  backgroundColor: colors.surfaceMuted, borderRadius: 10, padding: 12, minHeight: 70,
                  borderWidth: 1, borderColor: colors.border, color: colors.text, fontSize: 13, textAlignVertical: "top",
                }}
              />
            </Section>

            <Section
              icon={<CakeIcon size={18} color="#E7CA66" />}
              title="Nutrition Recommendation" expanded={nutritionOpen} onToggle={() => setNutritionOpen((v) => !v)} colors={colors}
            >
              <TextInput
                value={nutritionRec}
                onChangeText={setNutritionRec}
                placeholder="Write nutrition recommendation"
                placeholderTextColor={colors.placeholder}
                multiline
                style={{
                  backgroundColor: colors.surfaceMuted, borderRadius: 10, padding: 12, minHeight: 70,
                  borderWidth: 1, borderColor: colors.border, color: colors.text, fontSize: 13, textAlignVertical: "top",
                }}
              />
            </Section>

            <TouchableOpacity onPress={handleSubmit} disabled={submitting} style={{ marginTop: hp("1%") }}>
              <LinearGradient
                colors={submitting ? ["#3A3324", "#2E2820"] : ["#E7CA66", "#C79B44", "#B8860B"]}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                style={{ paddingVertical: 15, borderRadius: 30, alignItems: "center", opacity: submitting ? 0.7 : 1 }}
              >
                <Text style={{ color: "#000", fontWeight: "bold", fontSize: 15 }}>
                  {submitting ? "Menyimpan..." : "Submit"}
                </Text>
              </LinearGradient>
            </TouchableOpacity>
          </ScrollView>
        )}
      </SafeAreaView>
    </LinearGradient>
  );
}
