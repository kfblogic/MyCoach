import type { CategoryGroup } from "@hooks/useCategoriesRealtime";

export type CategoryItem = {
  id: string;
  name: string;
  image_url: string | null;
  group_id: string;
  price_per_session?: number | null;
};

export const findCategoryById = (
  groups: CategoryGroup[],
  categoryId: string | null
) => {
  if (!categoryId) return undefined;
  for (const g of groups) {
    const found = g.categories.find((c: any) => c.id === categoryId);
    if (found) return found as any;
  }
  return undefined;
};

export const resolveCategoryThumbnail = (
  groups: CategoryGroup[],
  groupId: string,
  categoryId: string
) => {
  const group = groups.find((g) => g.id === groupId);
  const cat = group?.categories.find((c: any) => c.id === categoryId);
  const primary = cat?.image_url ?? undefined;
  const fallback = group?.categories?.[0]?.image_url ?? undefined;
  return primary || fallback || "https://via.placeholder.com/150";
};
