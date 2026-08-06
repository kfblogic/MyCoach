// lib/verify/useServerDraft.ts
import { useEffect, useMemo, useRef } from "react";
import { supabase } from "@lib/supabase";
import { makeDebounce } from "./debounce";

// Bentuk draft yang kita simpan
export type DraftShape = {
  nik: string;
  name: string;
  age: string;
  birthDate: string;
  address: string;
  placeOfBirth: string;
  gender: string;
  rt: string;
  rw: string;
  village: string;
  city: string;
  province: string;
  postalCode: string;
};

type Options = {
  purpose?: "customer" | "trainer";
  initial: DraftShape;

  // dipakai untuk sinkron ke state lokal (Zustand / useState di form)
  onLocalLoad: (draft: DraftShape) => void;

  // baca & tulis ke lokal (store kamu)
  readLocal: () => Promise<DraftShape> | DraftShape;
  writeLocal: (draft: DraftShape) => Promise<void> | void;
};

/**
 * useServerDraft:
 * - initial load:
 *   1) baca draft lokal (store/AsyncStorage)
 *   2) cek draft server di tabel verification_drafts
 *   3) merge kalau ada, lalu panggil onLocalLoad(base)
 *
 * - kembalikan:
 *   - save(draft)    -> dipanggil setiap perubahan form (DEBOUNCED)
 *   - saveNow()      -> flush langsung (dipakai saat back/submit)
 */
export function useServerDraft({
  purpose = "customer",
  initial,
  onLocalLoad,
  readLocal,
  writeLocal,
}: Options) {
  // fungsi murni untuk upsert ke server
  const saveServer = useRef(
    async (payload: DraftShape) => {
      const { data: u } = await supabase.auth.getUser();
      const uid = u?.user?.id;
      if (!uid) return;

      await supabase
        .from("verification_drafts")
        .upsert(
          {
            user_id: uid,
            purpose,
            data: payload,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_id,purpose" }
        );
    }
  ).current;

  // bungkus dengan debounce
  const debounced = useMemo(
    () => makeDebounce(saveServer, 600),
    [purpose]
  );
  // makeDebounce harus mengembalikan { call, flush }

  // initial load: lokal dulu, lalu server override kalau ada
  useEffect(() => {
    (async () => {
      // 1. baca dari lokal (store/zustand/AsyncStorage)
      let base: DraftShape;
      try {
        const local = await readLocal();
        base = local ?? initial;
      } catch {
        base = initial;
      }

      // 2. cek server
      const { data: u } = await supabase.auth.getUser();
      const uid = u?.user?.id;

      if (uid) {
        const { data: row, error } = await supabase
          .from("verification_drafts")
          .select("data")
          .eq("user_id", uid)
          .eq("purpose", purpose)
          .maybeSingle();

        if (!error && row?.data) {
          // merge: server cuma isi field yang KOSONG di lokal — lokal (termasuk
          // hasil OCR yang baru saja ditulis) tidak boleh ketiban draft server lama.
          // Sebelumnya arah merge-nya kebalik (server selalu menang meski isinya
          // stale), jadi hasil OCR/edit lokal yang baru langsung ketutupan draft
          // server basi begitu form ini mount.
          const merged: DraftShape = { ...row.data };
          (Object.keys(base) as (keyof DraftShape)[]).forEach((k) => {
            if (base[k]) merged[k] = base[k];
          });
          base = merged;
          await writeLocal(base);
        }
      }

      // 3. push ke form lokal
      onLocalLoad(base);
    })();
  }, [purpose]);

  return {
    // panggil ini setiap onChange form → otomatis debounce ke server
    save: debounced.call,
    // panggil ini sebelum navigate back / submit → pastikan tersimpan
    saveNow: debounced.flush,
  };
}
