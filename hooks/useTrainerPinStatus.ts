2// hooks/useTrainerPinStatus.ts
import { useEffect, useState, useCallback } from "react";
import { supabase } from "@lib/supabase";

export function useTrainerPinStatus() {
  const [hasPin, setHasPin] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      setLoading(true);

      const { data, error } = await supabase.rpc("trainer_has_pin");
      if (error) {
        logErrorToServer({
          error: error,
          tag: "useTrainerPinStatus:load"
        })
        setHasPin(false);
        return;
      }
      setHasPin(Boolean(data));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return { hasPin, loading, reload: load };
}
