// app/customer/workouts/index.tsx — pustaka animasi latihan (bukan folder Figma Home)
// Pratinjau yang benar-benar bisa dipakai: gerakan latihan rumahan digambar &
// dianimasikan langsung oleh aplikasi (lib/workouts/exercises.ts), lengkap
// dengan sorotan otot yang bekerja. Tidak ada unggah video dan tidak ada file
// besar yang harus diunduh.
import React, { useMemo, useState } from "react";
import { ScrollView, Text, TextInput, TouchableOpacity, useWindowDimensions, View } from "react-native";
import { router } from "expo-router";
import { SearchIcon } from "@lib/icons";
import { widthPercentageToDP as wp } from "react-native-responsive-screen";
import HeaderActions, { useHeaderContentTop } from "@ui/BackChatHeader";
import ExerciseAnimation from "@components/customer/ExerciseAnimation";
import { EXERCISES, MUSCLE_LABEL, type Exercise } from "@lib/workouts/exercises";
import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "@lib/i18n/useTranslation";

const LEVELS = ["all", "beginner", "intermediate", "advanced"] as const;
type Level = (typeof LEVELS)[number];

function LevelPill({
  active,
  label,
  onPress,
}: {
  active: boolean;
  label: string;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={{
        minHeight: 40,
        justifyContent: "center",
        paddingHorizontal: cw(4),
        borderRadius: cw(2.4),
        backgroundColor: active ? C.primarySurface : C.surface,
      }}
    >
      <Text
        numberOfLines={1}
        style={{
          fontFamily: F.bodySemiBold,
          fontSize: cw(3.2),
          color: active ? C.primary : C.textSecondary,
        }}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const LEVEL_ACCENT: Record<Exercise["level"], string> = {
  beginner: "#2AC659",
  intermediate: "#E0974D",
  advanced: "#E56D61",
};

function ExerciseCard({
  ex,
  language,
  width,
  levelLabel,
}: {
  ex: Exercise;
  language: "en" | "id";
  width: number;
  levelLabel: string;
}) {
  const accent = LEVEL_ACCENT[ex.level];
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={ex.name[language]}
      onPress={() =>
        router.push({ pathname: "/customer/workouts/[exerciseId]", params: { exerciseId: ex.id } })
      }
      style={{
        width,
        backgroundColor: C.surface,
        borderRadius: cw(3.4),
        overflow: "hidden",
      }}
    >
      {/* Panggung figur: latar sedikit lebih terang + garis lantai halus supaya
          karakternya berdiri di atas sesuatu, bukan mengambang. */}
      <View
        style={{
          alignItems: "center",
          justifyContent: "flex-end",
          backgroundColor: C.surfaceAlt,
          paddingTop: cw(1.5),
        }}
      >
        {/* Thumbnail sengaja DIAM (pose puncak gerakan). Sebelumnya 9 figur
            beranimasi serentak dan tiap tick me-render ulang seluruh pohon SVG —
            itu sumber lag di daftar. Animasi hanya jalan di layar pemutar. */}
        <ExerciseAnimation exercise={ex} size={width * 0.82} playing={false} showMuscles />
      </View>
      <View style={{ padding: cw(3) }}>
        <Text numberOfLines={1} style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.5), color: C.textPrimary }}>
          {ex.name[language]}
        </Text>
        <Text
          numberOfLines={1}
          style={{ fontFamily: F.body, fontSize: cw(2.9), color: C.textSecondary, marginTop: cw(1) }}
        >
          {ex.primary.map((m) => MUSCLE_LABEL[m][language]).join(" · ")}
        </Text>
        <View
          style={{
            alignSelf: "flex-start",
            marginTop: cw(2),
            paddingHorizontal: cw(2.2),
            paddingVertical: cw(0.8),
            borderRadius: cw(1.6),
            backgroundColor: accent + "22",
          }}
        >
          <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(2.6), color: accent }}>{levelLabel}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

export default function CustomerWorkoutLibrary() {
  const headerTop = useHeaderContentTop();
  const insets = useSafeAreaInsets();
  const { width: winW } = useWindowDimensions();
  const { t, language } = useTranslation();
  const [query, setQuery] = useState("");
  const [level, setLevel] = useState<Level>("all");

  // Grid ikut lebar layar: 2 kolom di ponsel, 3-4 di tablet/landscape, supaya
  // kartunya tidak melar jadi setengah layar di perangkat besar.
  const sidePad = wp("5%");
  const gridGap = cw(3.5);
  const cols = winW >= 1000 ? 4 : winW >= 700 ? 3 : 2;
  const cardW = (winW - sidePad * 2 - gridGap * (cols - 1)) / cols;

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return EXERCISES.filter((e) => {
      if (level !== "all" && e.level !== level) return false;
      if (!q) return true;
      const hay = [e.name.en, e.name.id, ...e.primary.map((m) => MUSCLE_LABEL[m][language])]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [query, level, language]);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <HeaderActions backTo="back" title={t("cWorkout", "title")} hideChat forceDark />

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: wp("5%"),
          paddingTop: headerTop,
          paddingBottom: insets.bottom + cw(8),
        }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={{ fontFamily: F.body, fontSize: cw(3.3), color: C.textSecondary, lineHeight: cw(5) }}>
          {t("cWorkout", "subtitle")}
        </Text>

        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: C.surface,
            borderRadius: cw(3),
            paddingHorizontal: cw(4),
            marginTop: cw(4),
          }}
        >
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t("cWorkout", "searchPlaceholder")}
            placeholderTextColor={C.textMuted}
            style={{ flex: 1, minHeight: 46, fontFamily: F.body, fontSize: cw(3.4), color: C.textPrimary }}
          />
          <SearchIcon size={cw(5)} color={C.primary} />
        </View>

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: cw(2.5), marginTop: cw(3.5) }}>
          {LEVELS.map((l) => (
            <LevelPill
              key={l}
              active={level === l}
              label={t("cWorkout", l === "all" ? "levelAll" : (l as any))}
              onPress={() => setLevel(l)}
            />
          ))}
        </View>

        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            gap: gridGap,
            marginTop: cw(4.5),
          }}
        >
          {rows.map((ex) => (
            <ExerciseCard
              key={ex.id}
              ex={ex}
              language={language}
              width={cardW}
              levelLabel={t("cWorkout", ex.level as any)}
            />
          ))}
        </View>

        {rows.length === 0 ? (
          <Text
            style={{
              fontFamily: F.body,
              fontSize: cw(3.3),
              color: C.textSecondary,
              textAlign: "center",
              marginTop: cw(10),
            }}
          >
            {t("cWorkout", "empty")}
          </Text>
        ) : null}
      </ScrollView>
    </View>
  );
}
