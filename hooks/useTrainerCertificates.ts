import { useCallback, useEffect, useState } from "react";
import { supabase } from "@lib/supabase";
import type { TrainerCertificate } from "@hooks/useSpecializationsRealtime";

export function useTrainerCertificates(trainerId: string | null) {
  const [certificates, setCertificates] = useState<TrainerCertificate[]>([]);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    if (!trainerId) {
      setCertificates([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const { data, error } = await supabase
      .from("trainer")
      .select("certificates")
      .eq("id", trainerId)
      .maybeSingle();

    if (error) {
      setCertificates([]);
      setLoading(false);
      return;
    }

    const certs = Array.isArray((data as any)?.certificates) ? ((data as any).certificates as TrainerCertificate[]) : [];
    setCertificates(certs);
    setLoading(false);
  }, [trainerId]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { certificates, loading, reload };
}
