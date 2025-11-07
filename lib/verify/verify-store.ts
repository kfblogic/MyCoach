// lib/verify-store.ts
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { supabase } from "@lib/supabase";

async function getUid(): Promise<string | null> {
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
}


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

type PerUserSlice = {
  ktpUri?: string | null;
  faceUri?: string | null;
  draft: VerifyDraft;
};
type PersistShape = {
  byUser: Record<string, PerUserSlice>;
};

const emptySlice: PerUserSlice = { ktpUri: null, faceUri: null, draft: { ...initialDraft } };

// NOTE: SecureStore hanya ada di native; kalau web, fallback ke memory supaya tidak error
const storageForPlatform =
  Platform.OS === "ios" || Platform.OS === "android"
    ? createJSONStorage(() => SecureStorage)
    : undefined; // (biarkan undefined untuk web/dev tools; atau buat memory adapter)

export const useVerifyStore = create<VerifyState>()(
  persist(
    (set, get) => ({
      // Hapus field langsung, kita akan akses via helper:
      // ktpUri, faceUri, draft disimpan di persist.byUser[uid]
      
      setKtpUri: async (u: any) => {
        const uid = await getUid(); if (!uid) return;
        set((s:any) => ({
          byUser: { 
            ...(s.byUser || {}), 
            [uid]: { ...(s.byUser?.[uid] || emptySlice), ktpUri: u } 
          }
        }));
      },
      setFaceUri: async (u: any) => {
        const uid = await getUid(); if (!uid) return;
        set((s:any) => ({
          byUser: { 
            ...(s.byUser || {}), 
            [uid]: { ...(s.byUser?.[uid] || emptySlice), faceUri: u } 
          }
        }));
      },

      // helper selector untuk komponen supaya gampang ambil data per-uid
      getSliceForUid: async () => {
        const uid = await getUid(); if (!uid) return emptySlice;
        const s:any = get();
        return s.byUser?.[uid] || emptySlice;
      },

      setDraftField: async (k: any, v: any) => {
        const uid = await getUid(); if (!uid) return;
        set((s:any) => {
          const cur = s.byUser?.[uid] || emptySlice;
          return {
            byUser: {
              ...(s.byUser || {}),
              [uid]: { ...cur, draft: { ...cur.draft, [k]: v } },
            }
          };
        });
      },
      setDraft: async (d: any) => {
        const uid = await getUid(); if (!uid) return;
        set((s:any) => {
          const cur = s.byUser?.[uid] || emptySlice;
          return {
            byUser: {
              ...(s.byUser || {}),
              [uid]: { ...cur, draft: { ...cur.draft, ...d } },
            }
          };
        });
      },

      reset: async () => {
        const uid = await getUid(); if (!uid) return;
        set((s:any) => ({
          byUser: { ...(s.byUser || {}), [uid]: { ...emptySlice } }
        }));
      },
    }),
    {
      name: "verify-draft-v2",
      version: 1,
      storage: storageForPlatform,
      partialize: (state:any) => ({ byUser: state.byUser || {} } as PersistShape),
    }
  )
);
