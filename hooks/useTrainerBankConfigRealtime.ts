// hooks/useTrainerBankConfigRealtime.ts
import { useEffect, useState, useCallback } from "react";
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
  const [config, setConfig] = useState<TrainerBankConfig | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      setLoading(true);

      const {
        data: { user },
        error: userErr,
      } = await supabase.auth.getUser();

      if (userErr || !user) {
        setConfig(null);
        return;
      }

      const { data, error } = await supabase
        .from("trainer_bank_accounts")
        .select("*")
        .eq("trainer_id", user.id)
        .maybeSingle();

      if (error) {
        logErrorToServer({
          error: error,
          tag: "useTrainerBankConfigRealtime:load"
        })
        setConfig(null);
        return;
      }

      setConfig(data as TrainerBankConfig | null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();

    let channel = supabase
      .channel("realtime-trainer-bank-accounts")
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

  return {
    config,
    loading,
    reload: load,
  };
}
