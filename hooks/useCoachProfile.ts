// hooks/useCoachProfile.ts
// Semua data yang dibutuhkan halaman profil seorang coach, di-keyed by trainerId.
// Dipakai customer (Figma "Coach Profile") — logikanya diangkat dari
// app/trainer/profile-preview/index.tsx yang memuat data yang sama untuk dirinya
// sendiri. TODO: migrasikan layar trainer itu ke hook ini juga supaya query-nya
// tidak dobel (belum dilakukan supaya layar yang sudah terverifikasi tidak
// berubah di pass yang sama).
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@lib/supabase";
import { logErrorToServer } from "@lib/errorLogger";
import { useSpecializationsRealtime } from "@hooks/useSpecializationsRealtime";
import { useTrainerAvailabilityRealtime } from "@hooks/trainer/useTrainerAvailabilityRealtime";
import { loadTrainerCertificates, type CertItem } from "@lib/trainer/certificateActions";
import { loadTrainerVideos, type TrainerVideo } from "@lib/trainer/videoActions";
import { loadTrainerPhotos, type TrainerPhoto } from "@lib/trainer/photoActions";

export type CoachReview = {
  id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  category_name?: string | null;
  customer_name: string;
  customer_avatar: string | null;
};

export type CoachService = {
  id: string;
  categoryId: string | null;
  categoryName: string;
  price: number | null;
  durationMinutes: number;
  bookingTypes: string[];
};

export type CoachBasics = {
  fullName: string;
  avatarUrl: string | null;
  bio: string | null;
  rating: number | null;
  yearsExperience: string | null;
  city: string | null;
  instagram: string | null;
  tiktok: string | null;
  youtube: string | null;
};

export function useCoachProfile(trainerId?: string) {
  const { items: specItems, reload: reloadSpecs } = useSpecializationsRealtime(trainerId);
  const { items: availabilityItems, reload: reloadAvailability } = useTrainerAvailabilityRealtime(trainerId);

  const [basics, setBasics] = useState<CoachBasics | null>(null);
  const [certificates, setCertificates] = useState<CertItem[]>([]);
  const [reviews, setReviews] = useState<CoachReview[]>([]);
  const [reviewCount, setReviewCount] = useState(0);
  const [videos, setVideos] = useState<TrainerVideo[]>([]);
  const [photos, setPhotos] = useState<TrainerPhoto[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(
    async (silent = false) => {
      if (!trainerId) return;
      if (!silent) setLoading(true);
      try {
        const [{ data: trainerRow }, { data: profileRow }, { data: verif }] = await Promise.all([
          supabase
            .from("trainer")
            .select("rating, years_experience, instagram_handle, tiktok_handle, youtube_handle")
            .eq("id", trainerId)
            .maybeSingle(),
          supabase.from("profiles").select("full_name, avatar_url, bio").eq("id", trainerId).maybeSingle(),
          supabase.from("verifications").select("city").eq("user_id", trainerId).maybeSingle(),
        ]);

        setBasics({
          fullName: profileRow?.full_name ?? "Coach",
          avatarUrl: profileRow?.avatar_url ?? null,
          bio: profileRow?.bio ?? null,
          rating:
            typeof trainerRow?.rating === "number"
              ? trainerRow.rating
              : trainerRow?.rating
              ? Number(trainerRow.rating)
              : null,
          yearsExperience: trainerRow?.years_experience ?? null,
          city: verif?.city ?? null,
          instagram: trainerRow?.instagram_handle ?? null,
          tiktok: trainerRow?.tiktok_handle ?? null,
          youtube: trainerRow?.youtube_handle ?? null,
        });

        loadTrainerCertificates(trainerId).then((r) => setCertificates(r.saved)).catch(() => {});
        loadTrainerVideos(trainerId).then(setVideos).catch(() => {});
        loadTrainerPhotos(trainerId).then(setPhotos).catch(() => {});

        // Sumber rating = training_feedbacks (diisi customer saat konfirmasi sesi
        // selesai). Tabel trainer_reviews tidak pernah diisi alur mana pun.
        const { data, count, error } = await supabase
          .from("training_feedbacks")
          .select("id, trainer_rating, trainer_feedback, created_at, customer_id, booking_id", { count: "exact" })
          .eq("trainer_id", trainerId)
          .order("created_at", { ascending: false })
          .limit(10);
        if (error) throw error;

        setReviewCount(count ?? 0);
        const rows = data ?? [];
        const customerIds = Array.from(new Set(rows.map((r: any) => r.customer_id).filter(Boolean)));
        const bookingIds = Array.from(new Set(rows.map((r: any) => r.booking_id).filter(Boolean)));

        const [{ data: profs }, { data: bks }] = await Promise.all([
          customerIds.length
            ? supabase.from("profiles").select("id, full_name, avatar_url").in("id", customerIds)
            : Promise.resolve({ data: [] as any[] }),
          bookingIds.length
            ? supabase.from("bookings").select("id, service_category_id").in("id", bookingIds)
            : Promise.resolve({ data: [] as any[] }),
        ]);
        const categoryIds = Array.from(
          new Set((bks ?? []).map((b: any) => b.service_category_id).filter(Boolean))
        );
        const { data: cats } = categoryIds.length
          ? await supabase.from("service_categories").select("id, name").in("id", categoryIds)
          : { data: [] as any[] };

        const profileMap = new Map<string, any>((profs ?? []).map((p: any) => [p.id, p]));
        const catByBooking = new Map(
          (bks ?? []).map((b: any) => [b.id, (cats ?? []).find((c: any) => c.id === b.service_category_id)?.name ?? null])
        );

        setReviews(
          rows.map((r: any) => ({
            id: r.id,
            rating: r.trainer_rating,
            comment: r.trainer_feedback,
            created_at: r.created_at,
            category_name: r.booking_id ? catByBooking.get(r.booking_id) ?? null : null,
            customer_name: profileMap.get(r.customer_id)?.full_name ?? "Customer",
            customer_avatar: profileMap.get(r.customer_id)?.avatar_url ?? null,
          }))
        );
      } catch (e) {
        logErrorToServer({ error: e, tag: "useCoachProfile:load" });
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [trainerId]
  );

  useEffect(() => {
    void load();
  }, [load]);

  const services: CoachService[] = useMemo(() => {
    const availByCategory = new Map<string, { durationMinutes: number; bookingTypes: string[] }>();
    (availabilityItems || []).forEach((row: any) => {
      const catId = row.service_category_id ? String(row.service_category_id) : null;
      if (!catId || availByCategory.has(catId)) return;
      availByCategory.set(catId, {
        durationMinutes: Number(row.session_duration_minutes) || 60,
        bookingTypes: Array.isArray(row.booking_types) ? row.booking_types : [],
      });
    });

    return (specItems || [])
      .filter((it: any) => it.status === "Verified")
      .map((it: any) => {
        const avail = availByCategory.get(String(it.category_id));
        return {
          id: it.id,
          categoryId: it.category_id ? String(it.category_id) : null,
          categoryName: it.category_name ?? "-",
          price: typeof it.price === "number" ? it.price : it.price ? Number(it.price) : null,
          durationMinutes: avail?.durationMinutes ?? 60,
          bookingTypes: avail?.bookingTypes ?? [],
        };
      });
  }, [specItems, availabilityItems]);

  const reload = useCallback(async () => {
    await Promise.all([load(true), reloadSpecs(trainerId), reloadAvailability(trainerId)]);
  }, [load, reloadSpecs, reloadAvailability, trainerId]);

  return { basics, certificates, reviews, reviewCount, videos, photos, services, loading, reload };
}
