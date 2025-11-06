// lib/verify-store.ts
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

// Adapter minimal agar shape-nya seperti Web Storage
const SecureStorage = {
  getItem: async (key: string) => {
    try { return await SecureStore.getItemAsync(key); }
    catch { return null; }
  },
  setItem: async (key: string, value: string) => {
    try {
      await SecureStore.setItemAsync(key, value, {
        keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
      });
    } catch {}
  },
  removeItem: async (key: string) => {
    try { await SecureStore.deleteItemAsync(key); } catch {}
  },
};

type VerifyDraft = {
  nik: string; name: string; age: string; birthDate: string; address: string;
};

type VerifyState = {
  ktpUri?: string | null;
  faceUri?: string | null;
  setKtpUri: (u: string | null) => void;
  setFaceUri: (u: string | null) => void;

  draft: VerifyDraft;
  setDraftField: <K extends keyof VerifyDraft>(k: K, v: VerifyDraft[K]) => void;
  setDraft: (d: Partial<VerifyDraft>) => void;

  reset: () => void;
};

const initialDraft: VerifyDraft = {
  nik: "", name: "", age: "", birthDate: "", address: "",
};

// NOTE: SecureStore hanya ada di native; kalau web, fallback ke memory supaya tidak error
const storageForPlatform =
  Platform.OS === "ios" || Platform.OS === "android"
    ? createJSONStorage(() => SecureStorage)
    : undefined; // (biarkan undefined untuk web/dev tools; atau buat memory adapter)

export const useVerifyStore = create<VerifyState>()(
  persist(
    (set) => ({
      ktpUri: null,
      faceUri: null,
      setKtpUri: (u) => set({ ktpUri: u }),
      setFaceUri: (u) => set({ faceUri: u }),

      draft: { ...initialDraft },
      setDraftField: (k, v) => set((s) => ({ draft: { ...s.draft, [k]: v } })),
      setDraft: (d) => set((s) => ({ draft: { ...s.draft, ...d } })),

      reset: () =>
        set({
          ktpUri: null,
          faceUri: null,
          draft: { ...initialDraft },
        }),
    }),
    {
      name: "verify-draft-v1",
      version: 2, // bump versi supaya rehydrate ulang dengan adapter baru
      storage: storageForPlatform, // <— penting: kalau tidak di-set, akan “unavailable”
      // optional: migrate dari versi lama
      migrate: async (persisted, ver) => persisted as any,
      partialize: (state) => ({
        // kalau mau batasi apa saja yang dipersist
        ktpUri: state.ktpUri,
        faceUri: state.faceUri,
        draft: state.draft,
      }),
    }
  )
);
