import React, { useEffect } from "react";
import { View, Text, Platform } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  Easing,
  FadeIn,
} from "react-native-reanimated";
// Ikon paket Figma; nama lama dipertahankan sebagai alias agar JSX tak berubah.
import {
  FlashIcon as BoltIcon,
  ClockIcon,
  LocationIcon as MapPinIcon,
  LightingIcon as FireIcon,
  UserFigmaIcon as UserIcon,
} from "@lib/icons";

export interface LiveTraining {
  id: number;
  coach: string;
  category: string;
  sessions: string;
  date: string;
  location?: string;
  progress?: number;
  flow?: string;
  trainerStartedAt?: string | null;
  trainerDoneAt?: string | null;
  customerConfirmedAt?: string | null;
  notes?: string;
}

function getElapsedTime(startedAt: string | null | undefined): string {
  if (!startedAt) return "--";
  const start = new Date(startedAt).getTime();
  const now = Date.now();
  const diff = Math.max(0, now - start);
  const mins = Math.floor(diff / 60000);
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hrs > 0) return `${hrs}h ${remMins}m`;
  return `${remMins}m`;
}

export default function LiveTrainingCard({ item }: { item: LiveTraining }) {
  const isInProgress = item.flow === "training_in_progress";
  const isWaitingConfirm = item.flow === "waiting_customer_confirm";
  const isWaitingTrainer = item.flow === "waiting_trainer_start";

  // Pulsing animation for the live dot
  const pulseScale = useSharedValue(1);
  const pulseOpacity = useSharedValue(1);

  useEffect(() => {
    if (isInProgress) {
      pulseScale.value = withRepeat(
        withSequence(
          withTiming(1.6, { duration: 800, easing: Easing.out(Easing.ease) }),
          withTiming(1, { duration: 800, easing: Easing.in(Easing.ease) })
        ),
        -1,
        false
      );
      pulseOpacity.value = withRepeat(
        withSequence(
          withTiming(0.3, { duration: 800 }),
          withTiming(1, { duration: 800 })
        ),
        -1,
        false
      );
    }
  }, [isInProgress]);

  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseScale.value }],
    opacity: pulseOpacity.value,
  }));

  // Glow animation for the border
  const glowOpacity = useSharedValue(0.2);
  useEffect(() => {
    if (isInProgress) {
      glowOpacity.value = withRepeat(
        withSequence(
          withTiming(0.5, { duration: 1200 }),
          withTiming(0.15, { duration: 1200 })
        ),
        -1,
        false
      );
    }
  }, [isInProgress]);

  const borderGlowStyle = useAnimatedStyle(() => ({
    borderColor: isInProgress
      ? `rgba(52, 211, 153, ${glowOpacity.value})`
      : "rgba(255,255,255,0.08)",
  }));

  const badge = isInProgress
    ? "LIVE"
    : isWaitingConfirm
    ? "Menunggu Konfirmasi"
    : isWaitingTrainer
    ? "Menunggu Trainer"
    : "Active";

  const badgeColors: [string, string] = isInProgress
    ? ["#34D399", "#10B981"]
    : isWaitingConfirm
    ? ["#60A5FA", "#3B82F6"]
    : ["#FBBF24", "#F59E0B"];

  const elapsed = getElapsedTime(item.trainerStartedAt);
  const progress = item.progress ?? 0;

  return (
    <Animated.View
      entering={FadeIn.duration(500)}
      style={[
        {
          width: 300,
          marginRight: 14,
          borderRadius: 22,
          borderWidth: 1.5,
          overflow: "hidden",
        },
      ]}
    >
      <Animated.View style={[{ borderRadius: 22, overflow: "hidden" }, borderGlowStyle]}>
        <LinearGradient
          colors={
            isInProgress
              ? ["rgba(16,185,129,0.08)", "rgba(0,0,0,0.9)"]
              : isWaitingConfirm
              ? ["rgba(59,130,246,0.08)", "rgba(0,0,0,0.9)"]
              : ["rgba(245,158,11,0.06)", "rgba(0,0,0,0.9)"]
          }
          start={{ x: 0, y: 0 }}
          end={{ x: 0.3, y: 1 }}
          style={{ padding: 16 }}
        >
          {/* Top: Badge + Live dot */}
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <LinearGradient
              colors={badgeColors}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={{
                flexDirection: "row",
                alignItems: "center",
                paddingHorizontal: 10,
                paddingVertical: 4,
                borderRadius: 20,
              }}
            >
              {isInProgress && (
                <View style={{ marginRight: 6, position: "relative" }}>
                  <View
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: 4,
                      backgroundColor: "#fff",
                    }}
                  />
                  <Animated.View
                    style={[
                      {
                        position: "absolute",
                        top: -2,
                        left: -2,
                        width: 12,
                        height: 12,
                        borderRadius: 6,
                        backgroundColor: "rgba(255,255,255,0.4)",
                      },
                      pulseStyle,
                    ]}
                  />
                </View>
              )}
              <Text style={{ color: "#fff", fontSize: 11, fontWeight: "800", letterSpacing: 0.5 }}>
                {badge}
              </Text>
            </LinearGradient>

            {isInProgress && (
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  backgroundColor: "rgba(52,211,153,0.12)",
                  paddingHorizontal: 8,
                  paddingVertical: 4,
                  borderRadius: 10,
                }}
              >
                <ClockIcon size={12} color="#34D399" />
                <Text style={{ color: "#34D399", fontSize: 11, fontWeight: "700", marginLeft: 4 }}>
                  {elapsed}
                </Text>
              </View>
            )}
          </View>

          {/* Category + Coach */}
          <View style={{ marginTop: 14 }}>
            <Text
              style={{ color: "#fff", fontSize: 16, fontWeight: "800", letterSpacing: 0.2 }}
              numberOfLines={1}
            >
              {item.category}
            </Text>
            <View style={{ flexDirection: "row", alignItems: "center", marginTop: 6 }}>
              <UserIcon size={13} color="rgba(255,255,255,0.4)" />
              <Text style={{ color: "rgba(255,255,255,0.6)", fontSize: 13, marginLeft: 5, fontWeight: "500" }}>
                {item.coach}
              </Text>
            </View>
          </View>

          {/* Info Row */}
          <View
            style={{
              flexDirection: "row",
              marginTop: 14,
              gap: 8,
            }}
          >
            {/* Sessions */}
            <View
              style={{
                flex: 1,
                backgroundColor: "rgba(255,255,255,0.04)",
                borderRadius: 12,
                padding: 10,
                borderWidth: 1,
                borderColor: "rgba(255,255,255,0.06)",
              }}
            >
              <BoltIcon size={14} color="#fccc3a" />
              <Text style={{ color: "rgba(255,255,255,0.5)", fontSize: 10, marginTop: 4, fontWeight: "600" }}>
                Sessions
              </Text>
              <Text style={{ color: "#fff", fontSize: 13, fontWeight: "700", marginTop: 2 }}>
                {item.sessions}
              </Text>
            </View>

            {/* Location */}
            <View
              style={{
                flex: 1,
                backgroundColor: "rgba(255,255,255,0.04)",
                borderRadius: 12,
                padding: 10,
                borderWidth: 1,
                borderColor: "rgba(255,255,255,0.06)",
              }}
            >
              <MapPinIcon size={14} color="#E7CA66" />
              <Text style={{ color: "rgba(255,255,255,0.5)", fontSize: 10, marginTop: 4, fontWeight: "600" }}>
                Location
              </Text>
              <Text
                style={{ color: "#fff", fontSize: 13, fontWeight: "700", marginTop: 2 }}
                numberOfLines={1}
              >
                {item.location || "-"}
              </Text>
            </View>

            {/* Type */}
            <View
              style={{
                flex: 1,
                backgroundColor: "rgba(255,255,255,0.04)",
                borderRadius: 12,
                padding: 10,
                borderWidth: 1,
                borderColor: "rgba(255,255,255,0.06)",
              }}
            >
              <FireIcon size={14} color="#E7CA66" />
              <Text style={{ color: "rgba(255,255,255,0.5)", fontSize: 10, marginTop: 4, fontWeight: "600" }}>
                Type
              </Text>
              <Text
                style={{ color: "#fff", fontSize: 13, fontWeight: "700", marginTop: 2 }}
                numberOfLines={1}
              >
                {item.category.split(" ")[0]}
              </Text>
            </View>
          </View>

          {/* Progress Bar */}
          <View style={{ marginTop: 14 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 6 }}>
              <Text style={{ color: "rgba(255,255,255,0.45)", fontSize: 11, fontWeight: "600" }}>
                Progress
              </Text>
              <Text style={{ color: "#E7CA66", fontSize: 11, fontWeight: "700" }}>
                {progress}%
              </Text>
            </View>
            <View
              style={{
                height: 6,
                borderRadius: 3,
                backgroundColor: "rgba(255,255,255,0.08)",
                overflow: "hidden",
              }}
            >
              <LinearGradient
                colors={isInProgress ? ["#34D399", "#10B981"] : ["#E7CA66", "#B8860B"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={{
                  height: 6,
                  borderRadius: 3,
                  width: `${Math.min(100, progress)}%`,
                }}
              />
            </View>
          </View>

          {/* Timeline row */}
          <View
            style={{
              flexDirection: "row",
              marginTop: 12,
              backgroundColor: "rgba(0,0,0,0.3)",
              borderRadius: 12,
              padding: 10,
              justifyContent: "space-between",
            }}
          >
            <View style={{ alignItems: "center", flex: 1 }}>
              <Text style={{ color: "rgba(255,255,255,0.4)", fontSize: 9, fontWeight: "600" }}>
                Start
              </Text>
              <Text style={{ color: "rgba(255,255,255,0.7)", fontSize: 10, fontWeight: "600", marginTop: 2 }}>
                {item.trainerStartedAt
                  ? new Date(item.trainerStartedAt).toLocaleTimeString("id-ID", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })
                  : "--:--"}
              </Text>
            </View>
            <View style={{ width: 1, backgroundColor: "rgba(255,255,255,0.1)" }} />
            <View style={{ alignItems: "center", flex: 1 }}>
              <Text style={{ color: "rgba(255,255,255,0.4)", fontSize: 9, fontWeight: "600" }}>
                Done
              </Text>
              <Text style={{ color: "rgba(255,255,255,0.7)", fontSize: 10, fontWeight: "600", marginTop: 2 }}>
                {item.trainerDoneAt
                  ? new Date(item.trainerDoneAt).toLocaleTimeString("id-ID", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })
                  : "--:--"}
              </Text>
            </View>
            <View style={{ width: 1, backgroundColor: "rgba(255,255,255,0.1)" }} />
            <View style={{ alignItems: "center", flex: 1 }}>
              <Text style={{ color: "rgba(255,255,255,0.4)", fontSize: 9, fontWeight: "600" }}>
                Confirm
              </Text>
              <Text style={{ color: "rgba(255,255,255,0.7)", fontSize: 10, fontWeight: "600", marginTop: 2 }}>
                {item.customerConfirmedAt
                  ? new Date(item.customerConfirmedAt).toLocaleTimeString("id-ID", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })
                  : "--:--"}
              </Text>
            </View>
          </View>

          {/* Notes */}
          {item.notes && (
            <Text
              style={{
                color: "rgba(255,255,255,0.4)",
                fontSize: 11,
                marginTop: 10,
                fontStyle: "italic",
              }}
              numberOfLines={2}
            >
              "{item.notes}"
            </Text>
          )}
        </LinearGradient>
      </Animated.View>
    </Animated.View>
  );
}
