// app/trainer/exercise-library/index.tsx
import React, { useEffect, useMemo, useState, useCallback } from "react";
import { View, Text, TextInput, TouchableOpacity, ScrollView, ActivityIndicator, RefreshControl, Modal } from "react-native";
import { MagnifyingGlassIcon, ChevronDownIcon } from "react-native-heroicons/outline";
import { router } from "expo-router";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import HeaderActions from "@ui/BackChatHeader";
import { C, F } from "@components/auth/AuthTokens";
import { loadExercises, type Exercise } from "@lib/trainer/exerciseLibraryActions";

export default function ExerciseLibraryScreen() {
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [muscleGroup, setMuscleGroup] = useState<string | null>(null);
  const [groupPickerOpen, setGroupPickerOpen] = useState(false);

  const load = useCallback(async () => {
    const data = await loadExercises();
    setExercises(data);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const allGroups = useMemo(() => {
    const set = new Set<string>();
    exercises.forEach((e) => e.muscle_groups.forEach((g) => set.add(g)));
    return Array.from(set).sort();
  }, [exercises]);

  const filtered = useMemo(() => {
    return exercises.filter((e) => {
      if (search && !e.name.toLowerCase().includes(search.toLowerCase())) return false;
      if (muscleGroup && !e.muscle_groups.includes(muscleGroup)) return false;
      return true;
    });
  }, [exercises, search, muscleGroup]);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: 50, paddingHorizontal: 16 }}>
      <HeaderActions backTo="/trainer" title="Exercise Library" hideChat forceDark />
      <View style={{ height: 56 }} />

      <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: C.surface, borderRadius: 12, paddingHorizontal: 14, marginBottom: 12 }}>
        <TextInput
          placeholder="Search exercises"
          placeholderTextColor={C.placeholder}
          value={search}
          onChangeText={setSearch}
          style={{ flex: 1, color: C.textPrimary, paddingVertical: 12, fontFamily: F.body }}
        />
        <MagnifyingGlassIcon size={18} color={C.primary} />
      </View>

      <TouchableOpacity
        onPress={() => setGroupPickerOpen(true)}
        style={{ flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 4, backgroundColor: C.surfaceAlt, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, marginBottom: 16 }}
      >
        <Text style={{ color: C.textSecondary, fontSize: 13 }}>{muscleGroup ?? "Muscle Group"}</Text>
        <ChevronDownIcon size={14} color={C.textSecondary} />
      </TouchableOpacity>

      {loading ? (
        <ActivityIndicator color={C.primary} style={{ marginTop: 20 }} />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: hp(4) }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} colors={[C.primary]} />}
        >
          {filtered.length === 0 ? (
            <Text style={{ color: C.textSecondary, textAlign: "center", marginTop: 20 }}>No exercises found.</Text>
          ) : (
            <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" }}>
              {filtered.map((ex) => (
                <TouchableOpacity
                  key={ex.id}
                  onPress={() => router.push(`/trainer/exercise-library/${ex.id}`)}
                  style={{ width: "48%", backgroundColor: C.surface, borderRadius: 14, padding: wp(3.5), marginBottom: wp(3) }}
                >
                  <Text style={{ color: C.textPrimary, fontWeight: "700", fontSize: 14 }} numberOfLines={1}>{ex.name}</Text>
                  <Text style={{ color: C.textSecondary, fontSize: 12, marginTop: 4 }} numberOfLines={1}>{ex.muscle_groups.join(", ")}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </ScrollView>
      )}

      <Modal visible={groupPickerOpen} transparent animationType="fade" onRequestClose={() => setGroupPickerOpen(false)}>
        <TouchableOpacity style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" }} activeOpacity={1} onPress={() => setGroupPickerOpen(false)}>
          <View style={{ backgroundColor: C.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 32 }}>
            <Text style={{ color: C.textPrimary, fontFamily: F.heading, fontSize: 18, marginBottom: 12 }}>Muscle Group</Text>
            <TouchableOpacity onPress={() => { setMuscleGroup(null); setGroupPickerOpen(false); }} style={{ paddingVertical: 12 }}>
              <Text style={{ color: !muscleGroup ? C.primary : C.textPrimary, fontWeight: !muscleGroup ? "700" : "400" }}>All</Text>
            </TouchableOpacity>
            {allGroups.map((g) => (
              <TouchableOpacity key={g} onPress={() => { setMuscleGroup(g); setGroupPickerOpen(false); }} style={{ paddingVertical: 12 }}>
                <Text style={{ color: muscleGroup === g ? C.primary : C.textPrimary, fontWeight: muscleGroup === g ? "700" : "400" }}>{g}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}
