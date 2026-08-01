import React from "react";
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

export const OTHERS_ICON = MoreSports;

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
