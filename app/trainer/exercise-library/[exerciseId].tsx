// app/trainer/exercise-library/[exerciseId].tsx
import React, { useCallback, useEffect, useState } from "react";
import { View, Text, ScrollView, ActivityIndicator, RefreshControl } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import HeaderActions from "@ui/BackChatHeader";
import { C, F } from "@components/auth/AuthTokens";
import { TrainingIcon } from "@lib/icons";
import { loadExerciseById, type Exercise } from "@lib/trainer/exerciseLibraryActions";

export default function ExerciseDetailScreen() {
  const { exerciseId } = useLocalSearchParams<{ exerciseId: string }>();
  const [exercise, setExercise] = useState<Exercise | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!exerciseId) return;
    const data = await loadExerciseById(exerciseId);
    setExercise(data);
    setLoading(false);
  }, [exerciseId]);

  useEffect(() => { load(); }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: 50, paddingHorizontal: 16 }}>
      <HeaderActions backTo="back" hideChat forceDark />
      <View style={{ height: 40 }} />

      {loading ? (
        <ActivityIndicator color={C.primary} style={{ marginTop: 20 }} />
      ) : !exercise ? (
        <Text style={{ color: C.textSecondary, textAlign: "center", marginTop: 20 }}>Exercise not found.</Text>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: hp(4) }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} colors={[C.primary]} />}
        >
          <Text style={{ color: C.textPrimary, fontFamily: F.heading, fontSize: 26 }}>{exercise.name}</Text>
          <Text style={{ color: C.textSecondary, fontSize: 13, marginTop: 2, marginBottom: hp(2), fontFamily: F.body }}>
            {exercise.muscle_groups.join(", ")}
          </Text>

          {exercise.steps.map((step, idx) => (
            <View key={idx} style={{ flexDirection: "row", gap: 14, marginBottom: hp(2.5) }}>
              <View
                style={{
                  width: wp(22), height: wp(22), borderRadius: 14,
                  backgroundColor: C.primarySurface, alignItems: "center", justifyContent: "center",
                }}
              >
                <TrainingIcon size={wp(9)} color={C.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: C.textPrimary, fontWeight: "700", fontSize: 15, marginBottom: 4 }}>{step.title}</Text>
                <Text style={{ color: C.textSecondary, fontSize: 13, lineHeight: 19, fontFamily: F.body }}>{step.description}</Text>
              </View>
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
}
