// hooks/useCoachReviews.ts
// Review coach = `training_feedbacks` (tabel `trainer_reviews` tidak pernah
// diisi alur mana pun). Dipakai Coach Profile (10 teratas) dan layar "See All".
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@lib/supabase";
import { logErrorToServer } from "@lib/errorLogger";
import { queryWithFallback } from "@lib/db/gracefulQuery";

export type CoachReview = {
  id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  category_name?: string | null;
  customer_name: string;
  customer_avatar: string | null;
  /** Selalu kosong: foto sesi bersifat privat (bucket training-session-photos), tidak tampil di review publik. */
  photos: string[];
};

export async function fetchCoachReviews(params: {
  trainerId: string;
  limit?: number;
  offset?: number;
}): Promise<{ reviews: CoachReview[]; total: number }> {
  const { trainerId, limit = 10, offset = 0 } = params;

  const COLS =
    "id, trainer_rating, trainer_feedback, created_at, customer_id, booking_id, session_date, session_time";

  // Ulasan yang disembunyikan admin tidak dihapus (masih jadi bukti bila ada
  // sengketa), tapi tidak ikut tampil. Kolom `hidden_at` baru ada setelah
  // migrasi moderasi; sebelum itu tidak ada yang tersembunyi, jadi menjatuhkan
  // filternya menghasilkan daftar yang sama benarnya.
  const { data, count, error } = await queryWithFallback<any[]>(
    "training_feedbacks.hidden_at",
    () =>
      supabase
        .from("training_feedbacks")
        .select(COLS, { count: "exact" })
        .is("hidden_at", null)
        .eq("trainer_id", trainerId)
        .order("created_at", { ascending: false })
        .range(offset, offset + limit - 1),
    () =>
      supabase
        .from("training_feedbacks")
        .select(COLS, { count: "exact" })
        .eq("trainer_id", trainerId)
        .order("created_at", { ascending: false })
        .range(offset, offset + limit - 1)
  );

  if (error) throw error;

  const rows = data ?? [];
  const customerIds = Array.from(new Set(rows.map((r: any) => r.customer_id).filter(Boolean)));
  const bookingIds = Array.from(new Set(rows.map((r: any) => r.booking_id).filter(Boolean)));

  const [{ data: profs }, { data: bks }] = await Promise.all([
    customerIds.length
      ? supabase.from("profiles_public").select("id, full_name, avatar_url").in("id", customerIds)
      : Promise.resolve({ data: [] as any[] }),
    bookingIds.length
      ? supabase.from("bookings").select("id, service_category_id").in("id", bookingIds)
      : Promise.resolve({ data: [] as any[] }),
  ]);

  const categoryIds = Array.from(new Set((bks ?? []).map((b: any) => b.service_category_id).filter(Boolean)));
  const { data: cats } = categoryIds.length
    ? await supabase.from("service_categories").select("id, name").in("id", categoryIds)
    : { data: [] as any[] };

  const profileMap = new Map<string, any>((profs ?? []).map((p: any) => [p.id, p]));
  const catByBooking = new Map(
    (bks ?? []).map((b: any) => [
      b.id,
      (cats ?? []).find((c: any) => c.id === b.service_category_id)?.name ?? null,
    ])
  );

  return {
    total: count ?? 0,
    reviews: rows.map((r: any) => ({
      id: r.id,
      rating: r.trainer_rating,
      comment: r.trainer_feedback,
      created_at: r.created_at,
      category_name: r.booking_id ? catByBooking.get(r.booking_id) ?? null : null,
      customer_name: profileMap.get(r.customer_id)?.full_name ?? "Customer",
      customer_avatar: profileMap.get(r.customer_id)?.avatar_url ?? null,
      photos: [],
    })),
  };
}

const PAGE_SIZE = 10;

export function useCoachReviews(trainerId?: string) {
  const [reviews, setReviews] = useState<CoachReview[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const load = useCallback(async () => {
    if (!trainerId) return;
    try {
      setLoading(true);
      const res = await fetchCoachReviews({ trainerId, limit: PAGE_SIZE, offset: 0 });
      setReviews(res.reviews);
      setTotal(res.total);
    } catch (error) {
      logErrorToServer({ error, tag: "useCoachReviews:load" });
    } finally {
      setLoading(false);
    }
  }, [trainerId]);

  useEffect(() => {
    void load();
  }, [load]);

  const loadMore = useCallback(async () => {
    if (!trainerId || loadingMore || reviews.length >= total) return;
    try {
      setLoadingMore(true);
      const res = await fetchCoachReviews({ trainerId, limit: PAGE_SIZE, offset: reviews.length });
      setReviews((prev) => [...prev, ...res.reviews]);
      setTotal(res.total);
    } catch (error) {
      logErrorToServer({ error, tag: "useCoachReviews:loadMore" });
    } finally {
      setLoadingMore(false);
    }
  }, [trainerId, reviews.length, total, loadingMore]);

  return { reviews, total, loading, loadingMore, loadMore, reload: load };
}
