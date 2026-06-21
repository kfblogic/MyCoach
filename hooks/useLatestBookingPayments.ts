import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@lib/supabase";

export type LatestPayment = {
  booking_id: string;
  status: string;
  redirect_url: string | null;
  subtotal_amount: number;
  tax_amount: number;
  service_fee: number;
  total_amount: number;
  created_at: string;
};

export const useLatestBookingPayments = (bookingIds: string[]) => {
  const idsKey = useMemo(() => bookingIds.slice().sort().join(","), [bookingIds]);
  const [loading, setLoading] = useState(false);
  const [map, setMap] = useState<Record<string, LatestPayment | null>>({});

  const reload = useCallback(async () => {
    if (!bookingIds?.length) {
      setMap({});
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("payments")
        .select(
          "booking_id,status,redirect_url,subtotal_amount,tax_amount,service_fee,total_amount,created_at"
        )
        .in("booking_id", bookingIds)
        .order("created_at", { ascending: false });

      if (error) {
        setLoading(false);
        return;
      }

      const next: Record<string, LatestPayment | null> = {};
      for (const row of data || []) {
        const bid = String((row as any).booking_id);
        if (next[bid]) continue;
        next[bid] = {
          booking_id: bid,
          status: String((row as any).status ?? ""),
          redirect_url: (row as any).redirect_url ?? null,
          subtotal_amount: Number((row as any).subtotal_amount ?? 0),
          tax_amount: Number((row as any).tax_amount ?? 0),
          service_fee: Number((row as any).service_fee ?? 0),
          total_amount: Number((row as any).total_amount ?? 0),
          created_at: String((row as any).created_at ?? ""),
        };
      }

      for (const id of bookingIds) if (!(id in next)) next[id] = null;
      setMap(next);
    } finally {
      setLoading(false);
    }
  }, [bookingIds]);

  useEffect(() => {
    reload();

    if (!bookingIds?.length) return;
    
    const channel = supabase
      .channel(`rt-payments-latest-${Math.random()}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "payments" },
        () => reload()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [idsKey, reload]);

  return { loading, map, reload };
};
