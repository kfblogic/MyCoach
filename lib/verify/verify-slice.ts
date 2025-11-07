// lib/verify-slice.ts
import { supabase } from "@lib/supabase";
import { useVerifyStore } from "@lib/verify/verify-store";

/** Trim state lokal supaya hanya menyisakan slice milik user aktif */
export async function keepOnlyActiveUserSlice() {
  const { data } = await supabase.auth.getUser();
  const uid = data.user?.id;
  if (!uid) return;

  // Hapus slice user lain di memori
  (useVerifyStore.setState as any)((s: any) => ({
    byUser: s.byUser?.[uid] ? { [uid]: s.byUser[uid] } : {},
  }));

  // Sinkronkan ke storage persist (SecureStore/AsyncStorage)
  const anyStore = useVerifyStore as any;
  await anyStore?.persist?.flush?.();     // optional (kalau ada)
  await anyStore?.persist?.rehydrate?.(); // pastikan cache on-disk ikut terupdate
}

/** Versi kalau kamu sudah tahu uid (opsional) */
export function keepOnlySliceForUid(uid: string) {
  if (!uid) return;
  (useVerifyStore.setState as any)((s: any) => ({
    byUser: s.byUser?.[uid] ? { [uid]: s.byUser[uid] } : {},
  }));
  const anyStore = useVerifyStore as any;
  Promise.resolve().then(() => anyStore?.persist?.rehydrate?.());
}
