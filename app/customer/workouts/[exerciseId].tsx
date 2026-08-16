// app/customer/workouts/[exerciseId].tsx
// "Pemutar" gerakan: animasi figur + peta otot + langkah + penghitung repetisi.
// Semua digambar aplikasi, jadi bisa dipakai tanpa jaringan dan tidak ada file
// video yang diunggah siapa pun.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, Text, TouchableOpacity, useWindowDimensions, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { PauseIconFigma, PlayIconFigma, RestartIcon } from "@lib/icons";
import { widthPercentageToDP as wp } from "react-native-responsive-screen";
import HeaderActions, { useHeaderContentTop } from "@ui/BackChatHeader";
import ExerciseAnimation from "@components/customer/ExerciseAnimation";
import MuscleMap from "@components/customer/MuscleMap";
import { getExercise, MUSCLE_LABEL } from "@lib/workouts/exercises";
import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "@lib/i18n/useTranslation";

export default function ExercisePlayer() {
  const { exerciseId } = useLocalSearchParams<{ exerciseId: string }>();
  const headerTop = useHeaderContentTop();
  const insets = useSafeAreaInsets();
  const { width: winW, height: winH } = useWindowDimensions();
  const { t, language } = useTranslation();

  // Panggung dibatasi lebar DAN tinggi layar: di tablet lebar 62% jadi raksasa,
  // di layar pendek/landscape figurnya mendorong seluruh konten keluar layar.
  const stageSize = Math.min(winW * 0.62, winH * 0.4, 420);
  const ex = useMemo(() => getExercise(exerciseId), [exerciseId]);

  const [playing, setPlaying] = useState(true);
  const [rep, setRep] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!ex || !playing) {
      if (timer.current) clearInterval(timer.current);
      return;
    }
    timer.current = setInterval(() => {
      setRep((r) => {
        if (r + 1 >= ex.reps) {
          setPlaying(false);
          return ex.reps;
        }
        return r + 1;
      });
    }, ex.tempoMs);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [ex, playing]);

  if (!ex) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <HeaderActions backTo="back" title={t("cWorkout", "title")} hideChat forceDark />
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: wp("8%") }}>
          <Text style={{ fontFamily: F.body, fontSize: cw(3.4), color: C.textSecondary, textAlign: "center" }}>
            {t("cWorkout", "notFound")}
          </Text>
          <TouchableOpacity
            onPress={() => router.back()}
            style={{ marginTop: cw(5), paddingHorizontal: cw(6), paddingVertical: cw(3), borderRadius: cw(2.4), backgroundColor: C.primary }}
          >
            <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.4), color: "#111" }}>
              {t("cWorkout", "back")}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const done = rep >= ex.reps;
  const progress = Math.min(1, rep / ex.reps);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <HeaderActions backTo="back" title={ex.name[language]} hideChat forceDark />

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: wp("5%"),
          paddingTop: headerTop,
          paddingBottom: insets.bottom + cw(8),
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Panggung animasi */}
        <View
          style={{
            backgroundColor: C.surface,
            borderRadius: cw(4),
            alignItems: "center",
            paddingVertical: cw(4),
          }}
        >
          <ExerciseAnimation exercise={ex} size={stageSize} playing={playing && !done} />

          <View style={{ flexDirection: "row", alignItems: "center", gap: cw(3), marginTop: cw(2) }}>
            <TouchableOpacity
              onPress={() => {
                if (done) setRep(0);
                setPlaying((v) => !v);
              }}
              accessibilityRole="button"
              accessibilityLabel={playing ? t("cWorkout", "pause") : t("cWorkout", "play")}
              style={{
                minHeight: 48,
                minWidth: 48,
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 999,
                paddingHorizontal: cw(6),
                backgroundColor: C.primary,
                flexDirection: "row",
                gap: cw(2),
              }}
            >
              {playing && !done ? (
                <PauseIconFigma size={cw(4.4)} color="#111" />
              ) : (
                <PlayIconFigma size={cw(4.4)} color="#111" />
              )}
              <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.4), color: "#111" }}>
                {done ? t("cWorkout", "restart") : playing ? t("cWorkout", "pause") : t("cWorkout", "play")}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => {
                setRep(0);
                setPlaying(true);
              }}
              accessibilityRole="button"
              accessibilityLabel={t("cWorkout", "restart")}
              style={{
                minHeight: 48,
                minWidth: 48,
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 999,
                borderWidth: 1,
                borderColor: C.border,
              }}
            >
              <RestartIcon size={cw(4.4)} color={C.primary} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Progres repetisi */}
        <View style={{ marginTop: cw(4) }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: cw(2) }}>
            <Text style={{ fontFamily: F.body, fontSize: cw(3.2), color: C.textSecondary }}>
              {t("cWorkout", "reps")}
            </Text>
            <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.2), color: C.textPrimary }}>
              {rep} / {ex.reps}
            </Text>
          </View>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: C.surface, overflow: "hidden" }}>
            <View style={{ width: `${progress * 100}%`, height: "100%", backgroundColor: C.primary }} />
          </View>
        </View>

        {/* Otot yang bekerja */}
        <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(4.2), color: C.textPrimary, marginTop: cw(6) }}>
          {t("cWorkout", "musclesWorked")}
        </Text>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: cw(4),
            backgroundColor: C.surface,
            borderRadius: cw(3.4),
            padding: cw(3.5),
            marginTop: cw(3),
          }}
        >
          <MuscleMap primary={ex.primary} secondary={ex.secondary} size={wp("26%")} />
          <View style={{ flex: 1, gap: cw(2) }}>
            <View>
              <Text style={{ fontFamily: F.body, fontSize: cw(2.9), color: C.textSecondary }}>
                {t("cWorkout", "primary")}
              </Text>
              <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.3), color: "#E56D61", marginTop: 2 }}>
                {ex.primary.map((m) => MUSCLE_LABEL[m][language]).join(", ")}
              </Text>
            </View>
            <View>
              <Text style={{ fontFamily: F.body, fontSize: cw(2.9), color: C.textSecondary }}>
                {t("cWorkout", "secondary")}
              </Text>
              <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.3), color: "#E0974D", marginTop: 2 }}>
                {ex.secondary.map((m) => MUSCLE_LABEL[m][language]).join(", ")}
              </Text>
            </View>
          </View>
        </View>

        {/* Langkah */}
        <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(4.2), color: C.textPrimary, marginTop: cw(6) }}>
          {t("cWorkout", "howTo")}
        </Text>
        {ex.steps.map((s, i) => (
          <View key={i} style={{ flexDirection: "row", gap: cw(3), marginTop: cw(3) }}>
            <View
              style={{
                width: cw(6.5),
                height: cw(6.5),
                borderRadius: cw(3.25),
                backgroundColor: C.primarySurface,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3), color: C.primary }}>{i + 1}</Text>
            </View>
            <Text style={{ flex: 1, fontFamily: F.body, fontSize: cw(3.3), color: C.textPrimary, lineHeight: cw(5) }}>
              {s[language]}
            </Text>
          </View>
        ))}

        {/* Catatan keamanan — latihan mandiri tanpa coach di sisi customer */}
        <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(4.2), color: C.textPrimary, marginTop: cw(6) }}>
          {t("cWorkout", "formTips")}
        </Text>
        {ex.tips.map((tip, i) => (
          <Text
            key={i}
            style={{ fontFamily: F.body, fontSize: cw(3.2), color: C.textSecondary, marginTop: cw(2), lineHeight: cw(5) }}
          >
            • {tip[language]}
          </Text>
        ))}

        <Text
          style={{
            fontFamily: F.body,
            fontSize: cw(2.9),
            color: C.textMuted,
            marginTop: cw(6),
            lineHeight: cw(4.5),
          }}
        >
          {t("cWorkout", "disclaimer")}
        </Text>
      </ScrollView>
    </View>
  );
}
