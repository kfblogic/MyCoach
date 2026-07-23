// lib/i18n/store.ts
// Preferensi bahasa app (English default, bisa diganti Indonesia) — persisted lokal
// per-device. Dipakai lewat hook useTranslation() (lib/i18n/useTranslation.ts).
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";

export type Language = "en" | "id";

type LanguageState = {
  language: Language;
  setLanguage: (l: Language) => void;
};

export const useLanguageStore = create<LanguageState>()(
  persist(
    (set) => ({
      language: "en",
      setLanguage: (language) => set({ language }),
    }),
    { name: "app_language_v1", storage: createJSONStorage(() => AsyncStorage) }
  )
);
