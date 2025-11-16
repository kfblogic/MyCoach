import { useEffect, useState, useCallback } from "react";
import { supabase } from "@lib/supabase";
import { getSignedUrl } from "@lib/getSignedUrl";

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
}

const CATEGORY_BUCKET = "service-category-images"; // sesuaikan dengan nama bucket kamu

export function useCategoriesRealtime() {
  const [groups, setGroups] = useState<CategoryGroup[]>([]);
  const [loading, setLoading] = useState(true);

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
          tag: "useCategoriesRealtime:load data"
        })
        return;
      }

      const { data: catRows, error: cErr } = await supabase
        .from("service_categories")
        .select("id, name, image_url, group_id")
        .order("name", { ascending: true });

      if (cErr) {
        logErrorToServer({
          error: cErr,
          tag: "useCategoriesRealtime: load categories"
        })
        return;
      }

      // generate signed URL untuk setiap category yang punya path
      const categoriesWithSigned = await Promise.all(
        (catRows ?? []).map(async (c) => {
          if (c.image_url) {
            try {
              const signed = await getSignedUrl(c.image_url, CATEGORY_BUCKET);
              return { ...c, image_url: signed };
            } catch (err) {
              logErrorToServer({
                error: err,
                tag: "useCategoriesRealtime: sign category"
              })
              return c; // fallback pakai path asli (walau mungkin 403)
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
      .channel("realtime-categories")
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
