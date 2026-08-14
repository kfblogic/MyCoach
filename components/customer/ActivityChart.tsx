import React, { useMemo } from "react";
import { View, Text, ScrollView, TouchableOpacity, Dimensions } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
// Ikon paket Figma; nama lama dipertahankan sebagai alias agar JSX tak berubah.
// `ChartBarIcon` masih heroicons — paket Figma belum punya glyph grafik batang.
import {
  LightingIcon as FireIcon,
  ClockIcon,
  FinishFlagIcon as TrophyIcon,
  FlashIcon as BoltIcon,
} from "@lib/icons";
import { ChartBarIcon } from "react-native-heroicons/solid";
import Animated, { FadeInDown } from "react-native-reanimated";

const SCREEN_W = Dimensions.get("window").width;

type PeriodMode = "week" | "month";

interface BucketItem {
  key: string;
  label: string;
  completed: number;
}

interface Training {
  id: number;
  category: string;
  sessions: string;
  status: string;
  date: string;
  trainerStartedAt?: string | null;
  trainerDoneAt?: string | null;
  [key: string]: any;
}

interface ActivityChartProps {
  data: BucketItem[];
  mode: PeriodMode;
  items: Training[];
}

function getTrainingDuration(item: Training): number {
  if (!item.trainerStartedAt || !item.trainerDoneAt) return 0;
  const start = new Date(item.trainerStartedAt).getTime();
  const end = new Date(item.trainerDoneAt).getTime();
  return Math.max(0, Math.floor((end - start) / 60000));
}

function formatDuration(mins: number): string {
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

export default function ActivityChart({ data, mode, items }: ActivityChartProps) {
  const max = Math.max(1, ...data.map((d) => d.completed));
  const barWidth = mode === "week" ? 42 : 28;

  const completedItems = useMemo(
    () => (items ?? []).filter((i) => i.status === "completed"),
    [items]
  );

  const totalTrainings = completedItems.length;

  const totalDuration = useMemo(() => {
    return completedItems.reduce((sum, it) => sum + getTrainingDuration(it), 0);
  }, [completedItems]);

  const avgDuration = totalTrainings > 0 ? Math.round(totalDuration / totalTrainings) : 0;

  const categoryBreakdown = useMemo(() => {
    const map: Record<string, number> = {};
    completedItems.forEach((it) => {
      const cat = it.category.split(" ")[0]; // First word as short label
      map[cat] = (map[cat] || 0) + 1;
    });
    return Object.entries(map)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);
  }, [completedItems]);

  const totalSessions = useMemo(() => {
    return completedItems.reduce((sum, it) => {
      const num = parseInt(it.sessions, 10);
      return sum + (isNaN(num) ? 0 : num);
    }, 0);
  }, [completedItems]);

  // Chart colors per bar for a more vibrant look
  const getBarGradient = (count: number): [string, string] => {
    if (count === 0) return ["rgba(255,255,255,0.06)", "rgba(255,255,255,0.03)"];
    if (count >= max) return ["#E7CA66", "#B8860B"];
    return ["#E7CA66", "#C79B44"];
  };

  return (
    <Animated.View entering={FadeInDown.delay(200).duration(600)}>
      {/* Stats Summary Cards */}
      <View style={{ flexDirection: "row", gap: 8, marginBottom: 14 }}>
        {/* Total Latihan */}
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(255,255,255,0.04)",
            borderRadius: 16,
            padding: 14,
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.06)",
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <View
              style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                backgroundColor: "rgba(231,202,102,0.12)",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <FireIcon size={16} color="#E7CA66" />
            </View>
            <Text style={{ color: "#fff", fontSize: 22, fontWeight: "800" }}>
              {totalTrainings}
            </Text>
          </View>
          <Text style={{ color: "rgba(255,255,255,0.45)", fontSize: 10, fontWeight: "600", marginTop: 8 }}>
            Total Latihan
          </Text>
        </View>

        {/* Total Waktu */}
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(255,255,255,0.04)",
            borderRadius: 16,
            padding: 14,
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.06)",
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <View
              style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                backgroundColor: "rgba(52,211,153,0.12)",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <ClockIcon size={16} color="#34D399" />
            </View>
            <Text style={{ color: "#fff", fontSize: 22, fontWeight: "800" }}>
              {formatDuration(totalDuration)}
            </Text>
          </View>
          <Text style={{ color: "rgba(255,255,255,0.45)", fontSize: 10, fontWeight: "600", marginTop: 8 }}>
            Total Waktu
          </Text>
        </View>
      </View>

      <View style={{ flexDirection: "row", gap: 8, marginBottom: 14 }}>
        {/* Rata-rata */}
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(255,255,255,0.04)",
            borderRadius: 16,
            padding: 14,
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.06)",
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <View
              style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                backgroundColor: "rgba(96,165,250,0.12)",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <ChartBarIcon size={16} color="#60A5FA" />
            </View>
            <Text style={{ color: "#fff", fontSize: 22, fontWeight: "800" }}>
              {formatDuration(avgDuration)}
            </Text>
          </View>
          <Text style={{ color: "rgba(255,255,255,0.45)", fontSize: 10, fontWeight: "600", marginTop: 8 }}>
            Rata-rata / Sesi
          </Text>
        </View>

        {/* Total Sessions */}
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(255,255,255,0.04)",
            borderRadius: 16,
            padding: 14,
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.06)",
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <View
              style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                backgroundColor: "rgba(251,191,36,0.12)",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <BoltIcon size={16} color="#FBBF24" />
            </View>
            <Text style={{ color: "#fff", fontSize: 22, fontWeight: "800" }}>
              {totalSessions}
            </Text>
          </View>
          <Text style={{ color: "rgba(255,255,255,0.45)", fontSize: 10, fontWeight: "600", marginTop: 8 }}>
            Total Sesi
          </Text>
        </View>
      </View>

      {/* Category Breakdown */}
      {categoryBreakdown.length > 0 && (
        <View
          style={{
            backgroundColor: "rgba(255,255,255,0.04)",
            borderRadius: 16,
            padding: 14,
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.06)",
            marginBottom: 14,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 12 }}>
            <TrophyIcon size={14} color="#E7CA66" />
            <Text style={{ color: "#fff", fontSize: 13, fontWeight: "700", marginLeft: 6 }}>
              Jenis Pelatihan
            </Text>
          </View>
          {categoryBreakdown.map(([cat, count], idx) => {
            const pct = totalTrainings > 0 ? Math.round((count / totalTrainings) * 100) : 0;
            const catColors: string[] = ["#E7CA66", "#34D399", "#60A5FA", "#F472B6"];
            const color = catColors[idx % catColors.length];
            return (
              <View key={cat} style={{ marginBottom: idx < categoryBreakdown.length - 1 ? 10 : 0 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 4 }}>
                  <Text style={{ color: "rgba(255,255,255,0.7)", fontSize: 12, fontWeight: "600" }}>
                    {cat}
                  </Text>
                  <Text style={{ color: "rgba(255,255,255,0.5)", fontSize: 11, fontWeight: "600" }}>
                    {count}x ({pct}%)
                  </Text>
                </View>
                <View
                  style={{
                    height: 5,
                    borderRadius: 3,
                    backgroundColor: "rgba(255,255,255,0.06)",
                    overflow: "hidden",
                  }}
                >
                  <View
                    style={{
                      height: 5,
                      borderRadius: 3,
                      width: `${pct}%`,
                      backgroundColor: color,
                    }}
                  />
                </View>
              </View>
            );
          })}
        </View>
      )}

      {/* Bar Chart */}
      <View
        style={{
          borderRadius: 22,
          borderWidth: 1,
          borderColor: "rgba(255,255,255,0.06)",
          backgroundColor: "rgba(255,255,255,0.02)",
          padding: 16,
        }}
      >
        {/* Chart Header */}
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 14 }}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={{ color: "#fff", fontSize: 16, fontWeight: "800" }}>
              Activity Timeline
            </Text>
            <Text style={{ color: "rgba(255,255,255,0.4)", fontSize: 11, marginTop: 4, lineHeight: 16 }}>
              {mode === "week"
                ? "Pelatihan selesai per hari (7 hari terakhir)"
                : "Pelatihan selesai per bulan (12 bulan terakhir)"}
            </Text>
          </View>
          <View
            style={{
              backgroundColor: "rgba(231,202,102,0.1)",
              paddingHorizontal: 10,
              paddingVertical: 4,
              borderRadius: 20,
              borderWidth: 1,
              borderColor: "rgba(231,202,102,0.2)",
            }}
          >
            <Text style={{ color: "#E7CA66", fontSize: 10, fontWeight: "700" }}>
              Completed
            </Text>
          </View>
        </View>

        {/* Y-axis labels + bars */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={{ flexDirection: "row", alignItems: "flex-end", height: 180, paddingBottom: 24 }}>
            {data.map((d, idx) => {
              const barH = d.completed > 0 ? Math.max(12, (d.completed / max) * 130) : 6;
              const [c1, c2] = getBarGradient(d.completed);

              return (
                <View
                  key={d.key}
                  style={{
                    width: barWidth,
                    alignItems: "center",
                    marginRight: idx < data.length - 1 ? 10 : 0,
                  }}
                >
                  {/* Count */}
                  <Text
                    style={{
                      color: d.completed > 0 ? "#fff" : "rgba(255,255,255,0.2)",
                      fontSize: 11,
                      fontWeight: "700",
                      marginBottom: 6,
                    }}
                  >
                    {d.completed}
                  </Text>

                  {/* Bar */}
                  <View
                    style={{
                      width: barWidth - 10,
                      height: 130,
                      justifyContent: "flex-end",
                      borderRadius: 10,
                      overflow: "hidden",
                      backgroundColor: "rgba(255,255,255,0.03)",
                    }}
                  >
                    <LinearGradient
                      colors={[c1, c2]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 0, y: 1 }}
                      style={{
                        height: barH,
                        borderRadius: 10,
                        ...(d.completed === max && {
                          shadowColor: "#E7CA66",
                          shadowOpacity: 0.3,
                          shadowRadius: 6,
                        }),
                      }}
                    />
                  </View>

                  {/* Label */}
                  <Text
                    style={{
                      color: "rgba(255,255,255,0.35)",
                      fontSize: 10,
                      fontWeight: "600",
                      marginTop: 6,
                      textAlign: "center",
                    }}
                  >
                    {d.label}
                  </Text>
                </View>
              );
            })}
          </View>
        </ScrollView>

        {/* Legend */}
        <View style={{ flexDirection: "row", alignItems: "center", marginTop: 10 }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: "#E7CA66", marginRight: 6 }} />
          <Text style={{ color: "rgba(255,255,255,0.5)", fontSize: 10, fontWeight: "500" }}>
            Pelatihan selesai
          </Text>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: "rgba(255,255,255,0.06)", marginLeft: 14, marginRight: 6 }} />
          <Text style={{ color: "rgba(255,255,255,0.5)", fontSize: 10, fontWeight: "500" }}>
            Tidak ada
          </Text>
        </View>
      </View>
    </Animated.View>
  );
}
