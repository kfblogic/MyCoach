// app/customer/gym/index.tsx
import { sendNotification } from "@lib/notifications/sendNotification";
import { useMaxTrainerDistance } from "@hooks/customer/useMaxTrainerDistance";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { router, useFocusEffect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
// Ikon paket Figma (`assets_Figma/Icon_Asset_My_Coach_ID/Coach`) menggantikan
// heroicons. Nama lama dipertahankan sebagai alias supaya pemakaian di JSX
// tidak perlu diubah satu per satu — kontrak propnya sama ({size, color}).
import {
  BackIconFigma as ArrowLeftIcon,
  RestartIcon as ArrowPathIcon,
  NotificationIcon as BellAlertIcon,
  FlashIcon as BoltIcon,
  CalendarIcon as CalendarDaysIcon,
  CheckIcon as CheckCircleIcon,
  ChevronRightIcon,
  TodoIcon as ClipboardDocumentListIcon,
  ClockIcon,
  LightingIcon as FireIcon,
  HealthIcon as HeartIcon,
  SearchIcon as MagnifyingGlassIcon,
  LocationIcon as MapPinIcon,
  PlayIconFigma as PlayCircleIcon,
  StarIcon,
  GroupIcon as UserGroupIcon,
  CrossIcon as XMarkIcon,
} from "@lib/icons";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import { supabase } from "@lib/supabase";
import { logErrorToServer } from "@lib/errorLogger";
import { showAppAlert } from "@components/ui/AppAlert";
import { useProfile } from "@hooks/useProfile";
import {
  useBookingsRealtime,
  type EnrichedBooking,
} from "@hooks/useBookingsRealtime";
import {
  useTrainingSessionReportsRealtime,
  type TrainingSessionReport,
} from "@hooks/useTrainingSessionReportsRealtime";
import {
  useTrainerRealtime,
  type Trainer,
} from "@hooks/trainer/useTrainerRealtime";
import { useWorkoutLocation, WORKOUT_LOCATION_KEY } from "@hooks/customer/useWorkoutLocation";
import { Calendar } from "react-native-calendars";
import { useTrainerAvailabilityRealtime } from "@hooks/trainer/useTrainerAvailabilityRealtime";
import HeaderActions, { useHeaderContentTop } from "@ui/BackChatHeader";
import { CategoryLoader } from "@ui/CategoryLoader";
import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import { svgIcon } from "@lib/icons";
import { getGroupIcon } from "@lib/icons/categoryIcon";
import {
  goalsRows,
  parqRows as parqRowsOf,
  lifestyleRows,
  bodyRows,
  physicalRows,
} from "@lib/health/healthRows";
import {
  formatShortDate,
  isExpired,
  loadActiveAssessment,
  validUntil,
  type Assessment,
} from "@lib/health/customerAssessments";
import GymLocationSvg from "@icons/location.svg";
import GymAssessmentSvg from "@icons/assesment.svg";
import GymGoalsSvg from "@icons/goals.svg";
import GymHealthSvg from "@icons/health.svg";
import GymSearchSvg from "@icons/search.svg";
import GymNotesSvg from "@icons/notes.svg";
import GymBookingSvg from "@icons/booking.svg";
import GymFlashSvg from "@icons/flash.svg";
import GymClockSvg from "@icons/clock.svg";
import GymCheckSvg from "@icons/check.svg";
import GymCrossSvg from "@icons/cross.svg";
import GymChevronSvg from "@icons/chevron-right.svg";
import GymStartSvg from "@icons/start.svg";

const LOCATION_KEY = WORKOUT_LOCATION_KEY;

type WorkoutLocation = {
  id?: string;
  placeName?: string;
  addressDetail?: string;
  fullAddress?: string;
  latitude: number;
  longitude: number;
  isManual?: boolean;
  updatedAt?: number;
};

type HealthAnswer = {
  question: string;
  answer: string;
};

type HealthProfile = {
  parq_data?: unknown;
  lifestyle_data?: unknown;
  filled_by_trainer_name?: string | null;
  updated_at?: string | null;
};

type SessionStatusGroup =
  | "pending_payment"
  | "pending_confirmation"
  | "upcoming"
  | "ongoing"
  | "in_progress"
  | "waiting_customer_confirm"
  | "completed"
  | "cancelled";

type BookingSession = {
  date: string;
  time: string;
  status?: string;
  started_at?: string | null;
  done_at?: string | null;
};

type TrainingSessionItem = {
  id: string;
  bookingId: string;
  booking: EnrichedBooking;
  trainerId: string;
  trainerName: string;
  categoryId: string | null;
  categoryName: string;
  date: string;
  time: string;
  statusRaw: string;
  statusGroup: SessionStatusGroup;
  addressLabel: string;
  sessionIndex: number;
  sessionsTotal: number;
  sessionsCompleted: number;
};

type TrainerDistanceItem = Trainer & {
  distanceKm: number | null;
};

type PreviousTrainer = {
  trainerId: string;
  trainerName: string;
  categoryId: string | null;
  categoryName: string;
  sessionsDone: number;
  lastDate: string;
  rating: number;
};

type Palette = {
  isLight: boolean;
  accent: string;
  text: string;
  subtext: string;
  muted: string;
  surface: string;
  surfaceAlt: string;
  surfaceMuted: string;
  border: string;
  input: string;
  placeholder: string;
  iconSurface: string;
  inverseText: string;
  shadow: string;
};

type FontScale = {
  hero: number;
  title: number;
  section: number;
  body: number;
  small: number;
  tiny: number;
};

type SpaceScale = {
  page: number;
  xs: number;
  sm: number;
  md: number;
  lg: number;
  xl: number;
};

const pad2 = (n: number): string => String(n).padStart(2, "0");

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

const todayStr = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
};

const normalizeHM = (value?: string | null): string => {
  if (!value) return "00:00";
  const raw = value.trim().toUpperCase();

  if (raw.endsWith("AM") || raw.endsWith("PM")) {
    const [hm, ap] = raw.split(" ");
    let [h, m] = hm.split(":").map((part) => parseInt(part || "0", 10));
    if (ap === "PM" && h < 12) h += 12;
    if (ap === "AM" && h === 12) h = 0;
    return `${pad2(h)}:${pad2(m || 0)}`;
  }

  const [h, m] = raw.split(":");
  return `${pad2(parseInt(h || "0", 10))}:${pad2(
    parseInt((m || "0").slice(0, 2), 10),
  )}`;
};

const toDateTime = (date: string, time: string): Date =>
  new Date(`${date}T${normalizeHM(time)}:00`);

const formatDate = (date?: string | null, withYear = false): string => {
  if (!date) return "-";
  try {
    return new Date(`${date}T12:00:00`).toLocaleDateString("id-ID", {
      weekday: "short",
      day: "numeric",
      month: "short",
      ...(withYear ? { year: "numeric" as const } : {}),
    });
  } catch {
    return date;
  }
};

const formatUpdated = (date?: string | null): string => {
  if (!date) return "-";
  try {
    return new Date(date).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return date;
  }
};

const toRad = (deg: number): number => (deg * Math.PI) / 180;

const distanceKm = (
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number => {
  const earthRadiusKm = 6371.0088;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) ** 2;
  return 2 * earthRadiusKm * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

const normalizeHealthRows = (value: unknown): HealthAnswer[] => {
  if (!Array.isArray(value)) return [];

  return value
    .map((row) => {
      if (!row || typeof row !== "object") return null;
      const candidate = row as Record<string, unknown>;
      const question = String(candidate.question ?? "").trim();
      const answer = String(candidate.answer ?? "").trim();
      if (!question && !answer) return null;
      return {
        question: question || "Pertanyaan",
        answer: answer || "-",
      };
    })
    .filter((row): row is HealthAnswer => Boolean(row));
};

const isPositiveAnswer = (answer: string): boolean =>
  answer.trim().toLowerCase().startsWith("ya");

const getInitials = (name: string): string => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "T";
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
};

const statusInfo: Record<
  SessionStatusGroup,
  { label: string; description: string; color: string }
> = {
  pending_payment: {
    label: "Menunggu Pembayaran",
    description: "Selesaikan pembayaran agar sesi bisa diproses.",
    color: "#F59E0B",
  },
  pending_confirmation: {
    label: "Menunggu Trainer",
    description: "Trainer perlu mengkonfirmasi jadwal ini.",
    color: "#F59E0B",
  },
  upcoming: {
    label: "Upcoming",
    description: "Latihan sudah terjadwal.",
    color: "#3B82F6",
  },
  ongoing: {
    label: "Ongoing Hari Ini",
    description: "Sesi hari ini siap berlangsung.",
    color: "#22C55E",
  },
  in_progress: {
    label: "Sedang Berlangsung",
    description: "Trainer sedang menjalankan sesi latihan.",
    color: "#A855F7",
  },
  waiting_customer_confirm: {
    label: "Perlu Konfirmasi",
    description: "Trainer sudah selesai, konfirmasi dari Anda dibutuhkan.",
    color: "#E7CA66",
  },
  completed: {
    label: "Selesai",
    description: "Latihan sudah selesai.",
    color: "#10B981",
  },
  cancelled: {
    label: "Dibatalkan",
    description: "Sesi tidak aktif.",
    color: "#EF4444",
  },
};

const deriveSessionGroup = (
  booking: EnrichedBooking,
  session: BookingSession,
): SessionStatusGroup => {
  if (booking.status_group === "pending_payment") return "pending_payment";

  const status = String(session.status || "upcoming").toLowerCase();
  if (status === "completed") return "completed";
  if (status === "cancelled" || status === "cancel_pending") return "cancelled";
  if (status === "waiting_customer_confirm") return "waiting_customer_confirm";
  if (status === "in_progress") return "in_progress";
  if (status === "ongoing") return "ongoing";
  if (status === "pending_confirmation") return "pending_confirmation";
  if (session.date === todayStr()) return "ongoing";
  return "upcoming";
};

// Prioritas status agregat untuk kartu paket (sesi paling "mendesak" yang ditampilkan)
const STATUS_PRIORITY: SessionStatusGroup[] = [
  "waiting_customer_confirm",
  "in_progress",
  "ongoing",
  "pending_confirmation",
  "pending_payment",
  "upcoming",
  "completed",
  "cancelled",
];

function SectionHeader({
  title,
  subtitle,
  actionLabel,
  count,
  color,
  onAction,
  palette,
  fs,
}: {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  count?: number;
  color?: string;
  onAction?: () => void;
  palette: Palette;
  fs: FontScale;
}): React.ReactNode {
  const accent = color || palette.accent;

  return (
    <View style={{ marginBottom: hp("1.4%") }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: wp("2.5%"),
        }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            flex: 1,
            gap: wp("2%"),
          }}
        >
          <View
            style={{
              width: wp("1%"),
              height: hp("2.2%"),
              borderRadius: wp("0.5%"),
              backgroundColor: accent,
            }}
          />
          <Text
            style={{
              color: palette.text,
              fontWeight: "900",
              fontSize: fs.section,
              flexShrink: 1,
            }}
            numberOfLines={1}
          >
            {title}
          </Text>
          {typeof count === "number" ? (
            <View
              style={{
                paddingHorizontal: wp("2.2%"),
                paddingVertical: hp("0.25%"),
                borderRadius: wp("4%"),
                backgroundColor: `${accent}18`,
                borderWidth: 1,
                borderColor: `${accent}35`,
              }}
            >
              <Text
                style={{
                  color: accent,
                  fontWeight: "900",
                  fontSize: fs.tiny,
                }}
              >
                {count}
              </Text>
            </View>
          ) : null}
        </View>

        {actionLabel && onAction ? (
          <TouchableOpacity onPress={onAction} activeOpacity={0.85}>
            <Text
              style={{
                color: palette.accent,
                fontWeight: "800",
                fontSize: fs.small,
              }}
            >
              {actionLabel}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>
      {subtitle ? (
        <Text
          style={{
            color: palette.subtext,
            fontSize: fs.small,
            marginTop: hp("0.45%"),
            lineHeight: fs.small + hp("0.7%"),
          }}
        >
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
}

function StatusBadge({
  group,
  fs,
}: {
  group: SessionStatusGroup;
  fs: FontScale;
}): React.ReactNode {
  const cfg = statusInfo[group];
  return (
    <View
      style={{
        alignSelf: "flex-start",
        paddingHorizontal: wp("2.4%"),
        paddingVertical: hp("0.45%"),
        borderRadius: wp("5%"),
        backgroundColor: `${cfg.color}16`,
        borderWidth: 1,
        borderColor: `${cfg.color}45`,
      }}
    >
      <Text
        style={{
          color: cfg.color,
          fontSize: fs.tiny,
          fontWeight: "900",
        }}
        numberOfLines={1}
      >
        {cfg.label}
      </Text>
    </View>
  );
}

function EmptyState({
  title,
  description,
  icon,
  palette,
  fs,
}: {
  title: string;
  description: string;
  icon: React.ReactNode;
  palette: Palette;
  fs: FontScale;
}): React.ReactNode {
  return (
    <View
      style={{
        borderRadius: wp("4.5%"),
        borderWidth: 1,
        borderStyle: "dashed",
        borderColor: palette.border,
        backgroundColor: palette.surfaceMuted,
        paddingHorizontal: wp("6%"),
        paddingVertical: hp("3.5%"),
        alignItems: "center",
      }}
    >
      {icon}
      <Text
        style={{
          color: palette.text,
          fontWeight: "900",
          fontSize: fs.body,
          marginTop: hp("1.3%"),
          textAlign: "center",
        }}
      >
        {title}
      </Text>
      <Text
        style={{
          color: palette.subtext,
          fontSize: fs.small,
          marginTop: hp("0.7%"),
          lineHeight: fs.small + hp("0.7%"),
          textAlign: "center",
        }}
      >
        {description}
      </Text>
    </View>
  );
}

function TrainingCard({
  item,
  palette,
  fs,
  space,
  onPress,
}: {
  item: TrainingSessionItem;
  palette: Palette;
  fs: FontScale;
  space: SpaceScale;
  onPress: () => void;
}): React.ReactNode {
  const cfg = statusInfo[item.statusGroup];
  const progress =
    item.sessionsTotal > 0
      ? Math.round((item.sessionsCompleted / item.sessionsTotal) * 100)
      : 0;

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.9}
      style={{
        marginBottom: hp("1.2%"),
        borderRadius: wp("4.5%"),
        borderWidth: 1,
        borderColor: `${cfg.color}35`,
        backgroundColor: palette.surface,
        overflow: "hidden",
      }}
    >
      <View style={{ height: hp("0.45%"), backgroundColor: cfg.color }} />
      <View style={{ padding: space.md }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "flex-start",
            justifyContent: "space-between",
            gap: wp("3%"),
          }}
        >
          <View style={{ flex: 1 }}>
            <StatusBadge group={item.statusGroup} fs={fs} />
            <Text
              style={{
                color: palette.text,
                fontWeight: "900",
                fontSize: fs.body,
                marginTop: hp("1%"),
              }}
              numberOfLines={1}
            >
              {item.categoryName}
            </Text>
            <Text
              style={{
                color: palette.subtext,
                fontSize: fs.small,
                marginTop: hp("0.45%"),
              }}
              numberOfLines={1}
            >
              {item.trainerName}
            </Text>
          </View>

          <View
            style={{
              width: wp("11%"),
              height: wp("11%"),
              maxWidth: 52,
              maxHeight: 52,
              borderRadius: wp("5.5%"),
              backgroundColor: `${cfg.color}16`,
              alignItems: "center",
              justifyContent: "center",
              borderWidth: 1,
              borderColor: `${cfg.color}35`,
            }}
          >
            {item.statusGroup === "in_progress" ? (
              <PlayCircleIcon size={wp("5.6%")} color={cfg.color} />
            ) : item.statusGroup === "waiting_customer_confirm" ? (
              <BellAlertIcon size={wp("5.3%")} color={cfg.color} />
            ) : item.statusGroup === "completed" ? (
              <CheckCircleIcon size={wp("5.3%")} color={cfg.color} />
            ) : (
              <CalendarDaysIcon size={wp("5.3%")} color={cfg.color} />
            )}
          </View>
        </View>

        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            flexWrap: "wrap",
            gap: wp("2%"),
            marginTop: hp("1.5%"),
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: wp("1.2%"),
              backgroundColor: palette.surfaceAlt,
              borderRadius: wp("3.2%"),
              paddingHorizontal: wp("2.7%"),
              paddingVertical: hp("0.75%"),
              borderWidth: 1,
              borderColor: palette.border,
            }}
          >
            <ClockIcon size={wp("3.4%")} color={cfg.color} />
            <Text
              style={{
                color: palette.text,
                fontSize: fs.small,
                fontWeight: "800",
              }}
            >
              {formatDate(item.date)}. {normalizeHM(item.time)}
            </Text>
          </View>

          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: wp("1.2%"),
              backgroundColor: palette.surfaceAlt,
              borderRadius: wp("3.2%"),
              paddingHorizontal: wp("2.7%"),
              paddingVertical: hp("0.75%"),
              borderWidth: 1,
              borderColor: palette.border,
            }}
          >
            <MapPinIcon size={wp("3.4%")} color={palette.accent} />
            <Text
              style={{
                color: palette.subtext,
                fontSize: fs.small,
                maxWidth: wp("42%"),
              }}
              numberOfLines={1}
            >
              {item.addressLabel}
            </Text>
          </View>
        </View>

        <View style={{ marginTop: hp("1.6%") }}>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: hp("0.65%"),
            }}
          >
            <Text
              style={{
                color: palette.subtext,
                fontSize: fs.tiny,
                fontWeight: "800",
              }}
            >
              Progress paket
            </Text>
            <Text
              style={{
                color: cfg.color,
                fontSize: fs.tiny,
                fontWeight: "900",
              }}
            >
              {item.sessionsCompleted}/{item.sessionsTotal} sesi
            </Text>
          </View>
          <View
            style={{
              height: hp("0.75%"),
              borderRadius: hp("0.4%"),
              backgroundColor: palette.isLight
                ? "rgba(15,23,42,0.08)"
                : "rgba(255,255,255,0.08)",
              overflow: "hidden",
            }}
          >
            <View
              style={{
                height: "100%",
                width: `${clamp(progress, 6, 100)}%`,
                backgroundColor: cfg.color,
                borderRadius: hp("0.4%"),
              }}
            />
          </View>
        </View>

        <View
          style={{
            marginTop: hp("1.4%"),
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Text
            style={{
              color: palette.subtext,
              fontSize: fs.small,
              flex: 1,
              paddingRight: wp("3%"),
            }}
            numberOfLines={2}
          >
            {cfg.description}
          </Text>
          <ChevronRightIcon size={wp("4.2%")} color={palette.accent} />
        </View>
      </View>
    </TouchableOpacity>
  );
}

type PackageTimelineItem = {
  bookingId: string;
  booking: EnrichedBooking;
  trainerName: string;
  categoryName: string;
  addressLabel: string;
  sessionsTotal: number;
  sessionsCompleted: number;
  aggregateGroup: SessionStatusGroup;
  sessions: TrainingSessionItem[];
  nextDate: string;
  nextTime: string;
};

function PackageCard({
  pkg,
  palette,
  fs,
  space,
  onSelectSession,
}: {
  pkg: PackageTimelineItem;
  palette: Palette;
  fs: FontScale;
  space: SpaceScale;
  onSelectSession: (item: TrainingSessionItem) => void;
}): React.ReactNode {
  const [expanded, setExpanded] = useState(false);
  const cfg = statusInfo[pkg.aggregateGroup];
  const allSessions = Array.isArray(pkg.booking.sessions)
    ? ([...(pkg.booking.sessions as BookingSession[])].sort(
        (a, b) => toDateTime(a.date, a.time).getTime() - toDateTime(b.date, b.time).getTime(),
      ))
    : [];
  const total = pkg.sessionsTotal || allSessions.length;
  const progress = total > 0 ? Math.round((pkg.sessionsCompleted / total) * 100) : 0;
  const statuses = new Set(allSessions.map((s) => String(s.status || "upcoming")));
  const isMixed = statuses.size > 1;

  return (
    <View
      style={{
        marginBottom: hp("1.2%"),
        borderRadius: wp("4.5%"),
        borderWidth: 1,
        borderColor: `${cfg.color}35`,
        backgroundColor: palette.surface,
        overflow: "hidden",
      }}
    >
      <View style={{ height: hp("0.45%"), backgroundColor: cfg.color }} />
      <View style={{ padding: space.md }}>
        {/* Header */}
        <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: wp("3%") }}>
          <View style={{ flex: 1 }}>
            <View style={{ alignSelf: "flex-start", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20, backgroundColor: `${cfg.color}18`, borderWidth: 1, borderColor: `${cfg.color}50` }}>
              <Text style={{ color: cfg.color, fontSize: fs.tiny, fontWeight: "800" }}>{cfg.label}</Text>
            </View>
            <Text style={{ color: palette.text, fontWeight: "900", fontSize: fs.body, marginTop: hp("1%") }} numberOfLines={1}>
              {pkg.categoryName}
            </Text>
            <Text style={{ color: palette.subtext, fontSize: fs.small, marginTop: hp("0.45%") }} numberOfLines={1}>
              {pkg.trainerName}
            </Text>
          </View>
          <View style={{ width: wp("11%"), height: wp("11%"), maxWidth: 52, maxHeight: 52, borderRadius: wp("5.5%"), backgroundColor: `${cfg.color}16`, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: `${cfg.color}35` }}>
            {pkg.aggregateGroup === "in_progress" ? (
              <PlayCircleIcon size={wp("5.6%")} color={cfg.color} />
            ) : pkg.aggregateGroup === "waiting_customer_confirm" ? (
              <BellAlertIcon size={wp("5.3%")} color={cfg.color} />
            ) : (
              <CalendarDaysIcon size={wp("5.3%")} color={cfg.color} />
            )}
          </View>
        </View>

        {/* Next session + address chips */}
        <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: wp("2%"), marginTop: hp("1.5%") }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: wp("1.2%"), backgroundColor: palette.surfaceAlt, borderRadius: wp("3.2%"), paddingHorizontal: wp("2.7%"), paddingVertical: hp("0.75%"), borderWidth: 1, borderColor: palette.border }}>
            <ClockIcon size={wp("3.4%")} color={cfg.color} />
            <Text style={{ color: palette.text, fontSize: fs.small, fontWeight: "800" }}>
              {formatDate(pkg.nextDate)}. {normalizeHM(pkg.nextTime)}
            </Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: wp("1.2%"), backgroundColor: palette.surfaceAlt, borderRadius: wp("3.2%"), paddingHorizontal: wp("2.7%"), paddingVertical: hp("0.75%"), borderWidth: 1, borderColor: palette.border }}>
            <MapPinIcon size={wp("3.4%")} color={palette.accent} />
            <Text style={{ color: palette.subtext, fontSize: fs.small, maxWidth: wp("42%") }} numberOfLines={1}>
              {pkg.addressLabel}
            </Text>
          </View>
        </View>

        {/* Progress paket (warna netral/emas, bukan warna status) */}
        <View style={{ marginTop: hp("1.6%") }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: hp("0.65%") }}>
            <Text style={{ color: palette.subtext, fontSize: fs.tiny, fontWeight: "800" }}>Progres paket</Text>
            <Text style={{ color: palette.accent, fontSize: fs.tiny, fontWeight: "900" }}>
              {pkg.sessionsCompleted}/{total} selesai
            </Text>
          </View>
          <View style={{ height: hp("0.75%"), borderRadius: hp("0.4%"), backgroundColor: palette.isLight ? "rgba(15,23,42,0.08)" : "rgba(255,255,255,0.08)", overflow: "hidden" }}>
            <View style={{ height: "100%", width: `${clamp(progress, 4, 100)}%`, backgroundColor: palette.accent, borderRadius: hp("0.4%") }} />
          </View>
        </View>

        {/* Toggle detail sesi */}
        <TouchableOpacity
          onPress={() => setExpanded((v) => !v)}
          activeOpacity={0.8}
          style={{ marginTop: hp("1.4%"), flexDirection: "row", alignItems: "center", justifyContent: "center", gap: wp("1.5%"), paddingVertical: hp("0.9%"), borderRadius: wp("3%"), backgroundColor: palette.surfaceAlt, borderWidth: 1, borderColor: palette.border }}
        >
          <Text style={{ color: palette.accent, fontSize: fs.small, fontWeight: "800" }}>
            {expanded ? "Sembunyikan detail sesi" : `Lihat detail ${allSessions.length} sesi`}
          </Text>
          {isMixed && !expanded && (
            <View style={{ paddingHorizontal: 6, paddingVertical: 1, borderRadius: 6, backgroundColor: "#F59E0B20" }}>
              <Text style={{ color: "#F59E0B", fontSize: fs.tiny, fontWeight: "700" }}>status campuran</Text>
            </View>
          )}
          <View style={{ transform: [{ rotate: expanded ? "90deg" : "0deg" }] }}>
            <ChevronRightIcon size={wp("3.6%")} color={palette.accent} />
          </View>
        </TouchableOpacity>

        {/* Detail sesi per-sesi */}
        {expanded && (
          <View style={{ marginTop: hp("1%"), gap: hp("0.8%") }}>
            {allSessions.map((s, i) => {
              const grp = deriveSessionGroup(pkg.booking, s);
              const info = statusInfo[grp];
              const activeItem = pkg.sessions.find(
                (it) => it.date === s.date && normalizeHM(it.time) === normalizeHM(s.time),
              );
              // Fallback item agar semua sesi bisa diklik
              const sessionItem: TrainingSessionItem = activeItem ?? {
                id: `${pkg.bookingId}-${s.date}-${s.time}`,
                bookingId: pkg.bookingId,
                booking: pkg.booking,
                trainerId: pkg.booking.coach_id,
                trainerName: pkg.trainerName,
                categoryId: pkg.booking.category_id ?? null,
                categoryName: pkg.categoryName,
                date: s.date,
                time: s.time,
                statusRaw: s.status ?? "upcoming",
                statusGroup: grp,
                addressLabel: pkg.addressLabel,
                sessionIndex: i + 1,
                sessionsTotal: pkg.sessionsTotal,
                sessionsCompleted: pkg.sessionsCompleted,
              };
              return (
                <TouchableOpacity
                  key={`${s.date}-${s.time}-${i}`}
                  activeOpacity={0.7}
                  onPress={() => onSelectSession(sessionItem)}
                  style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: wp("3%"), paddingVertical: hp("1%"), borderRadius: wp("3%"), backgroundColor: palette.surfaceAlt, borderWidth: 1, borderColor: palette.border }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: wp("2%"), flex: 1 }}>
                    <Text style={{ color: palette.muted, fontSize: fs.tiny, fontWeight: "800", width: wp("5%") }}>{i + 1}.</Text>
                    <CalendarDaysIcon size={wp("3.4%")} color={palette.subtext} />
                    <Text style={{ color: palette.text, fontSize: fs.small }} numberOfLines={1}>
                      {formatDate(s.date)}. {normalizeHM(s.time)}
                    </Text>
                  </View>
                  <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20, backgroundColor: `${info.color}18`, borderWidth: 1, borderColor: `${info.color}50` }}>
                    <Text style={{ color: info.color, fontSize: fs.tiny, fontWeight: "800" }}>{info.label}</Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </View>
    </View>
  );
}

function TrainerCard({
  trainer,
  palette,
  fs,
  space,
  onOpen,
  onBook,
}: {
  trainer: TrainerDistanceItem;
  palette: Palette;
  fs: FontScale;
  space: SpaceScale;
  onOpen: () => void;
  onBook: () => void;
}): React.ReactNode {
  const categoryText = trainer.categories.length
    ? trainer.categories.map((cat) => cat.name).join(" . ")
    : "Personal Coach";
  const firstCategory = trainer.categories[0] ?? null;

  return (
    <View
      style={{
        borderRadius: wp("4.5%"),
        borderWidth: 1,
        borderColor: palette.border,
        backgroundColor: palette.surface,
        padding: space.md,
        marginBottom: hp("1.2%"),
      }}
    >
      <TouchableOpacity
        onPress={onOpen}
        activeOpacity={0.9}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: wp("3%"),
        }}
      >
        {trainer.avatar_url ? (
          <Image
            source={{ uri: trainer.avatar_url }}
            style={{
              width: wp("14%"),
              height: wp("14%"),
              maxWidth: 64,
              maxHeight: 64,
              borderRadius: wp("7%"),
              backgroundColor: palette.surfaceAlt,
              borderWidth: 1,
              borderColor: palette.accent,
            }}
          />
        ) : (
          <View
            style={{
              width: wp("14%"),
              height: wp("14%"),
              maxWidth: 64,
              maxHeight: 64,
              borderRadius: wp("7%"),
              backgroundColor: `${palette.accent}18`,
              borderWidth: 1,
              borderColor: palette.accent,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text
              style={{
                color: palette.accent,
                fontWeight: "900",
                fontSize: fs.title,
              }}
            >
              {getInitials(trainer.name)}
            </Text>
          </View>
        )}

        <View style={{ flex: 1 }}>
          <Text
            style={{
              color: palette.text,
              fontSize: fs.body,
              fontWeight: "900",
            }}
            numberOfLines={1}
          >
            {trainer.name}
          </Text>
          <Text
            style={{
              color: palette.subtext,
              fontSize: fs.small,
              marginTop: hp("0.35%"),
            }}
            numberOfLines={1}
          >
            {categoryText}
          </Text>

          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              alignItems: "center",
              gap: wp("2.2%"),
              marginTop: hp("0.85%"),
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: wp("1%") }}>
              <StarIcon size={wp("3.5%")} color="#FBBF24" />
              <Text
                style={{
                  color: "#FBBF24",
                  fontWeight: "900",
                  fontSize: fs.small,
                }}
              >
                {trainer.rating.toFixed(1)}
              </Text>
            </View>
            {typeof trainer.experience_years === "number" ? (
              <Text style={{ color: palette.subtext, fontSize: fs.small }}>
                {trainer.experience_years}+ tahun
              </Text>
            ) : null}
            {trainer.distanceKm != null ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: wp("1%") }}>
                <MapPinIcon size={wp("3.4%")} color={palette.accent} />
                <Text
                  style={{
                    color: palette.accent,
                    fontWeight: "800",
                    fontSize: fs.small,
                  }}
                >
                  {trainer.distanceKm.toFixed(1)} km
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      </TouchableOpacity>

      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: wp("2.5%"),
          marginTop: hp("1.5%"),
          paddingTop: hp("1.3%"),
          borderTopWidth: 1,
          borderTopColor: palette.border,
        }}
      >
        <Text
          style={{
            color: palette.subtext,
            fontSize: fs.small,
            flex: 1,
          }}
          numberOfLines={1}
        >
          {typeof trainer.min_price === "number"
            ? `Mulai Rp ${trainer.min_price.toLocaleString("id-ID")}`
            : firstCategory
              ? `Kategori ${firstCategory.name}`
              : "Lihat layanan trainer"}
        </Text>
        <TouchableOpacity
          onPress={onBook}
          activeOpacity={0.88}
          style={{
            backgroundColor: palette.accent,
            paddingHorizontal: wp("3.8%"),
            paddingVertical: hp("0.95%"),
            borderRadius: wp("7%"),
            flexDirection: "row",
            alignItems: "center",
            gap: wp("1.5%"),
          }}
        >
          <ArrowPathIcon size={wp("3.6%")} color="#000000" />
          <Text
            style={{
              color: "#000000",
              fontWeight: "900",
              fontSize: fs.small,
            }}
          >
            Pesan
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function TrainingDetailModal({
  visible,
  item,
  report,
  palette,
  fs,
  space,
  onClose,
  onFeedback,
  onTambahSesi,
  onAjukanKendala,
}: {
  visible: boolean;
  item: TrainingSessionItem | null;
  report: TrainingSessionReport | null;
  palette: Palette;
  fs: FontScale;
  space: SpaceScale;
  onClose: () => void;
  onFeedback: (item: TrainingSessionItem) => void;
  onTambahSesi: (item: TrainingSessionItem) => void;
  onAjukanKendala: (item: TrainingSessionItem) => void;
}): React.ReactNode {
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);
  const [localPhotoUrl, setLocalPhotoUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) { setLocalPhotoUrl(null); return; }
    const paths = report?.photo_path;
    if (!paths?.length) { setPhotoUrls([]); return; }
    (async () => {
      const urls = await Promise.all(
        paths.map(async (p: string) => {
          const { data } = await supabase.storage
            .from("training-session-photos")
            .createSignedUrl(p, 3600);
          return data?.signedUrl ?? "";
        })
      );
      setPhotoUrls(urls.filter(Boolean));
    })();
  }, [report?.photo_path, visible]);

  const cfg = item ? statusInfo[item.statusGroup] : statusInfo["upcoming"];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View
        style={{
          flex: 1,
          backgroundColor: "rgba(0,0,0,0.72)",
          justifyContent: "flex-end",
        }}
      >
        {/* Photo viewer overlay — dalam Modal yang sama */}
        {localPhotoUrl ? (
          <Pressable
            style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.95)", zIndex: 999, justifyContent: "center", alignItems: "center" }}
            onPress={() => setLocalPhotoUrl(null)}
          >
            <Image source={{ uri: localPhotoUrl }} style={{ width: "100%", height: "70%" }} resizeMode="contain" />
            <Text style={{ color: "rgba(255,255,255,0.5)", fontSize: 12, marginTop: 16 }}>Tap untuk tutup</Text>
          </Pressable>
        ) : null}

        {item ? <View
          style={{
            maxHeight: hp("88%"),
            borderTopLeftRadius: wp("7%"),
            borderTopRightRadius: wp("7%"),
            backgroundColor: palette.surface,
            borderTopWidth: 1,
            borderColor: palette.border,
          }}
        >
          <View
            style={{
              paddingHorizontal: space.page,
              paddingTop: hp("1.5%"),
              paddingBottom: hp("1.2%"),
            }}
          >
            <View
              style={{
                alignSelf: "center",
                width: wp("12%"),
                height: hp("0.45%"),
                borderRadius: hp("0.3%"),
                backgroundColor: palette.border,
                marginBottom: hp("1.4%"),
              }}
            />
            <View
              style={{
                flexDirection: "row",
                alignItems: "flex-start",
                justifyContent: "space-between",
                gap: wp("3%"),
              }}
            >
              <View style={{ flex: 1 }}>
                <StatusBadge group={item.statusGroup} fs={fs} />
                <Text
                  style={{
                    color: palette.text,
                    fontSize: fs.title,
                    fontWeight: "900",
                    marginTop: hp("0.9%"),
                  }}
                >
                  {item.categoryName}
                </Text>
                <Text
                  style={{
                    color: palette.subtext,
                    fontSize: fs.small,
                    marginTop: hp("0.4%"),
                  }}
                >
                  {item.trainerName} . {formatDate(item.date, true)} .{" "}
                  {normalizeHM(item.time)}
                </Text>
              </View>
              <TouchableOpacity
                onPress={onClose}
                style={{
                  width: wp("10%"),
                  height: wp("10%"),
                  maxWidth: 44,
                  maxHeight: 44,
                  borderRadius: wp("5%"),
                  backgroundColor: palette.iconSurface,
                  borderWidth: 1,
                  borderColor: palette.border,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <XMarkIcon size={wp("4.6%")} color={palette.accent} />
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              paddingHorizontal: space.page,
              paddingBottom: hp("3.5%"),
            }}
          >
            <View
              style={{
                borderRadius: wp("4.2%"),
                borderWidth: 1,
                borderColor: `${cfg.color}40`,
                backgroundColor: `${cfg.color}12`,
                padding: space.md,
                marginBottom: hp("1.4%"),
              }}
            >
              <Text
                style={{
                  color: cfg.color,
                  fontSize: fs.body,
                  fontWeight: "900",
                }}
              >
                {cfg.description}
              </Text>
              <Text
                style={{
                  color: palette.subtext,
                  fontSize: fs.small,
                  marginTop: hp("0.6%"),
                  lineHeight: fs.small + hp("0.75%"),
                }}
              >
                Lokasi: {item.addressLabel}
              </Text>
            </View>

            <Text
              style={{
                color: palette.accent,
                fontWeight: "900",
                fontSize: fs.body,
                marginBottom: hp("0.9%"),
              }}
            >
              Jadwal Dalam Booking
            </Text>
            {(item.booking.sessions as BookingSession[]).map((session, index) => {
              const group = deriveSessionGroup(item.booking, session);
              const info = statusInfo[group];
              return (
                <View
                  key={`${session.date}-${session.time}-${index}`}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: wp("2.2%"),
                    paddingVertical: hp("1%"),
                    borderBottomWidth:
                      index < item.booking.sessions.length - 1 ? 1 : 0,
                    borderBottomColor: palette.border,
                  }}
                >
                  <View
                    style={{
                      width: wp("2%"),
                      height: wp("2%"),
                      borderRadius: wp("1%"),
                      backgroundColor: info.color,
                    }}
                  />
                  <Text
                    style={{
                      color: palette.text,
                      fontSize: fs.small,
                      flex: 1,
                    }}
                  >
                    {formatDate(session.date)} . {normalizeHM(session.time)}
                  </Text>
                  <Text
                    style={{
                      color: info.color,
                      fontWeight: "900",
                      fontSize: fs.tiny,
                    }}
                  >
                    {info.label}
                  </Text>
                </View>
              );
            })}

            {report ? (
              <View
                style={{
                  borderRadius: wp("4.2%"),
                  borderWidth: 1,
                  borderColor: palette.border,
                  backgroundColor: palette.surfaceAlt,
                  padding: space.md,
                  marginTop: hp("1.8%"),
                }}
              >
                <Text
                  style={{
                    color: palette.accent,
                    fontWeight: "900",
                    fontSize: fs.body,
                    marginBottom: hp("1%"),
                  }}
                >
                  Laporan Latihan
                </Text>
                <View
                  style={{
                    flexDirection: "row",
                    gap: wp("2.5%"),
                    marginBottom: hp("1.2%"),
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: palette.subtext, fontSize: fs.tiny }}>
                      Durasi
                    </Text>
                    <Text
                      style={{
                        color: palette.text,
                        fontSize: fs.body,
                        fontWeight: "900",
                      }}
                    >
                      {report.duration_minutes ?? 0} mnt
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: palette.subtext, fontSize: fs.tiny }}>
                      Kalori
                    </Text>
                    <Text
                      style={{
                        color: "#EF4444",
                        fontSize: fs.body,
                        fontWeight: "900",
                      }}
                    >
                      {report.calories_burned ?? 0} kkal
                    </Text>
                  </View>
                </View>

                {report.trainings?.length ? (
                  <View style={{ marginBottom: hp("1.2%") }}>
                    <Text
                      style={{
                        color: palette.subtext,
                        fontWeight: "800",
                        fontSize: fs.small,
                        marginBottom: hp("0.6%"),
                      }}
                    >
                      Latihan yang dilakukan
                    </Text>
                    <View
                      style={{
                        flexDirection: "row",
                        flexWrap: "wrap",
                        gap: wp("1.6%"),
                      }}
                    >
                      {report.trainings.map((training, index) => (
                        <View
                          key={`${training}-${index}`}
                          style={{
                            backgroundColor: `${palette.accent}16`,
                            borderWidth: 1,
                            borderColor: `${palette.accent}30`,
                            paddingHorizontal: wp("2.4%"),
                            paddingVertical: hp("0.55%"),
                            borderRadius: wp("3%"),
                          }}
                        >
                          <Text
                            style={{
                              color: palette.accent,
                              fontSize: fs.tiny,
                              fontWeight: "800",
                            }}
                          >
                            {training}
                          </Text>
                        </View>
                      ))}
                    </View>
                  </View>
                ) : null}

                {report.needs?.length ? (
                  <View style={{ marginBottom: hp("1.2%") }}>
                    <Text
                      style={{
                        color: palette.subtext,
                        fontWeight: "800",
                        fontSize: fs.small,
                        marginBottom: hp("0.5%"),
                      }}
                    >
                      Kebutuhan / catatan trainer
                    </Text>
                    {report.needs.map((need, index) => (
                      <Text
                        key={`${need}-${index}`}
                        style={{
                          color: palette.text,
                          fontSize: fs.small,
                          lineHeight: fs.small + hp("0.75%"),
                        }}
                      >
                        - {need}
                      </Text>
                    ))}
                  </View>
                ) : null}

                {report.feedback ? (
                  <View
                    style={{
                      borderLeftWidth: wp("0.8%"),
                      borderLeftColor: palette.accent,
                      paddingLeft: wp("3%"),
                      marginBottom: hp("1.2%"),
                    }}
                  >
                    <Text
                      style={{
                        color: palette.subtext,
                        fontWeight: "800",
                        fontSize: fs.small,
                        marginBottom: hp("0.4%"),
                      }}
                    >
                      Feedback trainer
                    </Text>
                    <Text
                      style={{
                        color: palette.text,
                        fontSize: fs.small,
                        lineHeight: fs.small + hp("0.85%"),
                      }}
                    >
                      {report.feedback}
                    </Text>
                  </View>
                ) : null}

                {/* Bukti foto pelatihan dari trainer */}
                {photoUrls.length > 0 ? (
                  <View>
                    <Text style={{ color: palette.subtext, fontWeight: "800", fontSize: fs.small, marginBottom: hp("0.8%") }}>
                      Bukti Pelatihan
                    </Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                      {photoUrls.map((url, i) => (
                        <TouchableOpacity key={i} activeOpacity={0.85} onPress={() => setLocalPhotoUrl(url)}>
                          <Image
                            source={{ uri: url }}
                            style={{ width: wp("35%"), height: wp("35%"), borderRadius: wp("3%") }}
                            resizeMode="cover"
                          />
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </View>
                ) : null}
              </View>
            ) : null}

            {/* Info konfirmasi saat waiting_customer_confirm + ada report */}
            {item.statusGroup === "waiting_customer_confirm" && report ? (
              <View style={{ backgroundColor: `${palette.accent}12`, borderRadius: wp("3%"), borderWidth: 1, borderColor: `${palette.accent}30`, padding: wp("3.5%"), marginTop: hp("1%") }}>
                <Text style={{ color: palette.accent, fontWeight: "800", fontSize: fs.small }}>
                  Periksa laporan dan bukti di atas, lalu tekan Konfirmasi Selesai.
                </Text>
              </View>
            ) : item.statusGroup === "waiting_customer_confirm" ? (
              <View style={{ backgroundColor: `${palette.accent}12`, borderRadius: wp("3%"), borderWidth: 1, borderColor: `${palette.accent}30`, padding: wp("3.5%"), marginTop: hp("1%") }}>
                <Text style={{ color: palette.accent, fontWeight: "800", fontSize: fs.small }}>
                  Trainer telah menyelesaikan sesi. Tekan Konfirmasi Selesai untuk melanjutkan.
                </Text>
              </View>
            ) : null}

            <View style={{ gap: wp("2.5%"), marginTop: hp("2%") }}>
              {/* Chat Trainer — selalu kecuali cancelled */}
              {item.statusGroup !== "cancelled" ? (
                <TouchableOpacity
                  onPress={() => {
                    onClose();
                    router.push({
                      pathname: "/customer/message",
                      params: {
                        otherName: item.trainerName,
                        meRole: "customer",
                        trainerId: item.trainerId,
                        conversationId: "",
                      },
                    });
                  }}
                  activeOpacity={0.9}
                  style={{ backgroundColor: palette.surfaceAlt, borderWidth: 1, borderColor: palette.border, borderRadius: wp("4%"), paddingVertical: hp("1.35%"), alignItems: "center", flexDirection: "row", justifyContent: "center", gap: 6 }}
                >
                  <Text style={{ color: palette.accent, fontSize: fs.small, fontWeight: "900" }}>Chat {item.trainerName}</Text>
                </TouchableOpacity>
              ) : null}

              {/* Konfirmasi Selesai — hanya saat waiting_customer_confirm */}
              {item.statusGroup === "waiting_customer_confirm" ? (
                <TouchableOpacity
                  onPress={() => onFeedback(item)}
                  activeOpacity={0.9}
                  style={{ backgroundColor: palette.accent, borderRadius: wp("4%"), paddingVertical: hp("1.35%"), alignItems: "center" }}
                >
                  <Text style={{ color: "#000000", fontSize: fs.small, fontWeight: "900" }}>Konfirmasi Selesai</Text>
                </TouchableOpacity>
              ) : null}

              {/* Tambah Sesi — jika booking masih punya sesi upcoming (trainer sudah konfirmasi) */}
              {(() => {
                const bookingHasUpcoming = (item.booking.sessions as any[])?.some(
                  (s) => String(s.status ?? "").toLowerCase() === "upcoming"
                );
                return bookingHasUpcoming && item.statusGroup !== "cancelled" && item.statusGroup !== "completed" ? (
                  <TouchableOpacity
                    onPress={() => onTambahSesi(item)}
                    activeOpacity={0.9}
                    style={{ backgroundColor: "#3B82F6", borderRadius: wp("4%"), paddingVertical: hp("1.35%"), alignItems: "center" }}
                  >
                    <Text style={{ color: "#ffffff", fontSize: fs.small, fontWeight: "900" }}>Tambah Sesi</Text>
                  </TouchableOpacity>
                ) : null;
              })()}

              {/* Ajukan Kendala — hanya saat waiting_customer_confirm */}
              {item.statusGroup === "waiting_customer_confirm" ? (
                <TouchableOpacity
                  onPress={() => onAjukanKendala(item)}
                  activeOpacity={0.9}
                  style={{ backgroundColor: palette.surfaceAlt, borderWidth: 1, borderColor: "#EF444440", borderRadius: wp("4%"), paddingVertical: hp("1.35%"), alignItems: "center" }}
                >
                  <Text style={{ color: "#EF4444", fontSize: fs.small, fontWeight: "900" }}>Ajukan Kendala</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </ScrollView>
        </View> : null}
      </View>
    </Modal>
  );
}

function ReportHistoryCard({
  report,
  trainerName,
  categoryName,
  palette,
  fs,
  onPress,
}: {
  report: TrainingSessionReport;
  trainerName: string;
  categoryName: string;
  palette: Palette;
  fs: FontScale;
  onPress: () => void;
}): React.ReactNode {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.9}
      style={{
        borderRadius: wp("4%"),
        borderWidth: 1,
        borderColor: palette.border,
        backgroundColor: palette.surface,
        padding: wp("4%"),
        marginBottom: hp("1.1%"),
      }}
    >
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: wp("2.5%"),
        }}
      >
        <View style={{ flex: 1 }}>
          <Text
            style={{
              color: palette.text,
              fontWeight: "900",
              fontSize: fs.body,
            }}
            numberOfLines={1}
          >
            {categoryName}
          </Text>
          <Text
            style={{
              color: palette.subtext,
              fontSize: fs.small,
              marginTop: hp("0.4%"),
            }}
            numberOfLines={1}
          >
            {trainerName} . {formatDate(report.session_date)}
          </Text>
        </View>
        <View
          style={{
            backgroundColor: "#10B98116",
            borderWidth: 1,
            borderColor: "#10B98140",
            borderRadius: wp("3.5%"),
            paddingHorizontal: wp("2.2%"),
            paddingVertical: hp("0.45%"),
          }}
        >
          <Text
            style={{
              color: "#10B981",
              fontWeight: "900",
              fontSize: fs.tiny,
            }}
          >
            Selesai
          </Text>
        </View>
      </View>

      <View
        style={{
          flexDirection: "row",
          gap: wp("2.5%"),
          marginTop: hp("1.1%"),
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: wp("1%") }}>
          <ClockIcon size={wp("3.5%")} color={palette.accent} />
          <Text style={{ color: palette.subtext, fontSize: fs.small }}>
            {normalizeHM(report.session_time)}
          </Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: wp("1%") }}>
          <BoltIcon size={wp("3.5%")} color="#3B82F6" />
          <Text style={{ color: palette.subtext, fontSize: fs.small }}>
            {report.duration_minutes ?? 0} mnt
          </Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: wp("1%") }}>
          <FireIcon size={wp("3.5%")} color="#EF4444" />
          <Text style={{ color: palette.subtext, fontSize: fs.small }}>
            {report.calories_burned ?? 0} kkal
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

function ReportDetailModal({
  visible,
  report,
  trainerName,
  categoryId,
  categoryName,
  palette,
  fs,
  space,
  onClose,
  onRebook,
}: {
  visible: boolean;
  report: TrainingSessionReport | null;
  trainerName: string;
  categoryId: string | null;
  categoryName: string;
  palette: Palette;
  fs: FontScale;
  space: SpaceScale;
  onClose: () => void;
  onRebook: (trainerId: string, categoryId: string | null, categoryName: string) => void;
}): React.ReactNode {
  if (!report) return null;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View
        style={{
          flex: 1,
          backgroundColor: "rgba(0,0,0,0.72)",
          justifyContent: "flex-end",
        }}
      >
        <View
          style={{
            maxHeight: hp("86%"),
            borderTopLeftRadius: wp("7%"),
            borderTopRightRadius: wp("7%"),
            backgroundColor: palette.surface,
            borderTopWidth: 1,
            borderColor: palette.border,
          }}
        >
          <View
            style={{
              paddingHorizontal: space.page,
              paddingTop: hp("1.5%"),
              paddingBottom: hp("1%"),
            }}
          >
            <View
              style={{
                alignSelf: "center",
                width: wp("12%"),
                height: hp("0.45%"),
                borderRadius: hp("0.3%"),
                backgroundColor: palette.border,
                marginBottom: hp("1.4%"),
              }}
            />
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "flex-start",
                gap: wp("3%"),
              }}
            >
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    color: palette.text,
                    fontSize: fs.title,
                    fontWeight: "900",
                  }}
                >
                  Detail Riwayat Latihan
                </Text>
                <Text
                  style={{
                    color: palette.subtext,
                    fontSize: fs.small,
                    marginTop: hp("0.45%"),
                  }}
                >
                  {categoryName} . {trainerName} . {formatDate(report.session_date, true)}
                </Text>
              </View>
              <TouchableOpacity
                onPress={onClose}
                style={{
                  width: wp("10%"),
                  height: wp("10%"),
                  maxWidth: 44,
                  maxHeight: 44,
                  borderRadius: wp("5%"),
                  backgroundColor: palette.iconSurface,
                  borderWidth: 1,
                  borderColor: palette.border,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <XMarkIcon size={wp("4.6%")} color={palette.accent} />
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              paddingHorizontal: space.page,
              paddingBottom: hp("3.5%"),
            }}
          >
            <View
              style={{
                borderRadius: wp("4.2%"),
                borderWidth: 1,
                borderColor: palette.border,
                backgroundColor: palette.surfaceAlt,
                padding: space.md,
              }}
            >
              <View
                style={{
                  flexDirection: "row",
                  gap: wp("2.5%"),
                  marginBottom: hp("1.4%"),
                }}
              >
                {[
                  {
                    label: "Jam",
                    value: normalizeHM(report.session_time),
                    Icon: ClockIcon,
                    color: palette.accent,
                  },
                  {
                    label: "Durasi",
                    value: `${report.duration_minutes ?? 0} mnt`,
                    Icon: BoltIcon,
                    color: "#3B82F6",
                  },
                  {
                    label: "Kalori",
                    value: `${report.calories_burned ?? 0}`,
                    Icon: FireIcon,
                    color: "#EF4444",
                  },
                ].map(({ label, value, Icon, color }) => (
                  <View
                    key={label}
                    style={{
                      flex: 1,
                      borderRadius: wp("3.4%"),
                      backgroundColor: `${color}12`,
                      borderWidth: 1,
                      borderColor: `${color}30`,
                      padding: space.sm,
                    }}
                  >
                    <Icon size={wp("4%")} color={color} />
                    <Text
                      style={{
                        color,
                        fontWeight: "900",
                        fontSize: fs.body,
                        marginTop: hp("0.45%"),
                      }}
                      numberOfLines={1}
                    >
                      {value}
                    </Text>
                    <Text
                      style={{
                        color: palette.subtext,
                        fontWeight: "800",
                        fontSize: fs.tiny,
                      }}
                    >
                      {label}
                    </Text>
                  </View>
                ))}
              </View>

              {report.trainings?.length ? (
                <View style={{ marginBottom: hp("1.4%") }}>
                  <Text
                    style={{
                      color: palette.accent,
                      fontWeight: "900",
                      fontSize: fs.body,
                      marginBottom: hp("0.8%"),
                    }}
                  >
                    Latihan
                  </Text>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: wp("1.6%") }}>
                    {report.trainings.map((training, index) => (
                      <View
                        key={`${training}-${index}`}
                        style={{
                          backgroundColor: `${palette.accent}16`,
                          borderWidth: 1,
                          borderColor: `${palette.accent}30`,
                          paddingHorizontal: wp("2.4%"),
                          paddingVertical: hp("0.55%"),
                          borderRadius: wp("3%"),
                        }}
                      >
                        <Text
                          style={{
                            color: palette.accent,
                            fontSize: fs.tiny,
                            fontWeight: "800",
                          }}
                        >
                          {training}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              ) : null}

              {report.needs?.length ? (
                <View style={{ marginBottom: hp("1.4%") }}>
                  <Text
                    style={{
                      color: palette.accent,
                      fontWeight: "900",
                      fontSize: fs.body,
                      marginBottom: hp("0.6%"),
                    }}
                  >
                    Kebutuhan / Catatan
                  </Text>
                  {report.needs.map((need, index) => (
                    <Text
                      key={`${need}-${index}`}
                      style={{
                        color: palette.text,
                        fontSize: fs.small,
                        lineHeight: fs.small + hp("0.75%"),
                      }}
                    >
                      - {need}
                    </Text>
                  ))}
                </View>
              ) : null}

              {report.feedback ? (
                <View
                  style={{
                    borderLeftWidth: wp("0.8%"),
                    borderLeftColor: palette.accent,
                    paddingLeft: wp("3%"),
                  }}
                >
                  <Text
                    style={{
                      color: palette.accent,
                      fontWeight: "900",
                      fontSize: fs.body,
                      marginBottom: hp("0.5%"),
                    }}
                  >
                    Feedback Trainer
                  </Text>
                  <Text
                    style={{
                      color: palette.text,
                      fontSize: fs.small,
                      lineHeight: fs.small + hp("0.85%"),
                    }}
                  >
                    {report.feedback}
                  </Text>
                </View>
              ) : null}
            </View>

            <TouchableOpacity
              onPress={() => onRebook(report.trainer_id, categoryId, categoryName)}
              activeOpacity={0.9}
              style={{
                backgroundColor: palette.accent,
                borderRadius: wp("4%"),
                paddingVertical: hp("1.4%"),
                alignItems: "center",
                marginTop: hp("2%"),
              }}
            >
              <Text
                style={{
                  color: "#000000",
                  fontWeight: "900",
                  fontSize: fs.small,
                }}
              >
                Pesan Ulang Trainer Ini
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

// ─── ComplaintModal ──────────────────────────────────────────────────────────
function ComplaintModal({
  visible,
  item,
  customerName,
  palette,
  fs,
  space,
  onClose,
}: {
  visible: boolean;
  item: TrainingSessionItem | null;
  customerName: string;
  palette: Palette;
  fs: FontScale;
  space: SpaceScale;
  onClose: () => void;
}): React.ReactNode {
  const [description, setDescription] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const reset = () => { setDescription(""); setPhotos([]); };

  const pickPhoto = async () => {
    if (photos.length >= 3) { showAppAlert({ type: "warning", title: "Maks 3 foto" }); return; }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: false,
      quality: 0.7,
    });
    if (!result.canceled && result.assets[0]) {
      setPhotos((prev) => [...prev, result.assets[0].uri]);
    }
  };

  const handleSubmit = async () => {
    if (!item || !description.trim()) {
      showAppAlert({ type: "warning", title: "Isi kendala terlebih dahulu" });
      return;
    }
    setSubmitting(true);
    try {
      const { data: auth } = await supabase.auth.getUser();
      const userId = auth.user?.id;
      if (!userId) throw new Error("Not authenticated");

      // Upload photos
      const uploadedPaths: string[] = [];
      for (const uri of photos) {
        const fileName = `complaint_${Date.now()}_${Math.random().toString(36).slice(2, 6)}.jpg`;
        const formData = new FormData();
        formData.append("file", { uri, name: fileName, type: "image/jpeg" } as any);
        const { data: uploadData, error: uploadErr } = await supabase.storage
          .from("training-session-photos")
          .upload(`complaints/${userId}/${fileName}`, formData);
        if (uploadErr) throw uploadErr;
        uploadedPaths.push(uploadData.path);
      }

      const { error } = await supabase.from("booking_complaints").insert({
        booking_id: item.bookingId,
        customer_id: userId,
        trainer_id: item.trainerId,
        customer_name: customerName || "Customer",
        trainer_name: item.trainerName,
        session_date: item.date,
        session_time: item.time,
        description: description.trim(),
        photo_paths: uploadedPaths,
      });
      if (error) throw error;

      // Notify trainer
      await sendNotification({
        userId: item.trainerId,
        type: "booking_cancelled",
        title: "Ada Kendala dari Customer",
        message: `${customerName} mengajukan kendala pada sesi ${item.date}`,
        bookingId: item.bookingId,
        data: { bookingId: item.bookingId },
      });

      showAppAlert({ type: "success", title: "Berhasil", message: "Kendala berhasil diajukan. Trainer akan segera menghubungi Anda." });
      reset();
      onClose();
    } catch (err: any) {
      logErrorToServer({ error: err, tag: "ComplaintModal:submit" });
      showAppAlert({ type: "error", title: "Gagal", message: err.message || "Terjadi kesalahan" });
    } finally {
      setSubmitting(false);
    }
  };

  if (!item) return null;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={() => { reset(); onClose(); }}>
      <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)" }} onPress={() => { reset(); onClose(); }}>
        <Pressable
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            backgroundColor: palette.surface,
            borderTopLeftRadius: wp("6%"),
            borderTopRightRadius: wp("6%"),
            padding: space.page,
            maxHeight: "90%",
          }}
          onPress={(e) => e.stopPropagation()}
        >
          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: hp("2%") }}>
              <Text style={{ color: palette.text, fontWeight: "900", fontSize: fs.section, flex: 1 }}>Ajukan Kendala</Text>
              <TouchableOpacity onPress={() => { reset(); onClose(); }}>
                <XMarkIcon color={palette.subtext} size={wp("5.5%")} />
              </TouchableOpacity>
            </View>

            {/* Auto-filled info */}
            {[
              { label: "Nama Customer", value: customerName || "—" },
              { label: "Trainer", value: item.trainerName },
              { label: "Sesi", value: `${item.date} • ${normalizeHM(item.time)}` },
            ].map((row, i) => (
              <View key={i} style={{ marginBottom: hp("1.2%") }}>
                <Text style={{ color: palette.subtext, fontSize: fs.tiny, marginBottom: 4 }}>{row.label}</Text>
                <View style={{ backgroundColor: palette.surfaceMuted, borderRadius: wp("3%"), padding: wp("3%") }}>
                  <Text style={{ color: palette.text, fontSize: fs.small, fontWeight: "600" }}>{row.value}</Text>
                </View>
              </View>
            ))}

            {/* Deskripsi kendala */}
            <View style={{ marginBottom: hp("1.5%") }}>
              <Text style={{ color: palette.subtext, fontSize: fs.tiny, marginBottom: 4 }}>Kendala *</Text>
              <TextInput
                value={description}
                onChangeText={setDescription}
                multiline
                numberOfLines={4}
                placeholder="Ceritakan kendala yang dialami..."
                placeholderTextColor={palette.placeholder}
                style={{
                  backgroundColor: palette.input,
                  borderRadius: wp("3%"),
                  borderWidth: 1,
                  borderColor: palette.border,
                  padding: wp("3%"),
                  color: palette.text,
                  fontSize: fs.small,
                  textAlignVertical: "top",
                  minHeight: hp("12%"),
                }}
              />
            </View>

            {/* Bukti foto */}
            <View style={{ marginBottom: hp("2%") }}>
              <Text style={{ color: palette.subtext, fontSize: fs.tiny, marginBottom: 8 }}>Bukti Foto (maks 3)</Text>
              <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
                {photos.map((uri, i) => (
                  <View key={i} style={{ position: "relative" }}>
                    <Image source={{ uri }} style={{ width: wp("22%"), height: wp("22%"), borderRadius: 8 }} />
                    <TouchableOpacity
                      onPress={() => setPhotos((prev) => prev.filter((_, idx) => idx !== i))}
                      style={{ position: "absolute", top: -6, right: -6, backgroundColor: "#EF4444", borderRadius: 10, width: 20, height: 20, alignItems: "center", justifyContent: "center" }}
                    >
                      <Text style={{ color: "#fff", fontSize: 12, fontWeight: "900" }}>×</Text>
                    </TouchableOpacity>
                  </View>
                ))}
                {photos.length < 3 && (
                  <TouchableOpacity
                    onPress={pickPhoto}
                    style={{ width: wp("22%"), height: wp("22%"), borderRadius: 8, borderWidth: 1, borderColor: palette.border, borderStyle: "dashed", alignItems: "center", justifyContent: "center", backgroundColor: palette.surfaceMuted }}
                  >
                    <Text style={{ color: palette.subtext, fontSize: 24 }}>+</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>

            <TouchableOpacity
              onPress={handleSubmit}
              disabled={submitting || !description.trim()}
              activeOpacity={0.85}
              style={{ backgroundColor: submitting || !description.trim() ? palette.border : "#EF4444", borderRadius: wp("4%"), paddingVertical: hp("1.5%"), alignItems: "center" }}
            >
              {submitting
                ? <ActivityIndicator color="#fff" />
                : <Text style={{ color: "#fff", fontWeight: "900", fontSize: fs.small }}>Kirim Kendala</Text>
              }
            </TouchableOpacity>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// ─── TambahSesiModal ──────────────────────────────────────────────────────────
function TambahSesiModal({
  visible,
  item,
  palette,
  fs,
  space,
  onClose,
}: {
  visible: boolean;
  item: TrainingSessionItem | null;
  palette: Palette;
  fs: FontScale;
  space: SpaceScale;
  onClose: () => void;
}): React.ReactNode {
  const [selectedSlot, setSelectedSlot] = useState<string>("");
  const { items: availability } = useTrainerAvailabilityRealtime(item?.trainerId);

  const pad2 = (n: number) => String(n).padStart(2, "0");

  // Hitung window dari sesi terakhir dalam booking
  const { lastSessionDate, windowStartMin, windowEndMin, windowLabel } = useMemo(() => {
    if (!item?.booking?.sessions) return { lastSessionDate: "", windowStartMin: 0, windowEndMin: 0, windowLabel: "" };

    const sessions = (item.booking.sessions as any[])
      .filter((s) => s.date && s.time)
      .sort((a, b) => {
        const dc = b.date.localeCompare(a.date);
        return dc !== 0 ? dc : b.time.localeCompare(a.time);
      });

    if (sessions.length === 0) return { lastSessionDate: "", windowStartMin: 0, windowEndMin: 0, windowLabel: "" };

    const last = sessions[0];
    const [h, m] = last.time.split(":").map(Number);
    const lastStartMin = h * 60 + m;
    const sessionDurationMin = 60; // default 60 menit per sesi
    const lastEndMin = lastStartMin + sessionDurationMin;
    const windowEnd = lastEndMin + 120;

    const fmtMin = (total: number) => `${pad2(Math.floor(total / 60))}:${pad2(total % 60)}`;

    return {
      lastSessionDate: last.date,
      windowStartMin: lastEndMin,
      windowEndMin: windowEnd,
      windowLabel: `${fmtMin(lastEndMin)} - ${fmtMin(windowEnd)}`,
    };
  }, [item]);

  // Reset slot saat item berubah
  useEffect(() => { setSelectedSlot(""); }, [item?.bookingId]);

  // Hitung slot yang valid dalam window setelah sesi terakhir selesai
  const availableSlots = useMemo(() => {
    if (!lastSessionDate || !availability.length || !windowStartMin) return [];

    const date = new Date(`${lastSessionDate}T00:00:00`);
    const jsDayToMon1Sun7 = (d: number) => d === 0 ? 7 : d;
    const dow = jsDayToMon1Sun7(date.getDay());

    const slots: string[] = [];
    availability.forEach((row) => {
      if (!row.days.includes(dow)) return;
      const [sh, sm] = row.start_time.split(":").map(Number);
      const [eh, em] = row.end_time.split(":").map(Number);
      let cur = sh * 60 + sm;
      const end = eh * 60 + em;
      while (cur < end) {
        // Hanya slot dalam window [lastSessionEnd, lastSessionEnd + 2 jam]
        if (cur >= windowStartMin && cur <= windowEndMin) {
          slots.push(`${pad2(Math.floor(cur / 60))}:${pad2(cur % 60)}`);
        }
        cur += 30;
      }
    });
    return slots;
  }, [lastSessionDate, availability, windowStartMin, windowEndMin]);

  const handleSubmit = async () => {
    if (!item || !selectedSlot || !lastSessionDate) return;
    // Tulis sesi ke AsyncStorage agar booking page auto-load & hitung harga
    const AsyncStorage = (await import("@react-native-async-storage/async-storage")).default;
    await AsyncStorage.setItem("booking_sessions", JSON.stringify([
      { date: lastSessionDate, time: selectedSlot, status: "pending_confirmation" },
    ]));
    onClose();
    router.push({
      pathname: "/customer/booking",
      params: {
        coachId: item.trainerId,
        serviceCategoryId: item.categoryId ?? "",
        serviceCategoryName: item.categoryName,
        skipTnc: "true",
      },
    });
  };

  if (!item) return null;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)" }} onPress={onClose}>
        <Pressable
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            backgroundColor: palette.surface,
            borderTopLeftRadius: wp("6%"),
            borderTopRightRadius: wp("6%"),
            padding: space.page,
            maxHeight: "85%",
          }}
          onPress={(e) => e.stopPropagation()}
        >
          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: hp("1.5%") }}>
              <Text style={{ color: palette.text, fontWeight: "900", fontSize: fs.section, flex: 1 }}>Tambah Sesi</Text>
              <TouchableOpacity onPress={onClose}>
                <XMarkIcon color={palette.subtext} size={wp("5.5%")} />
              </TouchableOpacity>
            </View>

            {/* Info tanggal & window waktu */}
            <View style={{ backgroundColor: palette.surfaceAlt, borderRadius: wp("3%"), padding: wp("3.5%"), marginBottom: hp("1.5%"), borderWidth: 1, borderColor: palette.border }}>
              <Text style={{ color: palette.subtext, fontSize: fs.tiny, marginBottom: 4 }}>Tanggal sesi tambahan</Text>
              <Text style={{ color: palette.text, fontWeight: "700", fontSize: fs.small }}>
                {lastSessionDate ? formatDate(lastSessionDate) : "—"}
              </Text>
              {windowLabel ? (
                <>
                  <Text style={{ color: palette.subtext, fontSize: fs.tiny, marginTop: 6, marginBottom: 2 }}>Window waktu tersedia (1-2 jam setelah sesi terakhir selesai)</Text>
                  <Text style={{ color: "#3B82F6", fontWeight: "700", fontSize: fs.small }}>{windowLabel}</Text>
                </>
              ) : null}
            </View>

            {/* Slot waktu */}
            <View style={{ marginBottom: hp("2%") }}>
              <Text style={{ color: palette.text, fontWeight: "700", fontSize: fs.small, marginBottom: hp("1%") }}>Pilih Waktu</Text>
              {availableSlots.length === 0 ? (
                <Text style={{ color: palette.subtext, fontSize: fs.small, textAlign: "center", paddingVertical: hp("2%") }}>
                  Tidak ada slot trainer yang tersedia dalam window{windowLabel ? ` ${windowLabel}` : ""}
                </Text>
              ) : (
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                  {availableSlots.map((slot) => (
                    <TouchableOpacity
                      key={slot}
                      onPress={() => setSelectedSlot(slot)}
                      style={{
                        backgroundColor: selectedSlot === slot ? "#E7CA66" : palette.surfaceAlt,
                        borderRadius: 8,
                        paddingHorizontal: wp("3%"),
                        paddingVertical: hp("0.8%"),
                        borderWidth: 1,
                        borderColor: selectedSlot === slot ? "#E7CA66" : palette.border,
                      }}
                    >
                      <Text style={{ color: selectedSlot === slot ? "#000" : palette.text, fontWeight: "700", fontSize: fs.small }}>
                        {slot}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>

            <TouchableOpacity
              onPress={handleSubmit}
              disabled={!selectedSlot}
              activeOpacity={0.85}
              style={{ backgroundColor: !selectedSlot ? palette.border : "#3B82F6", borderRadius: wp("4%"), paddingVertical: hp("1.5%"), alignItems: "center" }}
            >
              <Text style={{ color: "#fff", fontWeight: "900", fontSize: fs.small }}>Lanjut ke Pembayaran</Text>
            </TouchableOpacity>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}


// ── Gym Hub shell (rombak total: dark-only token C/F + ikon Figma) ───────────
// Sub-komponen kartu/modal di atas menerima `palette`, jadi satu objek palette
// gelap ini membuat seluruh layar (termasuk modal detail sesi) konsisten dengan
// tema customer yang sekarang — tidak ada lagi cabang light/dark di layar ini.
const GYM_PAD = cw(4.3);
// design.md token Warning/Main — belum ada di AuthTokens.
const GYM_WARNING = "#E0974D";

const GYM_PALETTE: Palette = {
  isLight: false,
  accent: C.primary,
  text: C.textPrimary,
  subtext: C.textSecondary,
  muted: C.textMuted,
  surface: C.surface,
  surfaceAlt: C.surfaceAlt,
  surfaceMuted: C.surfaceAlt,
  border: C.border,
  input: C.surfaceAlt,
  placeholder: C.placeholder,
  iconSurface: C.surfaceAlt,
  inverseText: C.bg,
  shadow: "#000000",
};

const GymLocationIcon = svgIcon(GymLocationSvg);
const GymAssessmentIcon = svgIcon(GymAssessmentSvg);
const GymGoalsIcon = svgIcon(GymGoalsSvg);
const GymHealthIcon = svgIcon(GymHealthSvg);
const GymSearchIcon = svgIcon(GymSearchSvg);
const GymNotesIcon = svgIcon(GymNotesSvg);
const GymBookingIcon = svgIcon(GymBookingSvg);
const GymFlashIcon = svgIcon(GymFlashSvg);
const GymClockIcon = svgIcon(GymClockSvg);
const GymCheckIcon = svgIcon(GymCheckSvg);
const GymCrossIcon = svgIcon(GymCrossSvg);
const GymChevronIcon = svgIcon(GymChevronSvg);
const GymStartIcon = svgIcon(GymStartSvg);

function GymSectionTitle({
  title,
  actionLabel,
  onAction,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginTop: hp("2.4%"),
        marginBottom: hp("1.2%"),
        gap: cw(2),
      }}
    >
      <Text style={{ flex: 1, fontFamily: F.bodySemiBold, fontSize: cw(4.2), color: C.textPrimary }}>{title}</Text>
      {actionLabel && onAction ? (
        <TouchableOpacity onPress={onAction} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Text style={{ fontFamily: F.body, fontSize: cw(3.2), color: C.primary }}>{actionLabel}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

export default function GymHub(): React.ReactNode {
  const { width } = useWindowDimensions();
  const compact = width < 380;
  const headerTop = useHeaderContentTop();
  const { user, profile } = useProfile();
  const { location: workoutLocFromHook, reload: reloadWorkoutLocation } = useWorkoutLocation();
  const {
    bookings,
    loading: bookingsLoading,
    reload: reloadBookings,
  } = useBookingsRealtime();
  const {
    reports,
    loading: reportsLoading,
  } = useTrainingSessionReportsRealtime({
    customerId: user?.id ?? undefined,
  });
  const maxTrainerDistanceKm = useMaxTrainerDistance();
  const {
    allCoaches,
    loading: trainersLoading,
    reload: reloadTrainers,
  } = useTrainerRealtime();

  const [assessment, setAssessment] = useState<Assessment | null>(null);
  const [interests, setInterests] = useState<string[]>([]);
  const [healthLoading, setHealthLoading] = useState<boolean>(false);
  const [selectedLocation, setSelectedLocation] = useState<WorkoutLocation | null>(null);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [selectedTraining, setSelectedTraining] = useState<TrainingSessionItem | null>(null);
  const [selectedReport, setSelectedReport] = useState<TrainingSessionReport | null>(null);
  const [showHistorySheet, setShowHistorySheet] = useState<boolean>(false);
  const [kendalaItem, setKendalaItem] = useState<TrainingSessionItem | null>(null);
  const [tambahSesiItem, setTambahSesiItem] = useState<TrainingSessionItem | null>(null);

  const fs: FontScale = useMemo(
    () => ({
      hero: clamp(width * 0.074, 26, 34),
      title: clamp(width * 0.052, 19, 24),
      section: clamp(width * 0.044, 16, 20),
      body: clamp(width * 0.037, 13, 16),
      small: clamp(width * 0.031, 11, 13),
      tiny: clamp(width * 0.026, 9, 11),
    }),
    [width],
  );

  const space: SpaceScale = useMemo(
    () => ({
      page: wp(compact ? "4.5%" : "5.2%"),
      xs: wp("1.5%"),
      sm: wp("2.7%"),
      md: wp("3.8%"),
      lg: wp("5%"),
      xl: wp("6.2%"),
    }),
    [compact],
  );

  const palette: Palette = GYM_PALETTE;

  const loadHealthAndLocation = useCallback(async (): Promise<void> => {
    try {
      setHealthLoading(true);
      const rawLocation = await AsyncStorage.getItem(LOCATION_KEY);
      if (rawLocation) {
        const parsed = JSON.parse(rawLocation) as WorkoutLocation;
        if (
          typeof parsed.latitude === "number" &&
          typeof parsed.longitude === "number"
        ) {
          setSelectedLocation(parsed);
        }
      }

      if (!user?.id) return;
      const [active, { data: cust }] = await Promise.all([
        loadActiveAssessment(user.id),
        supabase.from("customer").select("fitness_interests").eq("id", user.id).maybeSingle(),
      ]);
      setAssessment(active);
      setInterests(Array.isArray(cust?.fitness_interests) ? cust.fitness_interests : []);
    } catch (error) {
      await logErrorToServer({ error, tag: "GymHub:loadHealthAndLocation" });
    } finally {
      setHealthLoading(false);
    }
  }, [user?.id]);

  useFocusEffect(
    useCallback(() => {
      void loadHealthAndLocation();
      // Fallback ringan kalau realtime channel booking sempat tidak nyampe
      // (mis. konfirmasi trainer terjadi saat app di background).
      void reloadBookings();
    }, [loadHealthAndLocation, reloadBookings]),
  );

  const onRefresh = useCallback(async (): Promise<void> => {
    setRefreshing(true);
    try {
      await Promise.all([
        loadHealthAndLocation(),
        reloadBookings(),
        reloadTrainers(),
        reloadWorkoutLocation(),
      ]);
    } finally {
      setRefreshing(false);
    }
  }, [loadHealthAndLocation, reloadBookings, reloadWorkoutLocation, reloadTrainers]);

  // activeLocation: prioritas selectedLocation (state lokal) → workoutLocFromHook (AsyncStorage)
  const activeLocation: WorkoutLocation | null = useMemo(() => {
    return selectedLocation ?? workoutLocFromHook ?? null;
  }, [selectedLocation, workoutLocFromHook]);

  const sessionItems = useMemo<TrainingSessionItem[]>(() => {
    const items: TrainingSessionItem[] = [];

    bookings.forEach((booking) => {
      const sessions = Array.isArray(booking.sessions)
        ? (booking.sessions as BookingSession[])
        : [];
      const completedCount = sessions.filter((session) => session.status === "completed").length;

      sessions.forEach((session, index) => {
        if (!session.date || !session.time) return;
        const group = deriveSessionGroup(booking, session);
        const categoryName = booking.category_names?.[0] || "Gym Training";

        items.push({
          id: `${booking.id}-${session.date}-${normalizeHM(session.time)}-${index}`,
          bookingId: booking.id,
          booking,
          trainerId: booking.coach_id,
          trainerName: booking.coach_name || "Trainer",
          categoryId: booking.category_id,
          categoryName,
          date: session.date,
          time: session.time,
          statusRaw: session.status || "upcoming",
          statusGroup: group,
          addressLabel:
            booking.address?.address ||
            booking.address?.name ||
            activeLocation?.placeName ||
            "Lokasi latihan",
          sessionIndex: index + 1,
          sessionsTotal: sessions.length,
          sessionsCompleted: completedCount,
        });
      });
    });

    return items.sort((a, b) => {
      const aTime = toDateTime(a.date, a.time).getTime();
      const bTime = toDateTime(b.date, b.time).getTime();
      const aDone = a.statusGroup === "completed" || a.statusGroup === "cancelled";
      const bDone = b.statusGroup === "completed" || b.statusGroup === "cancelled";
      if (aDone !== bDone) return aDone ? 1 : -1;
      return aDone ? bTime - aTime : aTime - bTime;
    });
  }, [activeLocation?.placeName, bookings]);

  const activeSessions = useMemo(
    () => sessionItems.filter((item) => !["completed", "cancelled"].includes(item.statusGroup)),
    [sessionItems],
  );

  // Gabung sesi aktif per booking (paket) untuk timeline
  const packageTimeline = useMemo<PackageTimelineItem[]>(() => {
    const map = new Map<string, TrainingSessionItem[]>();
    for (const it of activeSessions) {
      const arr = map.get(it.bookingId) ?? [];
      arr.push(it);
      map.set(it.bookingId, arr);
    }
    const out: PackageTimelineItem[] = [];
    map.forEach((sess) => {
      const sorted = [...sess].sort(
        (a, b) => toDateTime(a.date, a.time).getTime() - toDateTime(b.date, b.time).getTime(),
      );
      const first = sorted[0];
      const aggregateGroup =
        STATUS_PRIORITY.find((g) => sorted.some((s) => s.statusGroup === g)) ?? first.statusGroup;
      out.push({
        bookingId: first.bookingId,
        booking: first.booking,
        trainerName: first.trainerName,
        categoryName: first.categoryName,
        addressLabel: first.addressLabel,
        sessionsTotal: first.sessionsTotal,
        sessionsCompleted: first.sessionsCompleted,
        aggregateGroup,
        sessions: sorted,
        nextDate: first.date,
        nextTime: first.time,
      });
    });
    return out.sort(
      (a, b) => toDateTime(a.nextDate, a.nextTime).getTime() - toDateTime(b.nextDate, b.nextTime).getTime(),
    );
  }, [activeSessions]);

  const bookingById = useMemo(() => {
    const map = new Map<string, EnrichedBooking>();
    bookings.forEach((booking) => map.set(booking.id, booking));
    return map;
  }, [bookings]);

  const reportBySlot = useMemo(() => {
    const map = new Map<string, TrainingSessionReport>();
    reports.forEach((report) => {
      map.set(
        `${report.booking_id}-${report.session_date}-${normalizeHM(report.session_time)}`,
        report,
      );
    });
    return map;
  }, [reports]);

  const selectedTrainingReport = useMemo(() => {
    if (!selectedTraining) return null;
    return (
      reportBySlot.get(
        `${selectedTraining.bookingId}-${selectedTraining.date}-${normalizeHM(selectedTraining.time)}`,
      ) ?? null
    );
  }, [reportBySlot, selectedTraining]);

  const trainerNameById = useMemo(() => {
    const map = new Map<string, string>();
    bookings.forEach((booking) => {
      if (booking.coach_id) map.set(booking.coach_id, booking.coach_name);
    });
    allCoaches.forEach((coach) => map.set(coach.id, coach.name));
    return map;
  }, [allCoaches, bookings]);

  const reportMeta = useCallback(
    (report: TrainingSessionReport): { trainerName: string; categoryName: string } => {
      const booking = bookingById.get(report.booking_id);
      return {
        trainerName: booking?.coach_name || trainerNameById.get(report.trainer_id) || "Trainer",
        categoryName: booking?.category_names?.[0] || "Gym Training",
      };
    },
    [bookingById, trainerNameById],
  );

  const selectedReportMeta = useMemo(() => {
    if (!selectedReport) {
      return { trainerName: "Trainer", categoryName: "Gym Training", categoryId: null };
    }
    const booking = bookingById.get(selectedReport.booking_id);
    const meta = reportMeta(selectedReport);
    return { ...meta, categoryId: booking?.category_id ?? null };
  }, [bookingById, reportMeta, selectedReport]);

  const previousTrainers = useMemo<PreviousTrainer[]>(() => {
    const map = new Map<string, PreviousTrainer>();

    bookings.forEach((booking) => {
      const sessions = (booking.sessions as BookingSession[]) || [];
      const completed = sessions.filter((session) => session.status === "completed");
      if (!completed.length || !booking.coach_id) return;

      const completedDates = completed.map((session) => session.date).filter(Boolean).sort();
      const lastDate =
        completedDates.length > 0 ? completedDates[completedDates.length - 1] : booking.first_date || "";
      const current = map.get(booking.coach_id);

      map.set(booking.coach_id, {
        trainerId: booking.coach_id,
        trainerName: booking.coach_name || current?.trainerName || "Trainer",
        categoryId: booking.category_id ?? current?.categoryId ?? null,
        categoryName: booking.category_names?.[0] || current?.categoryName || "Gym Training",
        sessionsDone: (current?.sessionsDone ?? 0) + completed.length,
        lastDate: current && current.lastDate > lastDate ? current.lastDate : lastDate,
        rating:
          allCoaches.find((coach) => coach.id === booking.coach_id)?.rating ?? current?.rating ?? 0,
      });
    });

    return [...map.values()].sort((a, b) => b.lastDate.localeCompare(a.lastDate));
  }, [allCoaches, bookings]);

  // ── Ringkasan health assessment (Goals/PAR-Q/Lifestyle/Body/Physical) ──────
  const healthSections = useMemo(
    () => [
      { key: "goals", label: "Goals", rows: goalsRows(assessment?.goals_data) },
      { key: "parq", label: "PAR-Q", rows: parqRowsOf(assessment?.parq_data) },
      { key: "lifestyle", label: "Lifestyle", rows: lifestyleRows(assessment?.lifestyle_data) },
      { key: "body", label: "Body", rows: bodyRows(assessment?.body_measurement_data) },
      { key: "physical", label: "Physical", rows: physicalRows(assessment?.physical_data) },
    ],
    [assessment],
  );
  const filledSections = healthSections.filter((s) => s.rows.length > 0).length;
  const riskRows = useMemo(
    () => healthSections.flatMap((s) => s.rows).filter((r) => r.risk),
    [healthSections],
  );
  const assessmentExpired = isExpired(assessment?.assessedAt);
  const primaryGoal = (assessment?.goals_data as any)?.primaryGoal as string | undefined;

  const totalCalories = useMemo(
    () => reports.reduce((sum, report) => sum + Number(report.calories_burned ?? 0), 0),
    [reports],
  );
  const totalMinutes = useMemo(
    () => reports.reduce((sum, report) => sum + Number(report.duration_minutes ?? 0), 0),
    [reports],
  );
  const completedSessions = useMemo(
    () => sessionItems.filter((item) => item.statusGroup === "completed").length,
    [sessionItems],
  );
  const inProgressCount = useMemo(
    () => activeSessions.filter((item) => item.statusGroup === "in_progress").length,
    [activeSessions],
  );
  const ongoingCount = useMemo(
    () => activeSessions.filter((item) => item.statusGroup === "ongoing").length,
    [activeSessions],
  );
  const upcomingCount = useMemo(
    () =>
      activeSessions.filter((item) =>
        ["upcoming", "pending_confirmation", "pending_payment"].includes(item.statusGroup),
      ).length,
    [activeSessions],
  );

  const handleOpenLocationPicker = (): void => {
    router.push({ pathname: "/customer/location-picker", params: { returnTo: "/customer/gym" } });
  };

  const handleRebook = (
    trainerId: string,
    categoryId: string | null,
    categoryName: string,
  ): void => {
    if (!trainerId) return;
    if (!categoryId) {
      router.push({ pathname: "/customer/trainer/detail", params: { id: trainerId } });
      return;
    }
    router.push({
      pathname: "/customer/booking/health-questionnaire",
      params: { coachId: trainerId, serviceCategoryId: categoryId, serviceCategoryName: categoryName },
    });
  };

  const handleFeedback = (item: TrainingSessionItem): void => {
    setSelectedTraining(null);
    router.push({
      pathname: "/customer/feedback",
      params: {
        bookingId: item.bookingId,
        trainerId: item.trainerId,
        coachName: item.trainerName,
        category: item.categoryName,
        date: item.date,
        time: normalizeHM(item.time),
      },
    });
  };

  const pageLoading =
    (bookingsLoading || trainersLoading || reportsLoading || healthLoading) &&
    !refreshing &&
    !sessionItems.length &&
    !allCoaches.length;

  // Jarak trainer lama dari lokasi gym aktif (ambang rebook = batas jarak global dari admin)
  const previousTrainersWithDistance = useMemo(() => {
    return previousTrainers.map((t) => {
      const coach = allCoaches.find((c) => c.id === t.trainerId);
      if (!coach?.locations?.length || !activeLocation) {
        return { ...t, distanceKmFromGym: null as number | null };
      }
      let nearest: number | null = null;
      for (const loc of coach.locations) {
        const d = distanceKm(activeLocation.latitude, activeLocation.longitude, loc.latitude, loc.longitude);
        nearest = nearest == null ? d : Math.min(nearest, d);
      }
      return { ...t, distanceKmFromGym: nearest };
    });
  }, [activeLocation, allCoaches, previousTrainers]);

  const inProgressItems = useMemo(
    () => sessionItems.filter((s) => s.statusGroup === "in_progress"),
    [sessionItems],
  );

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <HeaderActions backTo="back" title="Gym Hub" hideChat forceDark />

      {pageLoading ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <CategoryLoader label="Menyiapkan Gym Hub…" />
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} colors={[C.primary]} />
          }
          contentContainerStyle={{ paddingHorizontal: GYM_PAD, paddingTop: headerTop, paddingBottom: hp("6%") }}
        >
          {/* ── Lokasi gym aktif ─────────────────────────────────────────── */}
          <TouchableOpacity
            onPress={handleOpenLocationPicker}
            activeOpacity={0.88}
            style={{
              backgroundColor: C.surface,
              borderWidth: 1,
              borderColor: activeLocation ? "transparent" : GYM_WARNING,
              borderRadius: cw(3.2),
              padding: cw(4),
              flexDirection: "row",
              alignItems: "center",
              gap: cw(3),
            }}
          >
            <View
              style={{
                width: cw(11),
                height: cw(11),
                borderRadius: cw(2.6),
                backgroundColor: activeLocation ? C.primarySurface : "#2F2821",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <GymLocationIcon size={cw(5.4)} color={activeLocation ? C.primary : GYM_WARNING} />
            </View>
            <View style={{ flex: 1 }}>
              {activeLocation ? (
                <>
                  <Text numberOfLines={1} style={{ fontFamily: F.bodyMedium, fontSize: cw(3.8), color: C.textPrimary }}>
                    {activeLocation.placeName || "Lokasi Gym"}
                  </Text>
                  <Text numberOfLines={1} style={{ fontFamily: F.body, fontSize: cw(3.2), color: C.textSecondary, marginTop: cw(0.8) }}>
                    {activeLocation.addressDetail || activeLocation.fullAddress || ""}
                  </Text>
                  <Text style={{ fontFamily: F.body, fontSize: cw(2.9), color: C.textMuted, marginTop: cw(0.6) }}>
                    {activeLocation.latitude.toFixed(5)}°, {activeLocation.longitude.toFixed(5)}°
                  </Text>
                </>
              ) : (
                <>
                  <Text style={{ fontFamily: F.bodyMedium, fontSize: cw(3.8), color: GYM_WARNING }}>Belum ada lokasi gym</Text>
                  <Text style={{ fontFamily: F.body, fontSize: cw(3.2), color: C.textSecondary, marginTop: cw(0.8) }}>
                    Atur titik gym supaya coach terdekat & slot latihan akurat
                  </Text>
                </>
              )}
            </View>
            <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.2), color: activeLocation ? C.primary : GYM_WARNING }}>
              {activeLocation ? "Ubah" : "Atur"}
            </Text>
          </TouchableOpacity>

          {/* ── Ringkasan sesi ───────────────────────────────────────────── */}
          <View style={{ flexDirection: "row", gap: cw(2.6), marginTop: hp("1.4%") }}>
            {[
              { value: inProgressCount, label: "Berlangsung", accent: "#8D6AFF", surface: "#272432" },
              { value: ongoingCount, label: "Hari Ini", accent: "#2AC659", surface: "#1D2D22" },
              { value: upcomingCount, label: "Upcoming", accent: "#499FE8", surface: "#202930" },
            ].map((s) => (
              <View
                key={s.label}
                style={{ flex: 1, backgroundColor: s.surface, borderRadius: cw(3), padding: cw(3.4) }}
              >
                <Text style={{ fontFamily: F.heading, fontSize: cw(6.4), color: s.accent }}>{s.value}</Text>
                <Text style={{ fontFamily: F.body, fontSize: cw(3.1), color: C.textSecondary, marginTop: cw(0.6) }}>
                  {s.label}
                </Text>
              </View>
            ))}
          </View>

          {/* ── Sesi berjalan ────────────────────────────────────────────── */}
          {inProgressItems.length > 0 ? (
            <>
              <GymSectionTitle title="Sedang Berlangsung" />
              {inProgressItems.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  activeOpacity={0.9}
                  onPress={() => setSelectedTraining(item)}
                  style={{
                    backgroundColor: "#272432",
                    borderRadius: cw(3.2),
                    padding: cw(3.6),
                    marginBottom: hp("1%"),
                    flexDirection: "row",
                    alignItems: "center",
                    gap: cw(3),
                  }}
                >
                  <View
                    style={{
                      width: cw(9.6),
                      height: cw(9.6),
                      borderRadius: cw(2.4),
                      backgroundColor: "#8D6AFF22",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <GymStartIcon size={cw(4.6)} color="#8D6AFF" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={{ fontFamily: F.bodyMedium, fontSize: cw(3.6), color: C.textPrimary }}>
                      {item.categoryName}
                    </Text>
                    <Text style={{ fontFamily: F.body, fontSize: cw(3.1), color: C.textSecondary, marginTop: cw(0.6) }}>
                      {item.trainerName} • {formatDate(item.date)} • {normalizeHM(item.time)}
                    </Text>
                  </View>
                  <View style={{ backgroundColor: "#8D6AFF22", borderRadius: cw(1.8), paddingHorizontal: cw(2.6), paddingVertical: cw(1.2) }}>
                    <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(2.9), color: "#8D6AFF" }}>Aktif</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </>
          ) : null}

          {packageTimeline.length > 0 ? (
            <>
              <GymSectionTitle
                title="Paket Latihan Aktif"
                actionLabel={packageTimeline.length > 1 ? `Lihat semua (${packageTimeline.length})` : undefined}
                onAction={
                  packageTimeline.length > 1
                    ? () => router.push({ pathname: "/customer/activity" as any, params: { gymOnly: "true" } })
                    : undefined
                }
              />
              {packageTimeline.slice(0, 1).map((pkg) => (
                <PackageCard
                  key={pkg.bookingId}
                  pkg={pkg}
                  palette={palette}
                  fs={fs}
                  space={space}
                  onSelectSession={(item) => setSelectedTraining(item)}
                />
              ))}
            </>
          ) : null}

          {/* ── Health & Assessment ──────────────────────────────────────── */}
          <GymSectionTitle title="Kesehatan & Assessment" />

          <TouchableOpacity
            activeOpacity={0.88}
            onPress={() => router.push("/customer/health-document" as any)}
            style={{ backgroundColor: C.surface, borderRadius: cw(3.2), padding: cw(4) }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: cw(3) }}>
              <View
                style={{
                  width: cw(11),
                  height: cw(11),
                  borderRadius: cw(2.6),
                  backgroundColor: C.primarySurface,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <GymAssessmentIcon size={cw(5.4)} color={C.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: F.bodyMedium, fontSize: cw(3.8), color: C.textPrimary }}>
                  Health Assessment
                </Text>
                <Text style={{ fontFamily: F.body, fontSize: cw(3.1), color: C.textSecondary, marginTop: cw(0.6) }}>
                  {assessment
                    ? `Diisi ${formatShortDate(assessment.assessedAt)}${assessment.trainerName ? ` • ${assessment.trainerName}` : ""}`
                    : "Belum diisi — coach akan mengisinya di sesi pertama"}
                </Text>
              </View>
              <View
                style={{
                  backgroundColor: !assessment ? C.surfaceAlt : assessmentExpired ? C.errorSurface : "#1D2D22",
                  borderRadius: cw(1.8),
                  paddingHorizontal: cw(2.6),
                  paddingVertical: cw(1.2),
                }}
              >
                <Text
                  style={{
                    fontFamily: F.bodySemiBold,
                    fontSize: cw(2.9),
                    color: !assessment ? C.textMuted : assessmentExpired ? C.error : "#2AC659",
                  }}
                >
                  {!assessment ? "Kosong" : assessmentExpired ? "Kadaluarsa" : "Aktif"}
                </Text>
              </View>
            </View>

            {assessment ? (
              <>
                <Text style={{ fontFamily: F.body, fontSize: cw(3.1), color: C.textMuted, marginTop: cw(3.4) }}>
                  Berlaku sampai {formatShortDate(validUntil(assessment.assessedAt))} • {filledSections}/5 bagian terisi
                </Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: cw(2), marginTop: cw(2.4) }}>
                  {healthSections.map((s) => {
                    const filled = s.rows.length > 0;
                    return (
                      <View
                        key={s.key}
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: cw(1.4),
                          backgroundColor: filled ? C.primarySurface : C.surfaceAlt,
                          borderRadius: cw(1.8),
                          paddingHorizontal: cw(2.6),
                          paddingVertical: cw(1.4),
                        }}
                      >
                        {filled ? <GymCheckIcon size={cw(3.2)} color={C.primary} /> : null}
                        <Text
                          style={{
                            fontFamily: F.body,
                            fontSize: cw(2.9),
                            color: filled ? C.primary : C.textMuted,
                          }}
                        >
                          {s.label}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              </>
            ) : null}
          </TouchableOpacity>

          {riskRows.length > 0 ? (
            <View
              style={{
                backgroundColor: C.errorSurface,
                borderRadius: cw(3.2),
                padding: cw(4),
                marginTop: hp("1.2%"),
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: cw(2.4) }}>
                <GymHealthIcon size={cw(4.6)} color={C.error} />
                <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.6), color: C.error }}>
                  Perlu Perhatian ({riskRows.length})
                </Text>
              </View>
              {riskRows.slice(0, 4).map((r, i) => (
                <Text
                  key={`${r.label}-${i}`}
                  style={{ fontFamily: F.body, fontSize: cw(3.1), color: C.textSecondary, marginTop: cw(1.8), lineHeight: cw(4.8) }}
                >
                  • {r.label}: {r.value}
                </Text>
              ))}
              <Text style={{ fontFamily: F.body, fontSize: cw(2.9), color: C.textMuted, marginTop: cw(2.4) }}>
                Coach memakai catatan ini untuk menyesuaikan intensitas latihanmu.
              </Text>
            </View>
          ) : null}

          <TouchableOpacity
            activeOpacity={0.88}
            onPress={() => router.push("/customer/goals" as any)}
            style={{ backgroundColor: C.surface, borderRadius: cw(3.2), padding: cw(4), marginTop: hp("1.2%") }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: cw(3) }}>
              <View
                style={{
                  width: cw(11),
                  height: cw(11),
                  borderRadius: cw(2.6),
                  backgroundColor: C.primarySurface,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <GymGoalsIcon size={cw(5.4)} color={C.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: F.bodyMedium, fontSize: cw(3.8), color: C.textPrimary }}>Goals Setting</Text>
                <Text style={{ fontFamily: F.body, fontSize: cw(3.1), color: C.textSecondary, marginTop: cw(0.6) }}>
                  {primaryGoal ? `Target utama: ${primaryGoal}` : "Tentukan target latihan & preferensi aktivitas"}
                </Text>
              </View>
              <GymChevronIcon size={cw(4.2)} color={C.textSecondary} />
            </View>

            {interests.length > 0 ? (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: cw(2), marginTop: cw(3.2) }}>
                {interests.map((name) => {
                  const Icon = getGroupIcon(name);
                  return (
                    <View
                      key={name}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: cw(1.6),
                        backgroundColor: C.surfaceAlt,
                        borderRadius: cw(2),
                        paddingLeft: cw(1.4),
                        paddingRight: cw(2.6),
                        paddingVertical: cw(1.2),
                      }}
                    >
                      <Icon width={cw(5.6)} height={cw(5.6)} />
                      <Text style={{ fontFamily: F.body, fontSize: cw(2.9), color: C.textPrimary }}>{name}</Text>
                    </View>
                  );
                })}
              </View>
            ) : null}
          </TouchableOpacity>

          {/* ── Statistik latihan ────────────────────────────────────────── */}
          <GymSectionTitle title="Statistik Latihan" />
          <View style={{ flexDirection: "row", gap: cw(2.6) }}>
            {[
              { Icon: GymCheckIcon, value: String(completedSessions), label: "Sesi selesai" },
              { Icon: GymFlashIcon, value: `${totalCalories}`, label: "Kalori (kkal)" },
              {
                Icon: GymClockIcon,
                value: `${Math.floor(totalMinutes / 60)}j ${totalMinutes % 60}m`,
                label: "Total durasi",
              },
            ].map((s) => (
              <View key={s.label} style={{ flex: 1, backgroundColor: C.surface, borderRadius: cw(3), padding: cw(3.4) }}>
                <s.Icon size={cw(4.6)} color={C.primary} />
                <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(4), color: C.textPrimary, marginTop: cw(2) }}>
                  {s.value}
                </Text>
                <Text style={{ fontFamily: F.body, fontSize: cw(2.9), color: C.textSecondary, marginTop: cw(0.6) }}>
                  {s.label}
                </Text>
              </View>
            ))}
          </View>

          {/* ── Menu ─────────────────────────────────────────────────────── */}
          <GymSectionTitle title="Menu Gym" />
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: cw(2.6) }}>
            {[
              {
                key: "history",
                label: "Riwayat Latihan",
                desc: reports.length > 0 ? `${reports.length} laporan` : "Belum ada laporan",
                Icon: GymNotesIcon,
                onPress: () => setShowHistorySheet(true),
              },
              {
                key: "activity",
                label: "Activity Gym",
                desc: `${activeSessions.length} sesi aktif`,
                Icon: GymBookingIcon,
                onPress: () => router.push({ pathname: "/customer/activity" as any, params: { gymOnly: "true" } }),
              },
              {
                key: "search",
                label: "Cari Coach",
                desc: activeLocation ? "Terdekat dari gym" : "Atur lokasi dulu",
                Icon: GymSearchIcon,
                onPress: () =>
                  router.push({
                    pathname: "/customer/trainer" as any,
                    params: {
                      workoutLat: activeLocation ? String(activeLocation.latitude) : "",
                      workoutLon: activeLocation ? String(activeLocation.longitude) : "",
                      workoutName: activeLocation?.placeName ?? "",
                    },
                  }),
              },
            ].map((m) => (
              <TouchableOpacity
                key={m.key}
                activeOpacity={0.88}
                onPress={m.onPress}
                style={{
                  width: "48.4%",
                  backgroundColor: C.surface,
                  borderRadius: cw(3.2),
                  padding: cw(3.6),
                }}
              >
                <View
                  style={{
                    width: cw(10),
                    height: cw(10),
                    borderRadius: cw(2.4),
                    backgroundColor: C.primarySurface,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <m.Icon size={cw(4.8)} color={C.primary} />
                </View>
                <Text style={{ fontFamily: F.bodyMedium, fontSize: cw(3.5), color: C.textPrimary, marginTop: cw(2.6) }}>
                  {m.label}
                </Text>
                <Text numberOfLines={1} style={{ fontFamily: F.body, fontSize: cw(2.9), color: C.textSecondary, marginTop: cw(0.6) }}>
                  {m.desc}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* ── Trainer sebelumnya ───────────────────────────────────────── */}
          {previousTrainersWithDistance.length > 0 ? (
            <>
              <GymSectionTitle title="Coach Sebelumnya" />
              {previousTrainersWithDistance.map((trainer) => {
                const dist = trainer.distanceKmFromGym;
                const canRebook = !activeLocation || dist == null || dist <= maxTrainerDistanceKm;
                return (
                  <View
                    key={trainer.trainerId}
                    style={{
                      backgroundColor: C.surface,
                      borderRadius: cw(3.2),
                      padding: cw(3.6),
                      marginBottom: hp("1%"),
                      flexDirection: "row",
                      alignItems: "center",
                      gap: cw(3),
                    }}
                  >
                    <View
                      style={{
                        width: cw(10),
                        height: cw(10),
                        borderRadius: cw(5),
                        backgroundColor: C.primarySurface,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.4), color: C.primary }}>
                        {getInitials(trainer.trainerName)}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1} style={{ fontFamily: F.bodyMedium, fontSize: cw(3.5), color: C.textPrimary }}>
                        {trainer.trainerName}
                      </Text>
                      <Text numberOfLines={1} style={{ fontFamily: F.body, fontSize: cw(2.9), color: C.textSecondary, marginTop: cw(0.6) }}>
                        {trainer.categoryName}
                        {trainer.sessionsDone > 0 ? ` • ${trainer.sessionsDone} sesi` : ""}
                      </Text>
                      {activeLocation && dist != null ? (
                        <Text
                          style={{
                            fontFamily: F.body,
                            fontSize: cw(2.9),
                            color: canRebook ? "#2AC659" : C.error,
                            marginTop: cw(0.6),
                          }}
                        >
                          {canRebook
                            ? `${dist.toFixed(1)} km dari gym`
                            : `${dist.toFixed(1)} km — di luar jangkauan ${maxTrainerDistanceKm} km`}
                        </Text>
                      ) : null}
                    </View>
                    <TouchableOpacity
                      disabled={!canRebook}
                      onPress={() => handleRebook(trainer.trainerId, trainer.categoryId, trainer.categoryName)}
                      activeOpacity={0.85}
                      style={{
                        backgroundColor: canRebook ? C.primary : C.surfaceAlt,
                        borderRadius: cw(2.2),
                        paddingHorizontal: cw(3.4),
                        paddingVertical: cw(2),
                      }}
                    >
                      <Text
                        style={{
                          fontFamily: F.bodySemiBold,
                          fontSize: cw(3),
                          color: canRebook ? C.bg : C.textMuted,
                        }}
                      >
                        Pesan
                      </Text>
                    </TouchableOpacity>
                  </View>
                );
              })}
            </>
          ) : null}
        </ScrollView>
      )}

      {/* Riwayat latihan (bottom sheet) */}
      <Modal visible={showHistorySheet} transparent animationType="slide" onRequestClose={() => setShowHistorySheet(false)}>
        <View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.6)" }}>
          <View
            style={{
              backgroundColor: C.bg,
              borderTopLeftRadius: cw(6),
              borderTopRightRadius: cw(6),
              paddingHorizontal: GYM_PAD,
              paddingTop: cw(5),
              paddingBottom: cw(6),
              maxHeight: "86%",
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: hp("2%") }}>
              <Text style={{ flex: 1, fontFamily: F.bodySemiBold, fontSize: cw(4.6), color: C.textPrimary }}>
                Riwayat Latihan
              </Text>
              <TouchableOpacity onPress={() => setShowHistorySheet(false)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                <GymCrossIcon size={cw(4.6)} color={C.textPrimary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {reports.length === 0 ? (
                <Text style={{ fontFamily: F.body, fontSize: cw(3.4), color: C.textSecondary, textAlign: "center", paddingVertical: hp("6%") }}>
                  Laporan latihan muncul setelah sesi selesai dan coach mengisi laporannya.
                </Text>
              ) : (
                reports.map((report) => {
                  const meta = reportMeta(report);
                  return (
                    <TouchableOpacity
                      key={report.id}
                      activeOpacity={0.9}
                      onPress={() => {
                        setShowHistorySheet(false);
                        setSelectedReport(report);
                      }}
                      style={{
                        backgroundColor: C.surface,
                        borderRadius: cw(3),
                        padding: cw(3.6),
                        marginBottom: cw(2.4),
                        flexDirection: "row",
                        alignItems: "center",
                        gap: cw(3),
                      }}
                    >
                      <View
                        style={{
                          width: cw(9.6),
                          height: cw(9.6),
                          borderRadius: cw(2.4),
                          backgroundColor: C.primarySurface,
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <GymFlashIcon size={cw(4.4)} color={C.primary} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text numberOfLines={1} style={{ fontFamily: F.bodyMedium, fontSize: cw(3.5), color: C.textPrimary }}>
                          {meta.categoryName}
                        </Text>
                        <Text numberOfLines={1} style={{ fontFamily: F.body, fontSize: cw(2.9), color: C.textSecondary, marginTop: cw(0.6) }}>
                          {formatDate(report.session_date)} • {meta.trainerName}
                          {report.duration_minutes != null ? ` • ${report.duration_minutes}m` : ""}
                          {report.calories_burned != null ? ` • ${report.calories_burned} kkal` : ""}
                        </Text>
                      </View>
                      <GymChevronIcon size={cw(4)} color={C.textSecondary} />
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <TrainingDetailModal
        visible={!!selectedTraining}
        item={selectedTraining}
        report={selectedReport ?? selectedTrainingReport}
        palette={palette}
        fs={fs}
        space={space}
        onClose={() => {
          setSelectedTraining(null);
          setSelectedReport(null);
        }}
        onFeedback={handleFeedback}
        onTambahSesi={(item) => {
          setSelectedTraining(null);
          setTambahSesiItem(item);
        }}
        onAjukanKendala={(item) => {
          setSelectedTraining(null);
          setKendalaItem(item);
        }}
      />

      <ReportDetailModal
        visible={!!selectedReport && !selectedTraining}
        report={selectedReport}
        trainerName={selectedReportMeta.trainerName}
        categoryId={selectedReportMeta.categoryId}
        categoryName={selectedReportMeta.categoryName}
        palette={palette}
        fs={fs}
        space={space}
        onClose={() => setSelectedReport(null)}
        onRebook={handleRebook}
      />

      <ComplaintModal
        visible={!!kendalaItem}
        item={kendalaItem}
        customerName={profile?.full_name ?? ""}
        palette={palette}
        fs={fs}
        space={space}
        onClose={() => setKendalaItem(null)}
      />

      <TambahSesiModal
        visible={!!tambahSesiItem}
        item={tambahSesiItem}
        palette={palette}
        fs={fs}
        space={space}
        onClose={() => setTambahSesiItem(null)}
      />
    </View>
  );
}
