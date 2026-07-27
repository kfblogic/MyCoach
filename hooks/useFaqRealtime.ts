// hooks/useFaqRealtime.ts
import { useEffect, useState, useMemo, useRef, useCallback } from "react";
import { supabase } from "@lib/supabase";

export type AppRole = "customer" | "trainer";

export type FAQ = {
  id: string;
  role: "customer" | "trainer" | "both";
  category: string;
  question: string;
  answer: string;
  is_trending: boolean;
  sort_order: number;
};

type State = {
  faqs: FAQ[];
  loading: boolean;
  error: string | null;
};

function applyChange(prev: FAQ[], payload: any): FAQ[] {
  const { eventType, new: newRow, old: oldRow } = payload;
  if (!eventType) return prev;

  switch (eventType) {
    case "INSERT": {
      const exists = prev.some((f) => f.id === newRow.id);
      if (exists) return prev;
      return [...prev, newRow as FAQ].sort(
        (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)
      );
    }
    case "UPDATE": {
      return prev
        .map((f) => (f.id === newRow.id ? (newRow as FAQ) : f))
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
    }
    case "DELETE": {
      const id = oldRow?.id;
      if (!id) return prev;
      return prev.filter((f) => f.id !== id);
    }
    default:
      return prev;
  }
}

export function useFaqRealtime(role: AppRole) {
  const [state, setState] = useState<State>({
    faqs: [],
    loading: true,
    error: null,
  });
  // ponytail: static channel topic collides across concurrent mounts — suffix per-instance
  const instanceId = useRef(Math.random().toString(36).slice(2)).current;

  const fetchFaqs = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const { data, error } = await supabase
        .from("faqs")
        .select("*")
        .eq("is_active", true)
        // role: both OR role == current role
        .or(`role.eq.both,role.eq.${role}`)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true });

      if (error) {
        logErrorToServer({
          error: error,
          tag: "useFaqRealtime:fetchFaqs"
        })
        setState((s) => ({
          ...s,
          loading: false,
          error: error.message ?? "Failed to load FAQ",
        }));
        return;
      }

      setState({
        faqs: (data ?? []) as FAQ[],
        loading: false,
        error: null,
      });
    } catch (e: any) {
      logErrorToServer({
        error: e,
        tag: "useFaqRealtime:fetchFaqs(catch)"
      })
      setState((s) => ({
        ...s,
        loading: false,
        error: e?.message ?? "Failed to load FAQ",
      }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role]);

  useEffect(() => {
    fetchFaqs();

    // Realtime subscription
    const channel = supabase
      .channel(`realtime:faqs:${instanceId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "faqs" },
        (payload) => {
          setState((prev) => ({
            ...prev,
            faqs: applyChange(prev.faqs, payload),
          }));
        }
      )
      .subscribe(() => {});

    return () => {
      supabase.removeChannel(channel);
    };
  }, [role]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const f of state.faqs) {
      set.add(f.category);
    }
    return Array.from(set).sort();
  }, [state.faqs]);

  const trendingFaqs = useMemo(
    () => state.faqs.filter((f) => f.is_trending),
    [state.faqs]
  );

  return {
    faqs: state.faqs,
    categories,
    trendingFaqs,
    loading: state.loading,
    error: state.error,
    reload: fetchFaqs,
  };
}
