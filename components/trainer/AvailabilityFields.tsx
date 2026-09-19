// components/trainer/AvailabilityFields.tsx
// Hari & jam tersedia trainer — bagian dari Service Setting (AddEditServiceModal).
// Menggantikan layar Set Availability terpisah. Sengaja TANPA <Modal>: pemilih jam
// dirender inline oleh modal induk (lihat `TimeWheelPickerModal inline`), karena di
// iOS dua <Modal> RN tidak boleh nunjuk bersamaan.
import React from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import { toHHMM } from "@lib/trainerAvailabilityUtils";

/** Senin=1 … Minggu=7 (sama dengan `trainer_availability.days`). */
export const DAY_CHIPS = [
  { day: 1, label: "Sen" },
  { day: 2, label: "Sel" },
  { day: 3, label: "Rab" },
  { day: 4, label: "Kam" },
  { day: 5, label: "Jum" },
  { day: 6, label: "Sab" },
  { day: 7, label: "Min" },
] as const;

export const ALL_DAYS = [1, 2, 3, 4, 5, 6, 7];

/** "06:00:00" / "06:00" -> Date hari ini jam tersebut. */
export function timeStringToDate(value: string | null | undefined, fallbackHour: number): Date {
  const d = new Date();
  const [h, m] = String(value ?? "").split(":").map((n) => parseInt(n, 10));
  d.setHours(Number.isFinite(h) ? h : fallbackHour, Number.isFinite(m) ? m : 0, 0, 0);
  return d;
}

const toMin = (d: Date) => d.getHours() * 60 + d.getMinutes();

/** Pesan error validasi, atau null kalau valid. */
export function validateAvailability(days: number[], start: Date, end: Date): string | null {
  if (days.length === 0) return "Pilih minimal 1 hari tersedia.";
  const dur = toMin(end) - toMin(start);
  if (dur <= 0) return "Jam selesai harus lebih besar dari jam mulai.";
  if (dur < 30) return "Rentang jam tersedia minimal 30 menit.";
  return null;
}

type Props = {
  days: number[];
  startTime: Date;
  endTime: Date;
  onChangeDays: (next: number[]) => void;
  /** Buka pemilih jam inline milik modal induk. */
  onPressTime: (target: "start" | "end") => void;
};

export default function AvailabilityFields({ days, startTime, endTime, onChangeDays, onPressTime }: Props) {
  const toggle = (day: number) =>
    onChangeDays(days.includes(day) ? days.filter((d) => d !== day) : [...days, day].sort((a, b) => a - b));

  const timeBox = (label: string, value: Date, target: "start" | "end") => (
    <TouchableOpacity
      key={target}
      onPress={() => onPressTime(target)}
      activeOpacity={0.85}
      style={{
        flex: 1,
        backgroundColor: C.surface,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: C.border,
        paddingVertical: cw(3.2),
        alignItems: "center",
      }}
    >
      <Text style={{ color: C.textSecondary, fontSize: cw(2.9), fontFamily: F.body }}>{label}</Text>
      <Text style={{ color: C.primary, fontSize: cw(4.8), fontFamily: F.bodySemiBold, marginTop: 2 }}>{toHHMM(value)}</Text>
    </TouchableOpacity>
  );

  return (
    <View>
      <Text style={{ color: C.textSecondary, fontSize: cw(3.4), fontFamily: F.body }}>Which days are you available?</Text>
      <Text style={{ color: C.textMuted, fontSize: cw(2.9), fontFamily: F.body, marginBottom: 10 }}>
        Hari yang tidak dipilih = libur (customer tidak bisa booking di hari itu)
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: cw(2) }}>
        {DAY_CHIPS.map(({ day, label }) => {
          const active = days.includes(day);
          return (
            <TouchableOpacity
              key={day}
              onPress={() => toggle(day)}
              activeOpacity={0.85}
              style={{
                minWidth: cw(11.5),
                alignItems: "center",
                paddingVertical: cw(2.6),
                paddingHorizontal: cw(2.4),
                borderRadius: 14,
                borderWidth: active ? 1.3 : 1,
                borderColor: active ? C.primary : C.border,
                backgroundColor: C.surface,
              }}
            >
              <Text style={{ color: active ? C.primary : C.textPrimary, fontFamily: F.bodySemiBold, fontSize: cw(3.3) }}>{label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <Text style={{ color: C.textSecondary, fontSize: cw(3.4), fontFamily: F.body, marginTop: 16, marginBottom: 10 }}>
        What hours are you available?
      </Text>
      <View style={{ flexDirection: "row", gap: cw(2.6) }}>
        {timeBox("Mulai", startTime, "start")}
        {timeBox("Selesai", endTime, "end")}
      </View>
    </View>
  );
}
