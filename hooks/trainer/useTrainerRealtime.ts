//hooks/useoachesRealtime.ts
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@lib/supabase";
// Dipakai di seluruh cabang error di bawah; sebelumnya tidak pernah di-import
// sehingga setiap kegagalan query melempar ReferenceError, bukan tercatat.
import { logErrorToServer } from "@lib/errorLogger";
import { queryWithFallback } from "@lib/db/gracefulQuery";
import { fetchActiveScheduleBlocks, isTrainerCurrentlyBlocked } from "@lib/booking/scheduleBlocks";
import { isOpenNow as computeIsOpenNow } from "@lib/trainerAvailabilityUtils";

export interface TrainerCategoryInfo {
  id: string;
  name: string;
}

export interface TrainerLocation {
  latitude: number;
  longitude: number;
  is_default?: boolean;
}

export interface Trainer {
  max_people: number;
  id: string;
  name: string;
  avatar_url: string | null;
  rating: number;
  is_active: boolean;
  experience_years: number | null;
  categories: TrainerCategoryInfo[];
  min_price: number | null;
  total_approved_services: number;
  created_at: string;
  locations: TrainerLocation[];
  distanceKm?: number | null;
  /** true kalau ada jadwal availability yang mencakup hari+jam sekarang (lihat opts.categoryId/categoryName). */
  isOpenNow?: boolean;
  /** Jumlah review (training_feedbacks) — Figma menampilkan "★ 5 (1)". */
  review_count: number;
  booking_types?: string[];
  session_packages?: any[],
  category_min_prices?: Record<string, number | null>;
}

export interface UseTrainerOptions {
  categoryId?: string;
  categoryName?: string;
  search?: string;
  centerLocation?: { latitude: number; longitude: number };
  maxDistanceKm?: number;
}

type AvailabilityRow = {
  id: string;
  trainer_id: string;
  service_category_id?: string | null;
  days: number[] | null;       // 1..7 (Senin=1)
  start_time: string;          // "HH:mm:ss"
  end_time: string;            // "HH:mm:ss"
  booking_types?: string[] | null
  session_packages?: any[] | null;
};

const toRad = (deg: number) => (deg * Math.PI) / 180;

// Haversine (km)
const distanceKm = (
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number => {
  const R = 6371.0088;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
    Math.cos(toRad(lat2)) *
    Math.sin(dLon / 2) *
    Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
};

export function useTrainerRealtime(opts?: UseTrainerOptions) {
  const [trainers, setTrainers] = useState<Trainer[]>([]);
  const [loading, setLoading] = useState(true);

  // NEW: cache availability by trainer
  const [availabilityByTrainer, setAvailabilityByTrainer] = useState<
    Record<string, AvailabilityRow[]>
  >({});
  // ponytail: static channel topic collides across concurrent mounts — suffix per-instance
  const instanceId = useRef(Math.random().toString(36).slice(2)).current;

  const boundaryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loadRef = useRef<() => Promise<void>>(async () => {});

  const load = useCallback(async () => {
    try {
      setLoading(true);

      // === trainer ===
      const { data: trainerRows, error: tErr } = await supabase
        .from("trainer_public")
        .select("id, is_active, rating, experience_years, created_at, locations")
        .eq("is_active", true);
      if (tErr) {
        logErrorToServer({
          error: tErr,
          tag: "useTrainerRealtime:load trainer"
        });
        return;
      }

      const trainerIds = (trainerRows ?? []).map((t) => t.id);
      if (!trainerIds.length) {
        setTrainers([]);
        setAvailabilityByTrainer({});
        return;
      }

      // === profiles ===
      const { data: profileRows, error: pErr } = await supabase
        .from("profiles_public")
        .select("id, full_name, avatar_url")
        .in("id", trainerIds);
      if (pErr) {
        logErrorToServer({
          error: pErr,
          tag: "useTrainerRealtime:load profiles"
        });
        return;
      }

      // === specializations ===
      // `is_active` = toggle Aktif/Nonaktif di Service Setting trainer. Layanan yang
      // dinonaktifkan tidak boleh ikut dihitung (trainer tanpa layanan aktif tidak tampil).
      const specQuery = (activeCol: string) =>
        supabase
          .from("trainer_specializations")
          .select(`
          id,
          trainer_id,
          status,
          price,
          ${activeCol}
          category:service_categories (
            id,
            name
          )
        `)
          .in("trainer_id", trainerIds);
      const { data: specRows, error: sErr } = await queryWithFallback<any[]>(
        "trainer_specializations.is_active",
        () => specQuery("is_active,"),
        () => specQuery("")
      );
      if (sErr) {
        logErrorToServer({
          error: sErr,
          tag: "useTrainerRealtime:load trainer_specialization"
        });
        return;
      }

      // === verifications: hanya tampilkan trainer yang sudah approved ===
      // Baca dari view `trainer_verification_status` (user_id + status saja), BUKAN tabel
      // `verifications` — RLS tabel itu hanya owner+admin, jadi customer selalu dapat 0 baris
      // dan filter approved jadi tidak berlaku sama sekali.
      const { data: verifRows, error: vErr } = await supabase
        .from("trainer_verification_status")
        .select("user_id, status")
        .in("user_id", trainerIds)
        .eq("status", "approved");
      if (vErr) {
        logErrorToServer({
          error: vErr,
          tag: "useTrainerRealtime:load verifications"
        });
      }
      const approvedTrainerIds = new Set(
        (verifRows ?? []).map((v: any) => String(v.user_id))
      );

      // === schedule blocks: sembunyikan trainer yang SEDANG Block Time /
      // Vacation / Pause New Bookings dari pencarian customer ===
      const blocksByTrainer = await fetchActiveScheduleBlocks(trainerIds);

      // Blok mulai/berakhir karena WAKTU tidak memicu event realtime — jadwalkan reload
      // tepat di batas terdekat supaya trainer muncul/hilang dari list tanpa refresh manual.
      if (boundaryTimer.current) clearTimeout(boundaryTimer.current);
      const nowMs = Date.now();
      const boundaries = Object.values(blocksByTrainer)
        .flat()
        .flatMap((b) => [new Date(b.start_at).getTime(), new Date(b.end_at).getTime()])
        .filter((ms) => ms > nowMs);
      if (boundaries.length) {
        const wait = Math.min(Math.max(Math.min(...boundaries) - nowMs + 1000, 1000), 6 * 60 * 60 * 1000);
        boundaryTimer.current = setTimeout(() => void loadRef.current(), wait);
      }

      // === availability (NEW) ===
      const { data: availRows, error: aErr } = await supabase
        .from("trainer_availability")
        .select("id, trainer_id, service_category_id, days, start_time, booking_types, session_packages, end_time")
        .in("trainer_id", trainerIds);
      if (aErr) {
        logErrorToServer({
          error: aErr,
          tag: "useTrainerRealtime:load trainer_availability"
        });
      }

      // === review (training_feedbacks) ===
      // Rating & jumlah review dihitung dari feedback asli, bukan kolom
      // `trainer.rating` yang tidak dijaga trigger apa pun.
      // Ulasan yang disembunyikan admin juga tidak boleh ikut menghitung rating.
      // Sebelum migrasi moderasi kolomnya belum ada — dan tanpa jaring ini
      // seluruh daftar trainer kehilangan rating sekaligus.
      const { data: feedbackRows, error: fErr } = await queryWithFallback<any[]>(
        "training_feedbacks.hidden_at",
        () =>
          supabase
            .from("training_feedbacks")
            .select("trainer_id, trainer_rating")
            .is("hidden_at", null)
            .in("trainer_id", trainerIds),
        () =>
          supabase
            .from("training_feedbacks")
            .select("trainer_id, trainer_rating")
            .in("trainer_id", trainerIds)
      );
      if (fErr) {
        logErrorToServer({ error: fErr, tag: "useTrainerRealtime:load training_feedbacks" });
      }
      const reviewStats = new Map<string, { sum: number; count: number }>();
      (feedbackRows ?? []).forEach((r: any) => {
        const rating = Number(r.trainer_rating);
        if (!r.trainer_id || !Number.isFinite(rating)) return;
        const prev = reviewStats.get(String(r.trainer_id)) ?? { sum: 0, count: 0 };
        reviewStats.set(String(r.trainer_id), { sum: prev.sum + rating, count: prev.count + 1 });
      });

      const availMap: Record<string, AvailabilityRow[]> = {};
      (availRows ?? []).forEach((r: any) => {
        const list = availMap[r.trainer_id] ?? [];
        list.push({
          id: r.id,
          trainer_id: r.trainer_id,
          service_category_id: r.service_category_id ?? null,
          days: Array.isArray(r.days) ? r.days : null,
          start_time: String(r.start_time),
          end_time: String(r.end_time),
          booking_types: Array.isArray(r.booking_types) ? r.booking_types : null,
          session_packages: Array.isArray(r.session_packages) ? r.session_packages : null,
        });
        availMap[r.trainer_id] = list;
      });
      setAvailabilityByTrainer(availMap);

      const bookingTypesByTrainer: Record<string, string[]> = {};
      Object.entries(availMap).forEach(([trainerId, avs]) => {
        const set = new Set<string>();
        avs.forEach((row) => {
          if (Array.isArray(row.booking_types)) {
            row.booking_types.forEach((bt) => {
              if (!bt) return;
              set.add(String(bt).toLowerCase()); // "Single" -> "single"
            });
          }
        });
        bookingTypesByTrainer[trainerId] = Array.from(set);
      });

      const sessionPackagesByTrainer: Record<string, any[]> = {};

      Object.entries(availMap).forEach(([trainerId, avs]) => {
        const merged: any[] = [];

        avs.forEach((row) => {
          const pkgs = Array.isArray(row.session_packages) ? row.session_packages : [];
          pkgs.forEach((p) => {
            if (!p) return;

            // normalize: allow number "5" / object {sessions:5, price:...}
            if (typeof p === "number") {
              merged.push({ sessions: p });
              return;
            }
            if (typeof p === "string") {
              const n = parseInt(p.replace(/[^0-9]/g, ""), 10);
              if (!isNaN(n)) merged.push({ sessions: n });
              return;
            }
            if (typeof p === "object") {
              const sessions =
                typeof (p as any).sessions === "number"
                  ? (p as any).sessions
                  : typeof (p as any).sessions === "string"
                    ? parseInt(String((p as any).sessions).replace(/[^0-9]/g, ""), 10)
                    : null;

              if (sessions && Number.isFinite(sessions)) {
                merged.push({
                  sessions,
                  price: (p as any).price ?? (p as any).total ?? (p as any).amount ?? null,
                  ...p,
                });
              }
            }
          });
        });

        // dedupe by sessions (keep cheapest if multiple)
        const mapBySessions = new Map<number, any>();
        merged.forEach((p) => {
          const s = Number(p.sessions);
          if (!Number.isFinite(s)) return;

          const prev = mapBySessions.get(s);
          if (!prev) {
            mapBySessions.set(s, p);
            return;
          }

          const prevPrice = Number(prev.price ?? Infinity);
          const curPrice = Number(p.price ?? Infinity);
          if (curPrice < prevPrice) mapBySessions.set(s, p);
        });

        sessionPackagesByTrainer[trainerId] = Array.from(mapBySessions.values()).sort(
          (a, b) => Number(a.sessions) - Number(b.sessions),
        );
      });


      // === mapping coach objects ===
      const profilesById = new Map((profileRows ?? []).map((p) => [p.id, p]));
      const specsByTrainer = new Map<
        string,
        { category: TrainerCategoryInfo; status: string; price: number | null; active: boolean }[]
      >();
      (specRows ?? []).forEach((row: any) => {
        if (!row.trainer_id || !row.category) return;
        const list = specsByTrainer.get(row.trainer_id) ?? [];
        list.push({
          category: { id: row.category.id, name: row.category.name },
          status: row.status,
          price: row.price ?? null,
          active: row.is_active !== false,
        });
        specsByTrainer.set(row.trainer_id, list);
      });

      // Fail-closed: kalau daftar approved tidak bisa diambil, JANGAN tampilkan trainer apa pun.
      // (Versi lama fail-open sehingga trainer belum terverifikasi ikut tampil ke customer.)
      const mapped: Trainer[] = (trainerRows ?? [])
        .filter((t: any) => approvedTrainerIds.has(String(t.id)))
        .filter((t: any) => !isTrainerCurrentlyBlocked(blocksByTrainer[String(t.id)]))
        // Tanpa layanan aktif ATAU tanpa satu pun hari tersedia = tidak bisa dibooking -> sembunyikan.
        .filter((t: any) =>
          (specsByTrainer.get(t.id) ?? []).some((s) => s.status === "approved" && s.active)
        )
        .filter((t: any) => (availMap[String(t.id)] ?? []).some((r) => Array.isArray(r.days) && r.days.length > 0))
        .map((t: any) => {
        const profile = profilesById.get(t.id);
        const specs = specsByTrainer.get(t.id) ?? [];
        const approved = specs.filter((s) => s.status === "approved" && s.active);

        // ✅ min price per category
        const categoryMinPrices: Record<string, number | null> = {};
        approved.forEach((s) => {
          const cid = String(s.category.id);
          const price = typeof s.price === "number" ? s.price : null;

          if (price === null) {
            if (!(cid in categoryMinPrices)) categoryMinPrices[cid] = null;
            return;
          }

          const prev = categoryMinPrices[cid];
          if (typeof prev !== "number" || price < prev) categoryMinPrices[cid] = price;
        });

        // categories (unique)
        const categoriesMap = new Map<string, TrainerCategoryInfo>();
        approved.forEach((s) => {
          categoriesMap.set(String(s.category.id), s.category);
        });
        const categories = Array.from(categoriesMap.values());

        // ✅ overall min price (from all category mins)
        const allMins = Object.values(categoryMinPrices).filter((v): v is number => typeof v === "number");
        const min_price = allMins.length ? Math.min(...allMins) : null;


        const locations: TrainerLocation[] = Array.isArray(t.locations)
          ? t.locations
            .filter((l: any) => typeof l.latitude === "number" && typeof l.longitude === "number")
            .map((l: any) => ({ latitude: l.latitude, longitude: l.longitude, is_default: !!l.is_default }))
          : [];

        const stats = reviewStats.get(String(t.id));

        return {
          id: t.id,
          name: profile?.full_name || "Unknown Coach",
          avatar_url: profile?.avatar_url ?? null,
          rating: stats && stats.count ? stats.sum / stats.count : Number(t.rating ?? 0),
          review_count: stats?.count ?? 0,
          is_active: t.is_active ?? true,
          experience_years: typeof t.experience_years === "number" ? t.experience_years : null,
          categories,
          min_price,
          total_approved_services: approved.length,
          created_at: t.created_at,
          locations,
          distanceKm: null,
          max_people: t.max_people ?? 1,
          booking_types: bookingTypesByTrainer[t.id] ?? [],
          session_packages: sessionPackagesByTrainer[t.id] ?? [],
          category_min_prices: categoryMinPrices,
        };
      });

      setTrainers(mapped);
    } finally {
      setLoading(false);
    }
  }, []);
  loadRef.current = load;

  useEffect(() => () => {
    if (boundaryTimer.current) clearTimeout(boundaryTimer.current);
  }, []);

  useEffect(() => {
    load();

    const channel = supabase
      .channel(`realtime-coaches:${instanceId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "trainer" },
        () => load()
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "profiles" },
        () => load()
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "trainer_specializations" },
        () => load()
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "trainer_availability" },
        () => load()
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "verifications" },
        () => load()
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "training_feedbacks" },
        () => load()
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "trainer_schedule_blocks" },
        () => load()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [load]);

  const filtered = useMemo(() => {
    let result = trainers;

    // by categoryId
    if (opts?.categoryId) {
      result = result.filter((coach) =>
        coach.categories.some((c) => c.id === opts.categoryId)
      );
    } else if (opts?.categoryName) {
      const cname = opts.categoryName.toLowerCase();
      result = result.filter((coach) =>
        coach.categories.some((c) =>
          c.name.toLowerCase().includes(cname)
        )
      );
    }

    // search
    if (opts?.search) {
      const q = opts.search.toLowerCase();
      if (q) {
        result = result.filter(
          (coach) =>
            coach.name.toLowerCase().includes(q) ||
            coach.categories.some((c) =>
              c.name.toLowerCase().includes(q)
            )
        );
      }
    }

    // buka sekarang — TIDAK menyembunyikan trainer (bisa saja dibooking untuk
    // hari lain), cuma menandai `isOpenNow` supaya UI bisa menonaktifkan
    // tap/booking untuk kategori yang lagi di luar jam operasional.
    result = result.map((coach) => {
      const rows = availabilityByTrainer[coach.id] ?? [];

      let categoryIds: string[] | null = null;
      if (opts?.categoryId) {
        categoryIds = [opts.categoryId];
      } else if (opts?.categoryName) {
        const cname = opts.categoryName.toLowerCase();
        categoryIds = coach.categories
          .filter((c) => c.name.toLowerCase().includes(cname))
          .map((c) => c.id);
      }

      return { ...coach, isOpenNow: computeIsOpenNow(rows, categoryIds) };
    });

    // radius filter
    if (opts?.centerLocation && opts?.maxDistanceKm) {
      const { latitude: clat, longitude: clon } = opts.centerLocation;
      const maxD = opts.maxDistanceKm;

      result = result
        .map((coach) => {
          if (!coach.locations.length) {
            return { ...coach, distanceKm: null };
          }

          // Jarak dihitung dari lokasi default trainer (fallback lokasi pertama
          // kalau belum ada yang ditandai default) — BUKAN lokasi terdekat di
          // antara semua lokasi tersimpan. Sebelumnya pakai MIN semua lokasi,
          // jadi mengganti alamat default jadi lebih jauh tidak mengubah jarak
          // yang tampil selama masih ada lokasi lain yang lebih dekat.
          const primaryLoc =
            coach.locations.find((loc) => loc.is_default) ?? coach.locations[0];

          const d = distanceKm(clat, clon, primaryLoc.latitude, primaryLoc.longitude);

          return {
            ...coach,
            distanceKm: Number.isFinite(d) ? d : null,
          };
        })
        .filter(
          (coach) =>
            // trainer tanpa lokasi tetap tampil (jarak tidak diketahui)
            coach.distanceKm === null || coach.distanceKm <= maxD
        )
        .sort(
          (a, b) =>
            (a.distanceKm ?? 0) - (b.distanceKm ?? 0)
        );
    }

    return result;
  }, [
    trainers,
    availabilityByTrainer,
    opts?.categoryId,
    opts?.categoryName,
    opts?.search,
    opts?.centerLocation,
    opts?.maxDistanceKm,
  ]);

  const bestCoachOfWeek = useMemo(() => {
    if (!trainers.length) return null;
    const candidates = trainers.filter(
      (c) => c.is_active && c.total_approved_services > 0
    );
    if (!candidates.length) return null;

    const sorted = [...candidates].sort((a, b) => {
      if (b.rating !== a.rating) return b.rating - a.rating;
      if (b.total_approved_services !== a.total_approved_services)
        return b.total_approved_services - a.total_approved_services;
      if ((b.experience_years ?? 0) !== (a.experience_years ?? 0))
        return (b.experience_years ?? 0) - (a.experience_years ?? 0);
      return (
        new Date(a.created_at).getTime() -
        new Date(b.created_at).getTime()
      );
    });

    return sorted[0];
  }, [trainers]);

  return {
    coaches: filtered,
    allCoaches: trainers,
    bestCoachOfWeek,
    loading,
    reload: load,
  };
}
