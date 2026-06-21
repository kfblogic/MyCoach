// hooks/customer/useWorkoutLocation.ts
import { useCallback, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

export const WORKOUT_LOCATION_KEY = "customer_selected_workout_location_v1";

export type WorkoutLocation = {
  id?: string;
  placeName?: string;
  addressDetail?: string;
  fullAddress?: string;
  latitude: number;
  longitude: number;
  isManual?: boolean;
  updatedAt?: number;
};

export function useWorkoutLocation() {
  const [location, setLocation] = useState<WorkoutLocation | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const raw = await AsyncStorage.getItem(WORKOUT_LOCATION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as WorkoutLocation;
        if (typeof parsed.latitude === "number" && typeof parsed.longitude === "number") {
          setLocation(parsed);
          return;
        }
      }
      setLocation(null);
    } catch {
      setLocation(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return { location, loading, reload: load };
}
