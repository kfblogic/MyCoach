import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { supabase } from "@lib/supabase";

async function getUid(): Promise<string | null> {
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
}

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

export type VerifyDraft = {
  nik: string;
  name: string;
  age: string;
  birthDate: string;
  address: string;
  // trainer-only (Figma "Verify Your Details") — ignored/unused by customer purpose
  placeOfBirth: string;
  gender: string;
  rt: string;
  rw: string;
  village: string;
  city: string;
  province: string;
  postalCode: string;
};

const initialDraft: VerifyDraft = {
  nik: "",
  name: "",
  age: "",
  birthDate: "",
  address: "",
  placeOfBirth: "",
  gender: "",
  rt: "",
  rw: "",
  village: "",
  city: "",
  province: "",
  postalCode: "",
};

type PerUserSlice = {
  ktpUri: string | null;
  faceUri: string | null;
  draft: VerifyDraft;
};

type PersistShape = {
  byUser: Record<string, PerUserSlice>;
};

const emptySlice: PerUserSlice = {
  ktpUri: null,
  faceUri: null,
  draft: { ...initialDraft },
};

type VerifyState = {
  byUser: Record<string, PerUserSlice>;
  currentUid: string | null;

  // current user view (dipakai langsung di komponen)
  ktpUri: string | null;
  faceUri: string | null;
  draft: VerifyDraft;

  loadForCurrentUser: () => Promise<void>;
  getSliceForUid: () => Promise<PerUserSlice>;

  setKtpUri: (u: string | null) => Promise<void>;
  setFaceUri: (u: string | null) => Promise<void>;
  setDraftField: <K extends keyof VerifyDraft>(k: K, v: VerifyDraft[K]) => Promise<void>;
  setDraft: (d: Partial<VerifyDraft>) => Promise<void>;
  reset: () => Promise<void>;
};

const storageForPlatform =
  Platform.OS === "ios" || Platform.OS === "android"
    ? createJSONStorage(() => SecureStorage)
    : undefined;

export const useVerifyStore = create<VerifyState>()(
  persist(
    (set, get) => ({
      byUser: {},
      currentUid: null,
      ktpUri: null,
      faceUri: null,
      draft: { ...initialDraft },

      loadForCurrentUser: async () => {
        const uid = await getUid();
        if (!uid) return;
        const s = get();
        const slice = s.byUser[uid] || { ...emptySlice };
        set({
          currentUid: uid,
          ktpUri: slice.ktpUri,
          faceUri: slice.faceUri,
          draft: slice.draft || { ...initialDraft },
        });
      },

      getSliceForUid: async () => {
        const uid = await getUid();
        if (!uid) return { ...emptySlice };
        const s = get();
        return s.byUser[uid] || { ...emptySlice };
      },

      setKtpUri: async (u) => {
        const uid = await getUid();
        set((s) => {
          if (!uid) {
            return { ktpUri: u };
          }
          const prev = s.byUser[uid] || { ...emptySlice };
          const next: PerUserSlice = { ...prev, ktpUri: u };
          return {
            byUser: { ...s.byUser, [uid]: next },
            currentUid: uid,
            ktpUri: next.ktpUri,
          };
        });
      },

      setFaceUri: async (u) => {
        const uid = await getUid();
        set((s) => {
          if (!uid) {
            return { faceUri: u };
          }
          const prev = s.byUser[uid] || { ...emptySlice };
          const next: PerUserSlice = { ...prev, faceUri: u };
          return {
            byUser: { ...s.byUser, [uid]: next },
            currentUid: uid,
            faceUri: next.faceUri,
          };
        });
      },

      setDraftField: async (k, v) => {
        const uid = await getUid();
        set((s) => {
          if (!uid) {
            const nextDraft = { ...s.draft, [k]: v };
            return { draft: nextDraft };
          }
          const prev = s.byUser[uid] || { ...emptySlice };
          const nextDraft: VerifyDraft = { ...prev.draft, [k]: v };
          const next: PerUserSlice = { ...prev, draft: nextDraft };
          return {
            byUser: { ...s.byUser, [uid]: next },
            currentUid: uid,
            draft: next.draft,
          };
        });
      },

      setDraft: async (d) => {
        const uid = await getUid();
        set((s) => {
          if (!uid) {
            const nextDraft = { ...s.draft, ...d };
            return { draft: nextDraft };
          }
          const prev = s.byUser[uid] || { ...emptySlice };
          const nextDraft: VerifyDraft = { ...prev.draft, ...d };
          const next: PerUserSlice = { ...prev, draft: nextDraft };
          return {
            byUser: { ...s.byUser, [uid]: next },
            currentUid: uid,
            draft: next.draft,
          };
        });
      },

      reset: async () => {
        const uid = await getUid();
        set((s) => {
          if (!uid) {
            return {
              draft: { ...initialDraft },
              ktpUri: null,
              faceUri: null,
            };
          }
          const nextByUser = { ...s.byUser, [uid]: { ...emptySlice } };
          return {
            byUser: nextByUser,
            draft: { ...initialDraft },
            ktpUri: null,
            faceUri: null,
          };
        });
      },
    }),
    {
      name: "verify-draft-v2",
      version: 1,
      storage: storageForPlatform,
      partialize: (s): PersistShape => ({
        byUser: s.byUser || {},
      }),
    }
  )
);
