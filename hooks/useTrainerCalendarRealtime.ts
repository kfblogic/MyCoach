// hooks/useTrainerCalendarRealtime.ts
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@lib/supabase";

type Session = { date: string; time: string };
export type TrainerCalRow = {
  id: string;
  customer_id: string;
  trainer_id: string;
  status: string;
  sessions: Session[];
  address: { name?: string; phone?: string; address?: string } | null;
  notes?: string | null;
  created_at: string;
};

export type TrainerCalItem = {
  id: string;
  status_raw: string;           // original dari DB
  status_group: "ongoing" | "upcoming";
  customer_name: string;        // dari profiles
  customer_phone?: string;      // opsional
  category_names: string[];     // opsional: dari trainer_specializations (kalau mau dipakai)
  sessions: Session[];
  first_date: string | null;    // YYYY-MM-DD
  nextDateTime: string | null;  // ISO lokal utk sorting (YYYY-MM-DDTHH:mm:00)
  address: { name?: string; phone?: string; address?: string } | null;
  notes?: string | null;
  created_at: string;
};

// ===== Helpers tanggal lokal (no UTC) =====
const toLocalIsoDate = (d: Date) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
};
const todayStr = () => toLocalIsoDate(new Date());

// "HH:MM" → {h,m}
const parseHM = (s: string) => {
  const up = s.trim().toUpperCase();
  if (up.endsWith("AM") || up.endsWith("PM")) {
    const [hm, ap] = up.split(" ");
    const [hh, mm] = hm.split(":");
    let h = parseInt(hh || "0", 10);
    const m = parseInt(mm || "0", 10);
    if (ap === "PM" && h < 12) h += 12;
    if (ap === "AM" && h === 12) h = 0;
    return { h, m };
  }
  const [hh, mm] = s.split(":");
  return { h: parseInt(hh || "0", 10), m: parseInt((mm || "0").slice(0, 2), 10) };
};

// Gabung tanggal "YYYY-MM-DD" + waktu "HH:MM" → Date (lokal)
const toLocalDateTime = (d: string, hm: string) => {
  const { h, m } = parseHM(hm);
  const x = new Date(`${d}T00:00:00`);
  x.setHours(h, m, 0, 0);
  return x;
};

const firstSessionDate = (sessions: Session[]) =>
  (sessions ?? [])
    .map((s) => s.date)
    .filter(Boolean)
    .sort()[0] ?? null;

const nextSessionDateTime = (sessions: Session[]) => {
  const now = new Date();
  const cand = (sessions ?? [])
    .map((s) => toLocalDateTime(s.date, s.time))
    .filter((dt) => dt.getTime() >= now.getTime())
    .sort((a, b) => a.getTime() - b.getTime())[0];
  return cand ? `${toLocalIsoDate(cand)}T${String(cand.getHours()).padStart(2, "0")}:${String(cand.getMinutes()).padStart(2, "0")}:00` : null;
};

const computeGroup = (status: string, sessions: Session[]): "ongoing" | "upcoming" | "other" => {
  const t = todayStr();
  const hasToday = sessions.some((s) => s.date === t);
  if (hasToday) return "ongoing";
  const hasFutureOrToday = sessions.some((s) => s.date >= t);
  if (hasFutureOrToday) return "upcoming";
  return "other";
};

export function useTrainerCalendarRealtime() {
  const [items, setItems] = useState<TrainerCalItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      // auth → trainer id
      const { data: auth } = await supabase.auth.getUser();
      const trainerId = auth.user?.id;
      if (!trainerId) {
        setItems([]);
        return;
      }

      // ambil bookings milik trainer
      const { data: rows, error } = await supabase
        .from("bookings")
        .select("id, customer_id, trainer_id, status, sessions, address, notes, created_at")
        .eq("trainer_id", trainerId);

      if (error) {
        console.error("load trainer bookings error", error);
        setItems([]);
        return;
      }

      // ambil profil customer
      const customerIds = Array.from(new Set((rows ?? []).map((r) => r.customer_id)));
      let namesById = new Map<string, { name: string; phone?: string }>();
      if (customerIds.length) {
        const { data: profiles, error: pErr } = await supabase
          .from("profiles")
          .select("id, full_name, phone")
          .in("id", customerIds);
        if (pErr) console.error("profiles error", pErr);
        namesById = new Map(
          (profiles ?? []).map((p: any) => [p.id, { name: p.full_name || "Customer", phone: p.phone || undefined }])
        );
      }

      // hitung & petakan
      const t = todayStr();
      const toNormalize: string[] = [];

      const mapped: TrainerCalItem[] = (rows ?? []).map((r) => {
        const group = computeGroup(r.status, r.sessions ?? []);
        if (group === "ongoing" && r.status !== "ongoing") {
          // tandai perlu normalisasi (update ke DB)
          toNormalize.push(r.id);
        }

        return {
          id: r.id,
          status_raw: r.status,
          status_group: group === "other" ? ("upcoming" as any) : group, // akan disaring di bawah
          customer_name: namesById.get(r.customer_id)?.name || "Customer",
          customer_phone: namesById.get(r.customer_id)?.phone,
          category_names: [], // opsional kalau mau join kategori trainer
          sessions: r.sessions ?? [],
          first_date: firstSessionDate(r.sessions ?? []),
          nextDateTime: nextSessionDateTime(r.sessions ?? []),
          address: r.address ?? null,
          notes: r.notes ?? null,
          created_at: r.created_at,
        };
      });

      // persist: set 'ongoing' bila ada sesi hari ini
      if (toNormalize.length) {
        const updates = toNormalize.map((id) =>
          supabase.from("bookings").update({ status: "ongoing" }).eq("id", id)
        );
        await Promise.allSettled(updates);
      }

      // Filter hanya ongoing & upcoming
      const filtered = mapped.filter((m) => m.status_group === "ongoing" || m.status_group === "upcoming");

      // Urutkan dari jadwal terdekat
      const sorted = filtered.sort((a, b) => {
        const A = a.nextDateTime ? new Date(a.nextDateTime).getTime() : Number.MAX_SAFE_INTEGER;
        const B = b.nextDateTime ? new Date(b.nextDateTime).getTime() : Number.MAX_SAFE_INTEGER;
        return A - B;
      });

      setItems(sorted);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const ch = supabase
      .channel("realtime-trainer-bookings")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "bookings" },
        () => load()
      )
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [load]);

  // helper utk aksis
  const requestCancel = useCallback(async (bookingId: string) => {
    // tandai status di DB (jangan dipakai untuk ongoing)
    const { error } = await supabase
      .from("bookings")
      .update({
        status: "cancel_requested",
        notes: `Cancel requested by trainer at ${new Date().toLocaleString()}`,
      })
      .eq("id", bookingId);
    if (error) throw error;
  }, []);

  return { items, loading, reload: load, requestCancel };
}
