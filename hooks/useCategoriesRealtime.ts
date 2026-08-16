// hooks/useCategoriesRealtime.ts
import { useEffect, useState, useCallback, useRef } from "react";
import { supabase } from "@lib/supabase";
import { getSignedUrl } from "my-coach/lib/getBucketUrl";
import { logErrorToServer } from "@lib/errorLogger";
import { queryWithFallback } from "@lib/db/gracefulQuery";

export interface CategoryGroup {
  id: string;
  name: string;
  categories: Category[];
}

export interface Category {
  id: string;
  name: string;
  image_url: string | null; // sudah berupa signed url kalau ada
  /** Nama berkas SVG dari paket ikon yang ter-bundle (assets/icons). */
  icon_key: string | null;
  /** Public URL ikon unggahan admin. Menang atas icon_key. */
  icon_url: string | null;
  group_id: string;
  price_per_session: number | null; // 👈 TAMBAHAN
}

const CATEGORY_BUCKET = "service-category-images";
const CATEGORY_ICON_BUCKET = "category-icons";

/** Baris mentah dari DB — kolom ikon hilang kalau migrasinya belum jalan. */
type CategoryRow = Omit<Category, "icon_key" | "icon_url"> & {
  icon_key?: string | null;
  icon_url?: string | null;
};

export function useCategoriesRealtime() {
  const [groups, setGroups] = useState<CategoryGroup[]>([]);
  const [loading, setLoading] = useState(true);
  // ponytail: static channel topic collides across concurrent mounts (same bug fixed in useProfile.ts) — suffix per-instance
  const instanceId = useRef(Math.random().toString(36).slice(2)).current;

  const load = useCallback(async () => {
    try {
      setLoading(true);

      const { data: groupRows, error: gErr } = await supabase
        .from("service_category_groups")
        .select("id, name")
        .order("name", { ascending: true });

      if (gErr) {
        logErrorToServer({
          error: gErr,
          tag: "useCategoriesRealtime:load data",
        });
        return;
      }

      // Kolom ikon baru ada setelah migrasi service_categories_icon.sql. Tanpa
      // jaring ini, database yang belum dimigrasi membuat seluruh daftar
      // kategori kosong di aplikasi — bukan sekadar ikonnya yang hilang.
      const { data: catRows, error: cErr } = await queryWithFallback<CategoryRow[]>(
        "service_categories.icons",
        () =>
          supabase
            .from("service_categories")
            .select("id, name, image_url, icon_key, icon_url, group_id, price_per_session")
            .order("name", { ascending: true }),
        () =>
          supabase
            .from("service_categories")
            .select("id, name, image_url, group_id, price_per_session")
            .order("name", { ascending: true })
      );

      if (cErr) {
        logErrorToServer({
          error: cErr,
          tag: "useCategoriesRealtime: load categories",
        });
        return;
      }

      const categoriesWithSigned = await Promise.all(
        (catRows ?? []).map(async (raw) => {
          // Bucket ikon kategori publik: cukup public URL, tanpa round-trip
          // penandatanganan seperti bucket gambar kategori lama.
          const c: Category = {
            ...raw,
            icon_key: raw.icon_key ?? null,
            icon_url: raw.icon_url
              ? supabase.storage.from(CATEGORY_ICON_BUCKET).getPublicUrl(raw.icon_url).data
                  .publicUrl
              : null,
          };

          if (c.image_url) {
            try {
              const signed = await getSignedUrl(c.image_url, CATEGORY_BUCKET);
              return { ...c, image_url: signed };
            } catch (err) {
              logErrorToServer({
                error: err,
                tag: "useCategoriesRealtime: sign category",
              });
              return c;
            }
          }
          return c;
        })
      );

      const grouped: CategoryGroup[] = (groupRows ?? []).map((g) => ({
        ...g,
        categories: categoriesWithSigned.filter((c) => c.group_id === g.id),
      }));

      setGroups(grouped);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();

    const channel = supabase
      .channel(`realtime-categories-${instanceId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "service_category_groups" },
        () => load()
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "service_categories" },
        () => load()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [load]);

  return { groups, loading, reload: load };
}
