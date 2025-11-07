// lib/verify/useServerDraft.ts
import { useEffect, useMemo, useRef } from "react";
import { supabase } from "@lib/supabase";

type DraftShape = {
  nik: string;
  name: string;
  age: string;
  birthDate: string;
  address: string;
};

type Options = {
  purpose?: "customer" | "trainer";
  initial: DraftShape;
  onLocalLoad: (draft: DraftShape) => void;     // set local form
  readLocal: () => Promise<DraftShape>;         // read from local store (per-account slice)
  writeLocal: (draft: DraftShape) => Promise<void> | void; // write to local store
};

function debounce<F extends (...args: any[]) => void>(fn: F, ms = 600) {
  let t: any;
  return (...args: any[]) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
}

export function useServerDraft({ purpose = "customer", initial, onLocalLoad, readLocal, writeLocal }: Options) {
  const upsertServerDraft = useMemo(
    () =>
      debounce(async (payload: DraftShape) => {
        const { data: u } = await supabase.auth.getUser();
        const uid = u.user?.id;
        if (!uid) return;

        // upsert (user_id, purpose) unique
        await supabase.from("verification_drafts").upsert({
          user_id: uid,
          purpose,
          data: payload,
          updated_at: new Date().toISOString(),
        }, { onConflict: "user_id,purpose" });
      }, 600),
    [purpose]
  );

  // initial load: local slice, lalu server (server override)
  useEffect(() => {
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      const uid = u.user?.id;
      const local = await readLocal();
      let base = local ?? initial;

      if (uid) {
        const { data: row } = await supabase
          .from("verification_drafts")
          .select("data")
          .eq("user_id", uid)
          .eq("purpose", purpose)
          .maybeSingle();

        if (row?.data) {
          base = { ...base, ...row.data };
          await writeLocal(base);
        }
      }
      onLocalLoad(base);
    })();
  }, [purpose]);

  return { upsertServerDraft };
}
