// hooks/useTrainerBankConfigRealtime.ts
import { useEffect, useState, useCallback, useRef } from "react";
import { supabase } from "@lib/supabase";

export type TrainerBankConfig = {
  id: string;
  trainer_id: string;
  bank_code: string;
  bank_name: string;
  account_number: string;
  account_holder: string;
  created_at: string;
  updated_at: string;
};

export function useTrainerBankConfigRealtime() {
  const [accounts, setAccounts] = useState<TrainerBankConfig[]>([]);
  const [loading, setLoading] = useState(true);
  // ponytail: static channel topic collides across concurrent mounts — suffix per-instance
  const instanceId = useRef(Math.random().toString(36).slice(2)).current;

  const load = useCallback(async () => {
    try {
      setLoading(true);

      const {
        data: { user },
        error: userErr,
      } = await supabase.auth.getUser();

      if (userErr || !user) {
        setAccounts([]);
        return;
      }

      const { data, error } = await supabase
        .from("trainer_bank_accounts")
        .select("*")
        .eq("trainer_id", user.id)
        .order("created_at", { ascending: true });

      if (error) {
        logErrorToServer({
          error: error,
          tag: "useTrainerBankConfigRealtime:load"
        })
        setAccounts([]);
        return;
      }

      setAccounts((data ?? []) as TrainerBankConfig[]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();

    let channel = supabase
      .channel(`realtime-trainer-bank-accounts:${instanceId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "trainer_bank_accounts",
        },
        () => {
          load();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [load]);

  const create = useCallback(async (payload: { bank_code: string; bank_name: string; account_number: string; account_holder: string }) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("Tidak ada sesi trainer.");
    const { error } = await supabase.from("trainer_bank_accounts").insert({ trainer_id: user.id, ...payload });
    if (error) throw error;
  }, []);

  const update = useCallback(async (id: string, payload: { bank_code: string; bank_name: string; account_number: string; account_holder: string }) => {
    const { error } = await supabase.from("trainer_bank_accounts").update(payload).eq("id", id);
    if (error) throw error;
  }, []);

  const remove = useCallback(async (id: string) => {
    const { error } = await supabase.from("trainer_bank_accounts").delete().eq("id", id);
    if (error) throw error;
  }, []);

  return {
    accounts,
    // Dipakai layar lain yang cuma butuh 1 akun (Withdraw payment step default) — akun pertama.
    config: accounts[0] ?? null,
    loading,
    reload: load,
    create,
    update,
    remove,
  };
}
