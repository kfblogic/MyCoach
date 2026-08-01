// lib/i18n/dict.ts
// Titik gabung kamus. Isinya dipecah per-audiens supaya tidak jadi satu file
// raksasa: ./dict/shared.ts (dipakai dua role), ./dict/trainer.ts, ./dict/customer.ts.
import { sharedDict } from "./dict/shared";
import { trainerDict } from "./dict/trainer";
import { customerDict } from "./dict/customer";

export const dict = { ...sharedDict, ...trainerDict, ...customerDict };

export type DictSection = keyof typeof dict;
