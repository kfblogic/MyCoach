// hooks/customer/useWorkoutLocation.ts
import { useCallback, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "expo-router";

export const WORKOUT_LOCATION_KEY = "customer_selected_workout_location_v1";

export type WorkoutLocation = {
  id?: string;
  placeName?: string;
  addressDetail?: string;
  fullAddress?: string;
  latitude: number;
  longitude: number;
  /** Catatan patokan yang tersimpan pada alamat (Figma Choose Address). */
  note?: string;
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

  // Lokasi dipilih di layar LAIN (Choose Address / location picker) lalu layar ini
  // muncul kembali. Tanpa reload saat fokus, consumer yang sudah ter-mount (mis.
  // Checkout) tetap memegang nilai lama dan menampilkan "No address selected"
  // padahal lokasinya sudah tersimpan.
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  return { location, loading, reload: load };
}

/**
 * Menetapkan lokasi latihan aktif. Dipakai dua jalur yang dikehendaki Figma:
 *  - memilih salah satu Saved Address (bawa id, isManual=false)
 *  - memilih titik langsung tanpa menyimpan (tanpa id, isManual=true)
 * Semua consumer lain cukup membaca latitude/longitude, jadi keduanya setara.
 */
export async function setWorkoutLocation(loc: WorkoutLocation) {
  await AsyncStorage.setItem(WORKOUT_LOCATION_KEY, JSON.stringify({ ...loc, updatedAt: Date.now() }));
}
