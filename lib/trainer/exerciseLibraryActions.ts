// lib/trainer/exerciseLibraryActions.ts
import { supabase } from "@lib/supabase";

export type ExerciseStep = { title: string; description: string };
export type Exercise = {
  id: string;
  name: string;
  muscle_groups: string[];
  steps: ExerciseStep[];
};

export async function loadExercises(): Promise<Exercise[]> {
  const { data, error } = await supabase
    .from("exercises")
    .select("id, name, muscle_groups, steps")
    .order("name", { ascending: true });

  if (error) {
    logErrorToServer({ error, tag: "exerciseLibraryActions:loadExercises" });
    return [];
  }

  return (data ?? []) as Exercise[];
}

export async function loadExerciseById(id: string): Promise<Exercise | null> {
  const { data, error } = await supabase
    .from("exercises")
    .select("id, name, muscle_groups, steps")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    logErrorToServer({ error, tag: "exerciseLibraryActions:loadExerciseById" });
    return null;
  }

  return (data as Exercise) ?? null;
}
