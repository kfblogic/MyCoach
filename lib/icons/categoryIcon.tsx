import React from "react";
import { Image } from "react-native";
import type { SvgProps } from "react-native-svg";

import Aerobics from "@icons/zumba.svg";
import Athletics from "@icons/athletics.svg";
import Bodybuilding from "@icons/bodybuilding.svg";
import Combat from "@icons/combat.svg";
import Cycling from "@icons/cycling.svg";
import Diving from "@icons/diving.svg";
import Fitness from "@icons/fitness.svg";
import Football from "@icons/football.svg";
import Golf from "@icons/golf.svg";
import Hiking from "@icons/hiking.svg";
import MentalCoaching from "@icons/mental-coaching.svg";
import MoreSports from "@icons/more-sports.svg";
import PhysioExercise from "@icons/physio-exercise.svg";
import Pilates from "@icons/pilates.svg";
import PosturalCorrection from "@icons/postural-correction.svg";
import Racquet from "@icons/racquet.svg";
import RecoveryTraining from "@icons/recovery-training.svg";
import Running from "@icons/running.svg";
import SelfDefense from "@icons/self-defense.svg";
import Skiing from "@icons/skiing.svg";
import SportsPsychology from "@icons/sports-psychology.svg";
import Swimming from "@icons/swimming.svg";
import Yoga from "@icons/yoga.svg";

/**
 * Category icons are self-contained badges straight from Figma — each SVG
 * already carries its own tinted circle plus the coloured glyph, so there is
 * nothing to tint and no colour table to maintain here.
 *
 * Keyed by `service_categories.name` (the 22 rows seeded by
 * `seed_service_categories_figma.sql`). Anything unseeded falls back to the
 * "Others" glyph rather than crashing.
 */
const BY_NAME: Record<string, React.FC<SvgProps>> = {
  Aerobics,
  Athletics,
  Bodybuilding,
  Combat,
  Cycling,
  Diving,
  Fitness,
  Football,
  Golf,
  Hiking,
  "Mental Coaching": MentalCoaching,
  "Physio Exercise": PhysioExercise,
  Pilates,
  "Postural Correction": PosturalCorrection,
  Racquet,
  "Recovery Training": RecoveryTraining,
  Running,
  "Self-Defense": SelfDefense,
  Skiing,
  "Sports Psychology": SportsPsychology,
  Swimming,
  Yoga,
};

/**
 * Warna aksen per kategori (Figma: nama kategori diwarnai sesuai grup — Fitness
 * gold, Athletics biru, Recovery Training ungu, dst). Badge SVG-nya sudah
 * berwarna sendiri; tabel ini khusus untuk TEKS dan chip yang mendampinginya.
 * Nilainya mengikuti token Accent di design.md.
 */
export type CategoryAccent = { main: string; surface: string };

const ACCENT: Record<string, CategoryAccent> = {
  gold: { main: "#EFD36A", surface: "#312E24" },
  blue: { main: "#499FE8", surface: "#202930" },
  orange: { main: "#E0974D", surface: "#2F2821" },
  purple: { main: "#8D6AFF", surface: "#272432" },
  green: { main: "#2AC659", surface: "#1D2D22" },
  red: { main: "#E56D61", surface: "#302423" },
  grey: { main: "#808080", surface: "#262626" },
};

const ACCENT_BY_NAME: Record<string, keyof typeof ACCENT> = {
  Fitness: "gold",
  Bodybuilding: "gold",
  Yoga: "red",
  Pilates: "red",
  Aerobics: "red",
  Football: "blue",
  Racquet: "blue",
  Athletics: "blue",
  Swimming: "blue",
  Golf: "blue",
  Combat: "orange",
  "Self-Defense": "orange",
  Cycling: "green",
  Running: "green",
  Hiking: "green",
  Diving: "green",
  Skiing: "green",
  "Recovery Training": "purple",
  "Physio Exercise": "purple",
  "Postural Correction": "purple",
  "Sports Psychology": "grey",
  "Mental Coaching": "grey",
};

export function getCategoryAccent(name?: string | null): CategoryAccent {
  const key = name ? ACCENT_BY_NAME[name.trim()] : undefined;
  return ACCENT[key ?? "grey"];
}

export const OTHERS_ICON = MoreSports;

/**
 * Badge per GRUP kategori (7 grup, lihat context.md "Taksonomi kategori").
 * Figma_Customer/Profile/Goals Setting-2.png menampilkan tiap grup dengan badge
 * bulat berwarna — sama persis dengan badge kategori, jadi tiap grup memakai
 * satu kategori perwakilan alih-alih membuat set ikon baru.
 */
const GROUP_REPRESENTATIVE: Record<string, string> = {
  "Fitness & Body Training": "Fitness",
  "Mind-Body & Wellness": "Yoga",
  "Sports Skill Coaching": "Football",
  "Combat & Self Defense": "Combat",
  "Outdoor & Adventure": "Hiking",
  "Rehab & Corrective Training": "Physio Exercise",
  "Performance & Mental Coaching": "Mental Coaching",
};

export function getGroupIcon(groupName?: string | null): React.FC<SvgProps> {
  const rep = groupName ? GROUP_REPRESENTATIVE[groupName.trim()] : undefined;
  return getCategoryIcon(rep);
}

export function getGroupAccent(groupName?: string | null): CategoryAccent {
  const rep = groupName ? GROUP_REPRESENTATIVE[groupName.trim()] : undefined;
  return getCategoryAccent(rep);
}

export function getCategoryIcon(name?: string | null): React.FC<SvgProps> {
  if (!name) return MoreSports;
  return BY_NAME[name.trim()] ?? MoreSports;
}

/**
 * True kalau `name` benar-benar punya badge sendiri. Dipakai pemanggil yang
 * lebih baik menampilkan ikon lain daripada badge "Others" generik (mis. nama
 * sertifikat yang bukan nama kategori).
 */
export function hasCategoryIcon(name?: string | null): boolean {
  return !!name && !!BY_NAME[name.trim()];
}

export function CategoryIcon({
  name,
  size = 44,
}: {
  name?: string | null;
  size?: number;
}) {
  const Icon = getCategoryIcon(name);
  return <Icon width={size} height={size} />;
}

/* ────────────────────────────────────────────────────────────────────────────
 * Ikon dari database (Sprint 4 panel admin)
 *
 * Sebelum ini ikon kategori ditentukan lewat lookup NAMA di `BY_NAME` di atas,
 * jadi kategori apa pun yang dibuat admin selalu jatuh ke badge "Others" —
 * dan sudah ada drift nyata antara nama di DB dan nama di web.
 *
 * Sekarang `service_categories` menyimpan sendiri ikonnya:
 *   icon_url (unggahan admin) -> icon_key (berkas paket) -> nama -> MoreSports
 *
 * `BY_NAME` sengaja dipertahankan sebagai lapisan ketiga: baris lama yang belum
 * ter-backfill tetap tampil benar, dan aplikasi versi lama tidak rusak.
 * ──────────────────────────────────────────────────────────────────────────── */

/** Berkas paket, dikunci pada NAMA BERKAS — bukan nama kategori. */
const BY_KEY: Record<string, React.FC<SvgProps>> = {
  athletics: Athletics,
  bodybuilding: Bodybuilding,
  combat: Combat,
  cycling: Cycling,
  diving: Diving,
  fitness: Fitness,
  football: Football,
  golf: Golf,
  hiking: Hiking,
  "mental-coaching": MentalCoaching,
  "more-sports": MoreSports,
  "physio-exercise": PhysioExercise,
  pilates: Pilates,
  "postural-correction": PosturalCorrection,
  racquet: Racquet,
  "recovery-training": RecoveryTraining,
  running: Running,
  "self-defense": SelfDefense,
  skiing: Skiing,
  "sports-psychology": SportsPsychology,
  swimming: Swimming,
  yoga: Yoga,
  zumba: Aerobics,
};

export interface CategoryIconSource {
  name?: string | null;
  icon_key?: string | null;
  icon_url?: string | null;
}

export type ResolvedCategoryIcon =
  | { kind: "svg"; Component: React.FC<SvgProps> }
  | { kind: "image"; uri: string };

export function resolveCategoryIcon(row?: CategoryIconSource | null): ResolvedCategoryIcon {
  if (row?.icon_url) return { kind: "image", uri: row.icon_url };

  const key = row?.icon_key?.trim();
  if (key && BY_KEY[key]) return { kind: "svg", Component: BY_KEY[key] };

  return { kind: "svg", Component: getCategoryIcon(row?.name) };
}

/**
 * Badge kategori yang menerima baris DB apa adanya. Pakai ini untuk layar baru;
 * `CategoryIcon` berbasis nama tetap hidup untuk layar lama.
 */
export function CategoryBadge({
  category,
  size = 44,
}: {
  category?: CategoryIconSource | null;
  size?: number;
}) {
  const icon = resolveCategoryIcon(category);

  if (icon.kind === "image") {
    return (
      <Image
        source={{ uri: icon.uri }}
        style={{ width: size, height: size, borderRadius: size / 2 }}
        resizeMode="contain"
      />
    );
  }

  const Svg = icon.Component;
  return <Svg width={size} height={size} />;
}
