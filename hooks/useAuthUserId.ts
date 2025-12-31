import { useEffect, useState } from "react";
import { supabase } from "@lib/supabase";

export function useAuthUserId() {
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => setUserId(user?.id ?? null));
  }, []);

  return userId;
}