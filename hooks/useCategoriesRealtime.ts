import { useEffect, useState, useCallback } from "react";
import { supabase } from "@lib/supabase";

export interface CategoryGroup {
  id: string;
  name: string;
  color_start: string | null;
  color_end: string | null;
  categories: Category[];
}

export interface Category {
  id: string;
  name: string;
  image_url: string | null;
  group_id: string;
}

export function useCategoriesRealtime() {
  const [groups, setGroups] = useState<CategoryGroup[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      setLoading(true);

      const { data: groupRows, error: gErr } = await supabase
        .from("service_category_groups")
        .select("id, name, color_start, color_end")
        .order("name", { ascending: true });

      const { data: catRows, error: cErr } = await supabase
        .from("service_categories")
        .select("id, name, image_url, group_id")
        .order("name", { ascending: true });

      if (gErr || cErr) {
        console.error("load categories error", gErr || cErr);
        return;
      }

      const grouped: CategoryGroup[] = (groupRows ?? []).map((g) => ({
        ...g,
        categories: (catRows ?? []).filter((c) => c.group_id === g.id),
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
        {
          event: "*",
          schema: "public",
          table: "service_category_groups",
        },
        () => {
          load();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "service_categories",
        },
        () => {
          load();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [load]);

  return { groups, loading, reload: load };
}
