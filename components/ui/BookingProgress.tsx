// components/ui/BookingProgress.tsx
// Progress sesi ("Session 2 / 5") dipakai di kartu daftar booking maupun shell
// booking-detail, trainer dan customer. Murni hitungan + bar, tanpa logika role.
import React from "react";
import { View } from "react-native";

export function sessionProgress(b: { sessions: { status?: string }[]; status_group: string }) {
  const total = b.sessions.length || 1;
  const done = b.sessions.filter((s) =>
    ["completed", "ongoing"].includes((s.status ?? "").toLowerCase())
  ).length;
  return { done: b.status_group === "completed" ? total : Math.min(done, total), total };
}

export function ProgressBar({ done, total, color }: { done: number; total: number; color: string }) {
  return (
    <View style={{ flexDirection: "row", gap: 4, marginTop: 8 }}>
      {Array.from({ length: total }).map((_, i) => (
        <View
          key={i}
          style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: i < done ? color : "#3A3A3A" }}
        />
      ))}
    </View>
  );
}
