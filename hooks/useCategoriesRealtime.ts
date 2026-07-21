// hooks/useCategoriesRealtime.ts
import { useEffect, useState, useCallback, useRef } from "react";
import { supabase } from "@lib/supabase";
import { getSignedUrl } from "my-coach/lib/getBucketUrl";

export interface CategoryGroup {
  id: string;
  name: string;
  categories: Category[];
}

export interface Category {
  id: string;
  name: string;
  image_url: string | null; // sudah berupa signed url kalau ada
  group_id: string;
  price_per_session: number | null; // 👈 TAMBAHAN
}

const CATEGORY_BUCKET = "service-category-images";

export function useCategoriesRealtime() {
  const [groups, setGroups] = useState<CategoryGroup[]>([]);
  const [loading, setLoading] = useState(true);
  // supabase-js reuses a channel object if the topic string already open —
  // native-stack keeps prior screen mounted during nav transition, jadi 2
  // instance hook ini bisa hidup bersamaan. Suffix instance-id supaya tiap
  // mount dapat topic sendiri (pola sama seperti useProfile.ts).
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

      const { data: catRows, error: cErr } = await supabase
        .from("service_categories")
        .select("id, name, image_url, group_id, price_per_session") // 👈 ambil juga price_per_session
        .order("name", { ascending: true });

      if (cErr) {
        logErrorToServer({
          error: cErr,
          tag: "useCategoriesRealtime: load categories",
        });
        return;
      }

      const categoriesWithSigned = await Promise.all(
        (catRows ?? []).map(async (c) => {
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
