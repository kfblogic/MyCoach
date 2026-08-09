// hooks/customer/usePointTopup.ts
// Top Up Poin: buat transaksi Pakasir lewat edge function, lalu pantau baris
// `payments` untuk order_id tersebut (kredit poin dilakukan webhook, bukan app).
import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@lib/supabase";
import { logErrorToServer } from "@lib/errorLogger";

export type TopupComputed = {
  points: number;
  subtotal: number;
  service_fee: number;
  tax: number;
  total: number;
};

export type CreatedTopup = {
  payment_id: string;
  order_id: string;
  redirect_url: string;
  computed: TopupComputed;
};

export function useCreatePointTopup() {
  const [creating, setCreating] = useState(false);

  const createTopup = useCallback(async (customerId: string, points: number): Promise<CreatedTopup | null> => {
    try {
      setCreating(true);
      const { data, error } = await supabase.functions.invoke("create-pakasir-topup-payment", {
        body: { customer_id: customerId, points },
      });

      if (error || !data?.redirect_url) {
        logErrorToServer({ error: error ?? data, tag: "useCreatePointTopup:invoke" });
        return null;
      }

      return data as CreatedTopup;
    } finally {
      setCreating(false);
    }
  }, []);

  return { createTopup, creating };
}

export type TopupStatus = "pending_payment" | "paid" | "cancelled" | "unknown";

/** Pantau status pembayaran top up (polling ringan + realtime pada baris payments). */
export function useTopupStatus(orderId?: string | null) {
  const [status, setStatus] = useState<TopupStatus>("unknown");
  const [points, setPoints] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  // ponytail: topik channel statis bentrok antar mount — beri sufiks per-instance
  const instanceId = useRef(Math.random().toString(36).slice(2)).current;

  const load = useCallback(async () => {
    if (!orderId) return;
    const { data, error } = await supabase
      .from("payments")
      .select("status, subtotal_amount")
      .eq("order_id", orderId)
      .maybeSingle();

    if (error) {
      logErrorToServer({ error, tag: "useTopupStatus:load" });
      setLoading(false);
      return;
    }

    if (data) {
      setStatus((data.status as TopupStatus) ?? "unknown");
      setPoints(Math.floor(Number(data.subtotal_amount ?? 0) / 1000));
    }
    setLoading(false);
  }, [orderId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!orderId) return;

    const channel = supabase
      .channel(`topup-payment:${orderId}:${instanceId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "payments", filter: `order_id=eq.${orderId}` },
        () => void load()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [orderId, instanceId, load]);

  return { status, points, loading, reload: load };
}
