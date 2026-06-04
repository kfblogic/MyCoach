//app/trainer/index.tsx
import React, { useEffect, useMemo, useState, useCallback } from "react";
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
  Dimensions,
} from "react-native";
import type { SvgProps } from "react-native-svg";
import TrainerAvailableSvg from "@assets/icons/trainer/available.svg";
import TrainerHistorySvg from "@assets/icons/trainer/history.svg";
import TrainerScheduleSvg from "@assets/icons/trainer/schedule.svg";
import TrainerChatSvg from "@assets/icons/trainer/chat.svg";
import {
  UserGroupIcon,
  BellIcon,
  ChatBubbleOvalLeftIcon,
  PlayCircleIcon,
  ClockIcon,
  Cog6ToothIcon,
  EnvelopeIcon,
  PhoneIcon,
  MapPinIcon,
  UserCircleIcon,
  DocumentTextIcon,
  ExclamationTriangleIcon,
  CheckBadgeIcon,
  CalendarDaysIcon,
  LightBulbIcon,
  DocumentCheckIcon,
} from "react-native-heroicons/solid";
import { StarIcon } from "react-native-heroicons/solid";
import { LinearGradient } from "expo-linear-gradient";
import { LineChart } from "react-native-chart-kit";
import { useRouter } from "expo-router";
import { useProfile } from "@hooks/useProfile";
import TrainerStarSvg from "@assets/icons/trainer/star.svg";
import TrainerSessionSvg from "@assets/icons/trainer/session.svg";
import TrainerCustSvg from "@assets/icons/trainer/cust.svg";
import { supabase } from "@lib/supabase";
import { Circle } from "react-native-svg";
import {
  useTrainerBookingsRealtime,
  type TrainerHistoryBooking,
} from "@hooks/trainer/useTrainerBookingsRealtime";
import { useNotifications } from "@hooks/useNotifications";
import { CopilotStep, walkthroughable, useCopilot } from "react-native-copilot";
import TrainerAgreementModal from "@components/ui/TrainerAgreementModal";
import SkeletonLoader from "@components/ui/SkeletonLoader";
import Reanimated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { useTheme } from "@hooks/useTheme";
import { BlurView } from "expo-blur";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import { logErrorToServer } from "@lib/errorLogger";

type VerificationStatus = "approved" | "pending" | "unverified";

function mapVerificationStatus(raw?: string | null): VerificationStatus {
  if (raw === "approved") return "approved";
  if (raw === "pending") return "pending";
  return "unverified";
}

// Helpers tanggal & jam
function pad2(n: number) {
  return String(n).padStart(2, "0");
}
function todayStr() {
  const d = new Date();
  const y = d.getFullYear();
  const m = pad2(d.getMonth() + 1);
  const day = pad2(d.getDate());
  return `${y}-${m}-${day}`;
}
function normalizeHM(s: string) {
  if (!s) return "00:00";
  const up = s.trim().toUpperCase();
  if (up.endsWith("AM") || up.endsWith("PM")) {
    let [hm, ap] = up.split(" ");
    let [h, m] = hm.split(":").map((n) => parseInt(n || "0", 10));
    if (ap === "PM" && h < 12) h += 12;
    if (ap === "AM" && h === 12) h = 0;
    return `${pad2(h)}:${pad2(m)}`;
  }
  const [h, m] = s.split(":");
  return `${pad2(parseInt(h || "0", 10))}:${pad2(
    parseInt((m || "0").slice(0, 2), 10),
  )}`;
}
function toDateTime(date: string, time: string) {
  return new Date(`${date}T${normalizeHM(time)}:00`);
}
function isWithinLastNDays(dateStr: string, n: number) {
  const d = new Date(`${dateStr}T00:00:00`);
  const today = new Date();
  const diff = (today.getTime() - d.getTime()) / (1000 * 60 * 60 * 24);
  return diff >= 0 && diff < n;
}

type TrainerPointHistory = {
  id: string;
  points: number;
  amount: number;
  status: "in" | "out";
  type: "session_income" | "withdraw" | "adjustment";
  note: string | null;
  created_at: string;
};

function isSessionActive(s: any) {
  const st = (s?.status ?? "upcoming").toString();
  // aktif = bukan completed / cancelled / cancel_pending
  if (st === "completed" || st === "cancelled" || st === "cancel_pending") {
    return false;
  }
  return true;
}
const WalkthroughableTouchable = walkthroughable(TouchableOpacity);

const FONT = {
  regular: "AktRegular",
  medium: "AktMedium",
  semiBold: "AktSemiBold",
  bold: "AktBold",
  black: "AktExtraBold",
} as const;

type Palette = {
  isLight: boolean;
  gold: string;
  champagne: string;
  amber: string;
  bronze: string;
  text: string;
  subtext: string;
  muted: string;
  line: string;
  surface: string;
  surfaceAlt: string;
  iconSurface: string;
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

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));
const AMBIENT_BG =
  "data:image/jpeg;base64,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";

function AmbientBackground({ palette }: { palette: Palette }): React.ReactNode {
  return (
    <View
      pointerEvents="none"
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: 0,
        bottom: 0,
        backgroundColor: palette.isLight ? "#F7F4EC" : "#0A0908",
        overflow: "hidden",
      }}
    >
      <LinearGradient
        colors={
          palette.isLight
            ? (["#F7F4EC", "#EFE7D2", "#FFFDF8"] as const)
            : (["#0A0908", "#14120F", "#090807"] as const)
        }
        locations={[0, 0.46, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          bottom: 0,
        }}
      />

      <Image
        source={{ uri: AMBIENT_BG }}
        resizeMode="cover"
        blurRadius={palette.isLight ? 18 : 22}
        style={{
          position: "absolute",
          top: -hp("4%"),
          width: wp("130%"),
          height: hp("108%"),
          alignSelf: "center",
          opacity: palette.isLight ? 0.72 : 1,
          transform: [{ translateX: -wp("10%") }],
        }}
      />

      <LinearGradient
        colors={
          palette.isLight
            ? ([
                "rgba(255,255,255,0.20)",
                "rgba(232,199,90,0.04)",
                "rgba(255,255,255,0.38)",
              ] as const)
            : ([
                "rgba(255,255,255,0.018)",
                "rgba(232,199,90,0.028)",
                "rgba(0,0,0,0.28)",
              ] as const)
        }
        locations={[0, 0.42, 1]}
        start={{ x: 0.22, y: 0 }}
        end={{ x: 0.82, y: 1 }}
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          bottom: 0,
        }}
      />

      <LinearGradient
        colors={
          palette.isLight
            ? ([
                "rgba(255,255,255,0)",
                "rgba(248,241,212,0.24)",
                "rgba(248,241,212,0.72)",
              ] as const)
            : ([
                "rgba(0,0,0,0)",
                "rgba(0,0,0,0.42)",
                "rgba(0,0,0,0.96)",
              ] as const)
        }
        locations={[0, 0.56, 1]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          bottom: 0,
        }}
      />
    </View>
  );
}

function FrostPanel({
  children,
  palette,
  style,
}: {
  children: React.ReactNode;
  palette: Palette;
  style?: object;
}) {
  return (
    <View
      style={{
        borderRadius: wp("5.4%"),
        borderWidth: 1,
        borderColor: palette.isLight
          ? "rgba(255,255,255,0.62)"
          : "rgba(255,255,255,0.095)",
        backgroundColor: palette.isLight
          ? "rgba(244,241,232,0.24)"
          : "rgba(22,21,19,0.30)",
        overflow: "hidden",
        shadowColor: "#000000",
        shadowOpacity: palette.isLight ? 0.035 : 0.14,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 9 },
        elevation: 2,
        ...style,
      }}
    >
      <BlurView
        intensity={palette.isLight ? 38 : 64}
        tint={palette.isLight ? "light" : "dark"}
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          bottom: 0,
        }}
      />

      <LinearGradient
        pointerEvents="none"
        colors={
          palette.isLight
            ? ([
                "rgba(255,255,255,0.42)",
                "rgba(255,255,255,0.10)",
                "rgba(0,0,0,0.015)",
              ] as const)
            : ([
                "rgba(255,255,255,0.105)",
                "rgba(218,205,164,0.016)",
                "rgba(0,0,0,0.16)",
              ] as const)
        }
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          bottom: 0,
        }}
      />

      <LinearGradient
        pointerEvents="none"
        colors={
          [
            "rgba(232,199,90,0.035)",
            "rgba(232,199,90,0.006)",
            "rgba(232,199,90,0)",
          ] as const
        }
        locations={[0, 0.38, 1]}
        start={{ x: 1, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          bottom: 0,
        }}
      />

      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          bottom: 0,
          borderRadius: wp("5.4%"),
          borderWidth: 1,
          borderColor: palette.isLight
            ? "rgba(255,255,255,0.26)"
            : "rgba(255,255,255,0.035)",
        }}
      />

      {children}
    </View>
  );
}

function SectionHeader({
  title,
  subtitle,
  actionLabel,
  onAction,
  palette,
  fs,
}: {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
  palette: Palette;
  fs: FontScale;
}) {
  return (
    <View style={{ marginBottom: hp("1.25%") }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "flex-end",
          justifyContent: "space-between",
        }}
      >
        <View style={{ flex: 1 }}>
          <Text
            style={{
              color: palette.text,
              fontSize: fs.title,
              fontFamily: FONT.bold,
            }}
          >
            {title}
          </Text>
          {subtitle ? (
            <Text
              style={{
                color: palette.subtext,
                fontSize: fs.body,
                fontFamily: FONT.medium,
                marginTop: hp("0.35%"),
              }}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>
        {actionLabel && onAction ? (
          <TouchableOpacity onPress={onAction} activeOpacity={0.8}>
            <Text
              style={{
                color: palette.gold,
                fontSize: fs.small,
                fontFamily: FONT.bold,
              }}
            >
              {actionLabel}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

interface CopilotProps {
  start: () => void;
  copilotEvents?: {
    on: (event: string, callback: () => void) => void;
    off: (event: string, callback: () => void) => void;
  };
}

type TrainerQuickAction = {
  title: string;
  caption: string;
  icon: React.ComponentType<SvgProps>;
  onPress: () => void;
  copilotName: string;
  copilotText: string;
  copilotOrder: number;
};

function getCardTone(isLight: boolean) {
  return {
    background: isLight ? "rgba(244,241,232,0.24)" : "rgba(22,21,19,0.30)",

    border: isLight ? "rgba(255,255,255,0.58)" : "rgba(255,255,255,0.085)",

    gradient: isLight
      ? ([
          "rgba(255,255,255,0.38)",
          "rgba(255,255,255,0.08)",
          "rgba(0,0,0,0.012)",
        ] as const)
      : ([
          "rgba(255,255,255,0.095)",
          "rgba(232,199,90,0.012)",
          "rgba(0,0,0,0.14)",
        ] as const),

    iconSurface: isLight ? "rgba(232,199,90,0.12)" : "rgba(232,199,90,0.10)",
  };
}

function TrainerQuickActionTile({
  action,
  palette,
  fs,
}: {
  action: TrainerQuickAction;
  palette: Palette;
  fs: FontScale;
}): React.ReactNode {
  const Icon = action.icon;
  const cardTone = getCardTone(palette.isLight);

  return (
    <View
      style={{
        width: "100%",
        minHeight: hp("7.2%"),
        borderRadius: wp("4.6%"),
        borderWidth: 1,
        borderColor: cardTone.border,
        backgroundColor: cardTone.background,
        shadowColor: "#000000",
        shadowOpacity: palette.isLight ? 0.05 : 0.16,
        shadowRadius: 14,
        shadowOffset: { width: 0, height: 8 },
        elevation: 3,
        paddingHorizontal: wp("2.6%"),
        paddingVertical: hp("0.9%"),
        overflow: "hidden",
      }}
    >
      <BlurView
        intensity={palette.isLight ? 34 : 58}
        tint={palette.isLight ? "light" : "dark"}
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          bottom: 0,
        }}
      />

      <LinearGradient
        pointerEvents="none"
        colors={cardTone.gradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          bottom: 0,
        }}
      />

      <View
        style={{
          flex: 1,
          flexDirection: "row",
          alignItems: "center",
          gap: wp("2.4%"),
        }}
      >
        <View
  style={{
    width: wp("9.6%"),
    height: wp("9.6%"),
    maxWidth: 41,
    maxHeight: 41,
    borderRadius: 999,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  }}
>
  <LinearGradient
    colors={
      [
        "#E7CA66",
        "#D5B356",
        "#B88B37",
      ] as const
    }
    locations={[0, 0.5, 1]}
    start={{ x: 0.5, y: 0 }}
    end={{ x: 0.5, y: 1 }}
    style={{
      position: "absolute",
      left: 0,
      right: 0,
      top: 0,
      bottom: 0,
      borderRadius: 999,
    }}
  />

  <Icon
  width={wp("5.8%")}
  height={wp("5.8%")}
  color="#15130C"
/>
</View>

        <View
          style={{
            flex: 1,
            minWidth: 0,
          }}
        >
          <Text
            style={{
              color: palette.text,
              fontSize: fs.body + 1,
              fontFamily: FONT.bold,
            }}
            numberOfLines={1}
          >
            {action.title}
          </Text>

          <Text
            style={{
              color: palette.subtext,
              fontSize: fs.tiny,
              fontFamily: FONT.regular,
              marginTop: hp("0.16%"),
              lineHeight: fs.tiny + hp("0.55%"),
            }}
            numberOfLines={1}
          >
            {action.caption}
          </Text>
        </View>
      </View>
    </View>
  );
}
type TrainerStatItem = {
  label: string;
  valueDisplay: React.ReactNode;
  icon: React.ComponentType<{
    width?: number | string;
    height?: number | string;
    color?: string;
    fill?: string;
  }>;
  route: string;
};

function TrainerStatCard({
  item,
  palette,
  fs,
  wide = false,
}: {
  item: TrainerStatItem;
  palette: Palette;
  fs: FontScale;
  wide?: boolean;
}): React.ReactNode {
  const Icon = item.icon;

  const subtitle =
    item.label === "Points"
      ? "Total points tersedia"
      : item.label === "Sessions"
        ? "Sesi hari ini"
        : "Customer aktif";

  const iconCircle = (
    <View
      style={{
        width: wp("8.5%"),
        height: wp("8.5%"),
        maxWidth: 36,
        maxHeight: 36,
        borderRadius: 999,
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <LinearGradient
        colors={
          [
            "#E7CA66",
            "#D5B356",
            "#B88B37",
          ] as const
        }
        locations={[0, 0.5, 1]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          bottom: 0,
          borderRadius: 999,
        }}
      />

      <Icon
        width={wp("5.4%")}
        height={wp("5.4%")}
        color="#15130C"
      />
    </View>
  );

  return (
    <View
      style={{
        width: "100%",
        minHeight: wide ? hp("9.5%") : hp("12.2%"),
        borderRadius: wp("4.8%"),
        borderWidth: 1,
        borderColor: palette.isLight
          ? "rgba(255,255,255,0.56)"
          : "rgba(255,255,255,0.085)",
        backgroundColor: palette.isLight
          ? "rgba(244,241,232,0.22)"
          : "rgba(22,21,19,0.28)",
        shadowColor: "#000000",
        shadowOpacity: palette.isLight ? 0.035 : 0.13,
        shadowRadius: 14,
        shadowOffset: { width: 0, height: 8 },
        elevation: 2,
        overflow: "hidden",
        paddingHorizontal: wp("3.5%"),
        paddingVertical: hp("1.2%"),
      }}
    >
      <BlurView
        intensity={palette.isLight ? 36 : 60}
        tint={palette.isLight ? "light" : "dark"}
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          bottom: 0,
        }}
      />

      <LinearGradient
        pointerEvents="none"
        colors={
          palette.isLight
            ? ([
                "rgba(232,199,90,0.15)",
                "rgba(232,199,90,0.03)",
                "rgba(255,255,255,0.02)",
              ] as const)
            : ([
                "rgba(232,199,90,0.10)",
                "rgba(232,199,90,0.018)",
                "rgba(0,0,0,0.12)",
              ] as const)
        }
        locations={[0, 0.5, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          bottom: 0,
        }}
      />

      {wide ? (
        <LinearGradient
          pointerEvents="none"
          colors={
            [
              "rgba(232,199,90,0)",
              "rgba(232,199,90,0.025)",
              "rgba(232,199,90,0.12)",
            ] as const
          }
          locations={[0, 0.58, 1]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            right: 0,
            width: "48%",
          }}
        />
      ) : null}

      {wide ? (
        <View
          style={{
            flex: 1,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: wp("3%"),
          }}
        >
          <View
            style={{
              flex: 1,
              flexDirection: "row",
              alignItems: "center",
              gap: wp("2.4%"),
            }}
          >
            {iconCircle}

            <View style={{ flex: 1 }}>
              <Text
                style={{
                  color: palette.text,
                  fontSize: fs.body,
                  fontFamily: FONT.bold,
                }}
                numberOfLines={1}
              >
                {item.label}
              </Text>

              <Text
                style={{
                  color: palette.subtext,
                  fontSize: fs.small,
                  fontFamily: FONT.regular,
                  marginTop: hp("0.2%"),
                }}
                numberOfLines={1}
              >
                {subtitle}
              </Text>
            </View>
          </View>

          <View
            style={{
              alignItems: "flex-end",
              justifyContent: "center",
            }}
          >
            {item.valueDisplay}
          </View>
        </View>
      ) : (
        <>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: wp("2%"),
            }}
          >
            {iconCircle}

            <Text
              style={{
                color: palette.text,
                fontSize: fs.body,
                fontFamily: FONT.bold,
              }}
              numberOfLines={1}
            >
              {item.label}
            </Text>
          </View>

          <View
            style={{
              marginTop: "auto",
              alignItems: "flex-start",
            }}
          >
            {item.valueDisplay}

            <Text
              style={{
                color: palette.subtext,
                fontSize: fs.small,
                fontFamily: FONT.regular,
                marginTop: hp("0.2%"),
              }}
              numberOfLines={1}
            >
              {subtitle}
            </Text>
          </View>
        </>
      )}
    </View>
  );
}

const HomeScreen = () => {
  const [agreementVisible, setAgreementVisible] = useState(false);
  const router = useRouter();
  const { start, copilotEvents } = useCopilot();
  useEffect(() => {
    if (!copilotEvents) return;

    const stopListener = () => console.log("Panduan selesai");
    copilotEvents.on("stop", stopListener);

    return () => {
      copilotEvents.off("stop", stopListener);
    };
  }, [copilotEvents]);
  const [trainerPoints, setTrainerPoints] = React.useState<number | null>(null);
  const [trainerIncome, setTrainerIncome] = React.useState<number | null>(null);
  const [pointsHistory, setPointsHistory] = React.useState<
    TrainerPointHistory[]
  >([]);
  const [pointsLoading, setPointsLoading] = React.useState<boolean>(true);
  const [refreshing, setRefreshing] = useState(false);

  const { loading, user, profile } = useProfile();
  const { theme, colors } = useTheme();
  const isLight = theme === "light";
  const textClass = isLight ? "text-[#0a0a0a]" : "text-white";
  const subtextClass = isLight ? "text-gray-600" : "text-gray-400";
  const cardBorderStyle = {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  };

  const [verificationStatus, setVerificationStatus] =
    React.useState<VerificationStatus>("unverified");
  const [verifLoading, setVerifLoading] = React.useState<boolean>(true);
  const { unreadCount } = useNotifications({ role: "trainer" });

  // ==== BOOKINGS REALTIME (income, sessions, customers, today) ====
  const {
    bookings,
    loading: bookingsLoading,
    reload: reloadBookings,
  } = useTrainerBookingsRealtime();

  const today = todayStr();

  const totalIncome = useMemo(
    () => bookings.reduce((sum, b) => sum + (b.total_amount || 0), 0),
    [bookings],
  );

  const points = trainerPoints ?? 0;

  const sessionsToday = useMemo(
    () =>
      bookings
        .filter((b) => ["ongoing", "upcoming"].includes(b.status_group))
        .reduce(
          (count, b) =>
            count +
            b.sessions.filter((s) => s.date === today && isSessionActive(s))
              .length,
          0,
        ),
    [bookings, today],
  );

  // jumlah customer unik
  const customersCount = useMemo(() => {
    const set = new Set<string>();
    bookings
      .filter((b) =>
        ["completed", "ongoing", "upcoming"].includes(b.status_group),
      )
      .forEach((b) => set.add(b.customer_id));
    return set.size;
  }, [bookings]);

  // Today’s next session: sesi terdekat hari ini (berdasarkan jam)
  const nextTodaySession = useMemo(() => {
    const now = new Date();
    type Entry = {
      booking: TrainerHistoryBooking;
      date: string;
      time: string;
    };

    const entries: Entry[] = [];

    bookings.forEach((b) => {
      // hanya sesi hari ini yang masih aktif
      b.sessions
        .filter((s) => s.date === today && isSessionActive(s))
        .forEach((s) => {
          entries.push({
            booking: b,
            date: s.date,
            time: s.time,
          });
        });
    });

    if (!entries.length) return null;

    entries.sort(
      (a, b) =>
        toDateTime(a.date, a.time).getTime() -
        toDateTime(b.date, b.time).getTime(),
    );

    // ambil yang >= sekarang, kalau tidak ada, ambil yang pertama
    const upcoming = entries.find((e) => toDateTime(e.date, e.time) >= now);
    return upcoming || entries[0];
  }, [bookings, today]);

  // New customers: 3 customer terbaru berdasarkan booking terbaru
  const newCustomers = useMemo(() => {
    type NC = {
      customer_id: string;
      customer_name: string;
      avatar_url: string | null;
      latest: string; // created_at terakhir
      totalSessions: number;
    };

    const map = new Map<string, NC>();
    bookings
      .filter(
        (b) => ["ongoing", "upcoming"].includes(b.status_group), // ✅ hanya ongoing & upcoming
      )
      .forEach((b) => {
        const avatar = b.customer_avatar_url ?? null;
        const existing = map.get(b.customer_id);
        const latest = b.created_at;
        const sessionsCount = b.sessions.length;

        if (!existing) {
          map.set(b.customer_id, {
            customer_id: b.customer_id,
            customer_name: b.customer_name,
            avatar_url: avatar,
            latest,
            totalSessions: sessionsCount,
          });
        } else {
          if (latest > existing.latest) {
            existing.latest = latest;
          }
          existing.totalSessions += sessionsCount;
          if (!existing.avatar_url && avatar) {
            existing.avatar_url = avatar;
          }
        }
      });

    const arr = Array.from(map.values());
    arr.sort((a, b) => (a.latest < b.latest ? 1 : -1));
    return arr.slice(0, 3);
  }, [bookings]);

  const weeklyChartData = useMemo(() => {
    const labels: string[] = [];
    const data: number[] = [];

    const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const y = d.getFullYear();
      const m = pad2(d.getMonth() + 1);
      const day = pad2(d.getDate());
      const dateStr = `${y}-${m}-${day}`;

      const label = dayNames[d.getDay()];
      labels.push(label);

      const dailyIncome = bookings
        .filter((b) => b.created_at?.slice(0, 10) === dateStr)
        .reduce((sum, b) => sum + (b.total_amount || 0), 0);
      data.push(dailyIncome || 0);
    }

    return {
      labels,
      datasets: [{ data }],
    };
  }, [bookings]);

  const loadTrainerPoints = useCallback(async () => {
    if (!user?.id) return;
    try {
      // ambil saldo total_points & total_income dari trainer
      const { data: trainerRow, error: trainerErr } = await supabase
        .from("trainer")
        .select("total_points, total_income")
        .eq("id", user.id)
        .maybeSingle();

      if (trainerErr) {
        logErrorToServer({
          error: trainerErr,
          tag: "TrainerHomeScreen:load trainerpoints",
        });
      }

      if (trainerRow) {
        setTrainerPoints(trainerRow.total_points ?? 0);
        setTrainerIncome(trainerRow.total_income ?? 0);
      }

      // ambil history poin
      const { data: historyRows, error: histErr } = await supabase
        .from("trainer_points_history")
        .select("id, points, amount, status, type, note, created_at")
        .eq("trainer_id", user.id)
        .order("created_at", { ascending: false })
        .limit(20);

      if (histErr) {
        logErrorToServer({
          error: histErr,
          tag: "TrainerHomeScreen:load trainer_points_history",
        });
      }

      if (historyRows) {
        setPointsHistory(historyRows as TrainerPointHistory[]);
      }
    } catch (e) {
      logErrorToServer({
        error: e,
        tag: "TrainerHomeScreen:loadTrainerPoints(catch)",
      });
    } finally {
      setPointsLoading(false);
    }
  }, [user?.id]);

  React.useEffect(() => {
    if (!user?.id) return;

    loadTrainerPoints();

    // DENGARKAN PERUBAHAN POIN & INCOME SECARA REALTIME
    const channel = supabase
      .channel(`rt-trainer-points-${user.id}-${Math.random()}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "trainer",
          filter: `id=eq.${user.id}`,
        },
        () => {
          loadTrainerPoints();
        },
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "trainer_points_history",
          filter: `trainer_id=eq.${user.id}`,
        },
        () => {
          loadTrainerPoints();
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id, loadTrainerPoints]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([loadTrainerPoints(), reloadBookings()]);
    setRefreshing(false);
  }, [loadTrainerPoints, reloadBookings]);

  // ==== FETCH + REALTIME VERIFICATION STATUS (sama seperti sebelumnya) ====
  React.useEffect(() => {
    if (!user?.id) {
      setVerificationStatus("unverified");
      setVerifLoading(false);
      return;
    }

    let isMounted = true;

    const loadInitial = async () => {
      try {
        const { data, error } = await supabase
          .from("verifications")
          .select("status")
          .eq("user_id", user.id)
          .maybeSingle();

        if (!isMounted) return;

        if (error && error.code !== "PGRST116") {
          logErrorToServer({
            error: error,
            tag: "HomeScreen(Trainer): loadInitial",
          });
          setVerificationStatus("unverified");
        } else if (!data) {
          setVerificationStatus("unverified");
        } else {
          setVerificationStatus(mapVerificationStatus(data.status));
        }
      } catch (e) {
        if (!isMounted) return;
        logErrorToServer({
          error: e,
          tag: "HomeScreen(Trainer): verification fetch",
        });
        setVerificationStatus("unverified");
      } finally {
        if (isMounted) setVerifLoading(false);
      }
    };

    loadInitial();

    const channel = supabase
      .channel(`trainer-verification-${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "verifications",
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          if (!isMounted) return;

          if (payload.eventType === "DELETE") {
            setVerificationStatus("unverified");
            return;
          }

          const nextStatus = mapVerificationStatus(
            (payload as any)?.new?.status,
          );
          setVerificationStatus(nextStatus);
        },
      )
      .subscribe();

    return () => {
      isMounted = false;
      supabase.removeChannel(channel);
    };
  }, [user?.id]);

  // Gunakan Dimensions.get, bukan useWindowDimensions, agar tidak menambah hook baru
  // saat Fast Refresh / perubahan state loading.
  const width = Dimensions.get("window").width;
  const compact = width < 380;

  const fs: FontScale = {
    hero: clamp(width * 0.075, 28, 38),
    title: clamp(width * 0.056, 20, 25),
    section: clamp(width * 0.043, 16, 20),
    body: clamp(width * 0.036, 13, 16),
    small: clamp(width * 0.031, 11, 13),
    tiny: clamp(width * 0.026, 9, 11),
  };

  const palette: Palette = {
    isLight,
    gold: "#E8C75A",
    champagne: "#FFF4D2",
    amber: "#D9AE43",
    bronze: "#B9872F",
    text: isLight ? "#17140B" : "#F8F7F2",
    subtext: isLight ? "#686252" : "#AAA69A",
    muted: isLight ? "#817A67" : "#817D73",
    line: isLight ? "rgba(255,255,255,0.58)" : "rgba(255,255,255,0.10)",
    surface: colors.surface,
    surfaceAlt: colors.surfaceAlt,
    iconSurface: colors.iconSurface,
    shadow: colors.shadow,
  };

  if (loading) {
    return (
      <View
        className="flex-1 items-center justify-center"
        style={{ backgroundColor: colors.bg }}
      >
        <Text className="text-lg" style={{ color: colors.accent }}>
          Loading profile...
        </Text>
      </View>
    );
  }

  const avatarBase = profile?.avatar_url || "https://i.pravatar.cc/150?img=15";
  const v = (profile as any)?.__cacheUpdatedAt ?? 0;
  const trainerAvatar = `${avatarBase}${avatarBase.includes("?") ? "&" : "?"}v=${v}`;

  const name =
    profile?.full_name || user?.user_metadata?.full_name || "Unknown";
  const email = user?.email || "No email";
  const phone = profile?.phone || "-";
  const address = profile?.address || "-";
  const gender = profile?.gender || "-";
  const bio = profile?.bio || "Belum ada bio.";

  const pointsDisplay = pointsLoading ? (
    <SkeletonLoader width={50} height={24} />
  ) : (
    <Reanimated.View entering={FadeIn.duration(400)}>
      <Text
        style={{
          color: palette.gold,
          fontSize: fs.title,
          fontFamily: FONT.black,
        }}
      >
        {points}
      </Text>
    </Reanimated.View>
  );
  const sessionsDisplay = bookingsLoading ? (
    <SkeletonLoader width={30} height={24} />
  ) : (
    <Reanimated.View entering={FadeIn.duration(400)}>
      <Text
        style={{
          color: palette.gold,
          fontSize: fs.title,
          fontFamily: FONT.black,
        }}
      >
        {sessionsToday}
      </Text>
    </Reanimated.View>
  );
  const customersDisplay = bookingsLoading ? (
    <SkeletonLoader width={30} height={24} />
  ) : (
    <Reanimated.View entering={FadeIn.duration(400)}>
      <Text
        style={{
          color: palette.gold,
          fontSize: fs.title,
          fontFamily: FONT.black,
        }}
      >
        {customersCount}
      </Text>
    </Reanimated.View>
  );

  const items = [
    {
      label: "Points",
      valueDisplay: pointsDisplay,
      icon: TrainerStarSvg,
      route: "/trainer/withdraw",
    },
    {
      label: "Sessions",
      valueDisplay: sessionsDisplay,
      icon: TrainerSessionSvg,
      route: "/trainer/trainercalendar",
    },
    {
      label: "Customers",
      valueDisplay: customersDisplay,
      icon: TrainerCustSvg,
      route: "/trainer/history",
    },
  ];
const quickActions: TrainerQuickAction[] = [
  {
    title: "Messages",
    caption: "Chat customer",
    icon: TrainerChatSvg,
    onPress: () => router.push("/trainer/message/TrainerChatList"),
    copilotName: "messages-menu",
    copilotText:
      "Menu Messages: untuk mengirim dan menerima pesan dengan customer.",
    copilotOrder: 8,
  },
  {
    title: "History",
    caption: "Status booking",
    icon: TrainerHistorySvg,
    onPress: () => router.push("/trainer/history"),
    copilotName: "history-menu",
    copilotText:
      "Menu History: berisi list booking yang sudah completed, canceled, ongoing, dan upcoming.",
    copilotOrder: 9,
  },
  {
    title: "Schedule",
    caption: "Kalender sesi",
    icon: TrainerScheduleSvg,
    onPress: () => router.push("/trainer/trainercalendar"),
    copilotName: "schedule-menu",
    copilotText:
      "Menu Schedule: menampilkan booking yang ongoing dan upcoming.",
    copilotOrder: 10,
  },
  {
    title: "Availability",
    caption: "Atur jam",
    icon: TrainerAvailableSvg,
    onPress: () => router.push("/trainer/timetrainer"),
    copilotName: "availability-menu",
    copilotText:
      "Menu Availability: mengatur ketersediaan pelatihan trainer.",
    copilotOrder: 11,
  },
];

  const firstName = name
    ? name
        .trim()
        .split(" ")[0]
        .replace(/^\w/, (c: string) => c.toUpperCase())
    : "Trainer";

  return (
    <LinearGradient
      colors={
        palette.isLight
          ? (["#F7F4EC", "#EFE7D2", "#FFFDF8"] as const)
          : (["#0A0908", "#14120F", "#090807"] as const)
      }
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ flex: 1 }}
    >
      <AmbientBackground palette={palette} />
      <SafeAreaView edges={["top"]} style={{ flex: 1 }}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
  paddingHorizontal: wp(compact ? "4.5%" : "5.2%"),
  paddingBottom: hp("16%"),
}}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={palette.gold}
              colors={[palette.gold]}
            />
          }
        >
          <Reanimated.View
            entering={FadeInDown.delay(40).duration(520)}
            style={{
              paddingTop: hp("2.8%"),
              paddingBottom: hp("2.2%"),
              flexDirection: "row",
              alignItems: "center",
            }}
          >
            <CopilotStep
              text="Menu Edit Profile: untuk mengubah informasi akun, foto profil, dan detail trainer."
              order={6}
              name="edit-profile-menu"
            >
              <WalkthroughableTouchable
                onPress={() => router.push("/trainer/profile/edit")}
                activeOpacity={0.9}
                style={{ flex: 1, flexDirection: "row", alignItems: "center" }}
              >
                <LinearGradient
                  colors={["#F3D978", "#E8C75A", "#D5B356"]}
                  style={{
                    width: wp("13.5%"),
                    height: wp("13.5%"),
                    maxWidth: 58,
                    maxHeight: 58,
                    borderRadius: 999,
                    padding: 2,
                    marginRight: wp("2.7%"),
                  }}
                >
                  <Image
                    source={{ uri: trainerAvatar }}
                    style={{
                      width: "100%",
                      height: "100%",
                      borderRadius: 999,
                      backgroundColor: palette.surfaceAlt,
                    }}
                  />
                </LinearGradient>
                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      color: palette.subtext,
                      fontSize: fs.body,
                      fontFamily: FONT.regular,
                    }}
                    numberOfLines={1}
                  >
                    Welcome back,
                  </Text>
                  <Text
                    style={{
                      color: palette.text,
                      fontSize: clamp(width * 0.06, 20, 37),
                      fontFamily: FONT.bold,
                    }}
                    numberOfLines={1}
                  >
                    {firstName}!
                  </Text>
                </View>
              </WalkthroughableTouchable>
            </CopilotStep>

            <CopilotStep
              text="Menu Notifikasi: menampilkan status booking customer: ongoing, upcoming, canceled, dan reschedule."
              order={2}
              name="notification-menu"
            >
              <WalkthroughableTouchable
                onPress={() => router.push("/trainer/notification/")}
                activeOpacity={0.78}
                style={{
                  width: wp("10.2%"),
                  height: wp("10.2%"),
                  maxWidth: 44,
                  maxHeight: 44,
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: palette.line,
                  backgroundColor: palette.isLight
                    ? "rgba(255,255,255,0.28)"
                    : "rgba(255,255,255,0.045)",
                  alignItems: "center",
                  justifyContent: "center",
                  overflow: "hidden",
                  marginLeft: wp("2%"),
                }}
              >
                <BlurView
                  intensity={48}
                  tint={palette.isLight ? "light" : "dark"}
                  style={{
                    position: "absolute",
                    left: 0,
                    right: 0,
                    top: 0,
                    bottom: 0,
                  }}
                />
                <BellIcon color={palette.gold} size={23} />
                {unreadCount > 0 && (
                  <View
                    style={{
                      position: "absolute",
                      top: 9,
                      right: 9,
                      width: 9,
                      height: 9,
                      backgroundColor: "#ef4444",
                      borderRadius: 999,
                    }}
                  />
                )}
              </WalkthroughableTouchable>
            </CopilotStep>

            <TouchableOpacity
              onPress={() => start()}
              activeOpacity={0.78}
              style={{
                width: wp("10.2%"),
                height: wp("10.2%"),
                maxWidth: 44,
                maxHeight: 44,
                borderRadius: 999,
                backgroundColor: palette.isLight
                  ? "rgba(255,255,255,0.28)"
                  : "rgba(255,255,255,0.045)",
                borderWidth: 1,
                borderColor: palette.line,
                alignItems: "center",
                justifyContent: "center",
                overflow: "hidden",
                marginLeft: wp("2%"),
              }}
            >
              <BlurView
                intensity={48}
                tint="dark"
                style={{
                  position: "absolute",
                  left: 0,
                  right: 0,
                  top: 0,
                  bottom: 0,
                }}
              />
              <LightBulbIcon size={23} color={palette.gold} />
            </TouchableOpacity>
            <CopilotStep
  text="Menu Points: menampilkan total poin yang dapat ditarik oleh trainer."
  order={3}
  name="points-menu"
>
  <WalkthroughableTouchable
    onPress={() => router.push("/trainer/withdraw")}
    activeOpacity={0.82}
    style={{
      minWidth: wp("18%"),
      height: wp("10.2%"),
      maxHeight: 44,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: palette.isLight
        ? "rgba(255,255,255,0.58)"
        : "rgba(255,255,255,0.10)",
      backgroundColor: palette.isLight
        ? "rgba(244,241,232,0.28)"
        : "rgba(28,27,25,0.38)",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: wp("2.1%"),
      overflow: "hidden",
      marginLeft: wp("2%"),
    }}
  >
    <BlurView
      intensity={palette.isLight ? 34 : 58}
      tint={palette.isLight ? "light" : "dark"}
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: 0,
        bottom: 0,
      }}
    />

    <LinearGradient
      pointerEvents="none"
      colors={
        palette.isLight
          ? ([
              "rgba(255,255,255,0.36)",
              "rgba(232,199,90,0.04)",
              "rgba(0,0,0,0.012)",
            ] as const)
          : ([
              "rgba(255,255,255,0.095)",
              "rgba(232,199,90,0.018)",
              "rgba(0,0,0,0.14)",
            ] as const)
      }
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: 0,
        bottom: 0,
      }}
    />

    <LinearGradient
      colors={
        [
          "#E7CA66",
          "#D5B356",
          "#B88B37",
        ] as const
      }
      locations={[0, 0.5, 1]}
      start={{ x: 0.5, y: 0 }}
      end={{ x: 0.5, y: 1 }}
      style={{
        width: wp("6.4%"),
        height: wp("6.4%"),
        maxWidth: 28,
        maxHeight: 28,
        borderRadius: 999,
        alignItems: "center",
        justifyContent: "center",
        marginRight: wp("1.5%"),
      }}
    >
      <Text
        style={{
          color: "#15130C",
          fontSize: fs.small,
          fontFamily: FONT.black,
          lineHeight: fs.small + 1,
        }}
      >
        C
      </Text>
    </LinearGradient>

    {pointsLoading ? (
      <SkeletonLoader
        width={wp("5.5%")}
        height={hp("1.7%")}
        borderRadius={999}
      />
    ) : (
      <Text
        style={{
          color: palette.text,
          fontSize: fs.body,
          fontFamily: FONT.bold,
          letterSpacing: -0.2,
        }}
        numberOfLines={1}
      >
        {points}
      </Text>
    )}
  </WalkthroughableTouchable>
</CopilotStep>
          </Reanimated.View>

          <TrainerAgreementModal
            visible={agreementVisible}
            onClose={() => setAgreementVisible(false)}
          />
          

          <Reanimated.View entering={FadeInDown.delay(90).duration(560)}>
            <LinearGradient
              colors={
                palette.isLight
                  ? ["#17140B", "#332B12", "#0A0906"]
                  : ["#050504", "#211B0D", "#080704"]
              }
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                borderRadius: wp("7%"),
                overflow: "hidden",
                minHeight: hp(compact ? "25%" : "23.5%"),
                borderWidth: 1,
                borderColor: palette.line,
              }}
            >
              <Image
                source={{
                  uri: "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?auto=format&fit=crop&w=1200&q=80",
                }}
                style={{
                  position: "absolute",
                  right: -wp("7%"),
                  top: 0,
                  bottom: 0,
                  width: "68%",
                  height: "100%",
                  opacity: 0.42,
                }}
                resizeMode="cover"
              />
              <LinearGradient
  pointerEvents="none"
  colors={
    [
      "#050504",
      "rgba(5,5,4,0.98)",
      "rgba(8,7,4,0.82)",
      "rgba(8,7,4,0.34)",
      "rgba(8,7,4,0)",
    ] as const
  }
  locations={[0, 0.28, 0.52, 0.76, 1]}
  start={{ x: 0, y: 0.5 }}
  end={{ x: 1, y: 0.5 }}
  style={{
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
  }}
/>
              <LinearGradient
                colors={[
                  "rgba(0,0,0,0.02)",
                  "rgba(0,0,0,0.62)",
                  "rgba(0,0,0,0.96)",
                ]}
                start={{ x: 1, y: 0 }}
                end={{ x: 0, y: 0 }}
                style={{
                  padding: wp("4.8%"),
                  minHeight: hp(compact ? "23.5%" : "22%"),
                  justifyContent: "space-between",
                }}
              >
                <View>
                  <Text
                    style={{
                      color: "#FFFFFF",
                      fontSize: fs.hero,
                      lineHeight: fs.hero + hp("0.8%"),
                      letterSpacing: -0.7,
                      fontFamily: FONT.black,
                      maxWidth: "88%",
                    }}
                  >
                    Lead the session. Grow the impact.
                  </Text>
                  <Text
                    style={{
                      color: "rgba(255,255,255,0.74)",
                      fontSize: fs.body,
                      lineHeight: fs.body + hp("0.5%"),
                      marginTop: hp("0.95%"),
                      maxWidth: "84%",
                      fontFamily: FONT.medium,
                    }}
                  >
                    Atur jadwal, customer, income, dan ketersediaan dalam satu
                    aplikasi.
                  </Text>
                </View>

                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    marginTop: hp("1.9%"),
                  }}
                >
                  <TouchableOpacity
                    onPress={() => router.push("/trainer/trainercalendar")}
                    activeOpacity={0.88}
                    style={{
                      flex: 1,
                      borderRadius: 999,
                      overflow: "hidden",
                      shadowColor: "#D5B356",
                      shadowOpacity: 0.24,
                      shadowRadius: 14,
                      shadowOffset: { width: 0, height: 7 },
                      elevation: 5,
                    }}
                  >
                    <View
                      style={{
                        backgroundColor: "#D5B356",
                        paddingHorizontal: wp("3.8%"),
                        paddingVertical: hp("1.18%"),
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <CalendarDaysIcon size={wp("4%")} color="#1B180D" />
                      <Text
                        style={{
                          color: "#15130C",
                          fontFamily: FONT.bold,
                          fontSize: fs.body,
                          marginLeft: wp("1.5%"),
                        }}
                        numberOfLines={1}
                      >
                        Lihat Jadwal
                      </Text>
                    </View>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => setAgreementVisible(true)}
                    activeOpacity={0.88}
                    style={{
                      backgroundColor: "rgba(255,255,255,0.12)",
                      borderWidth: 1,
                      borderColor: palette.line,
                      borderRadius: wp("4.2%"),
                      paddingHorizontal: wp("3.8%"),
                      paddingVertical: hp("1.18%"),
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "center",
                      marginLeft: wp("2.4%"),
                    }}
                  >
                    <DocumentCheckIcon size={wp("4.2%")} color={palette.gold} />
                    <Text
                      style={{
                        color: "#FFFFFF",
                        fontFamily: FONT.bold,
                        fontSize: fs.body,
                        marginLeft: wp("1.5%"),
                      }}
                      numberOfLines={1}
                    >
                      Agreement
                    </Text>
                  </TouchableOpacity>
                </View>
              </LinearGradient>
            </LinearGradient>
          </Reanimated.View>

<View
  style={{
    marginTop: hp("1.8%"),
    flexDirection: "row",
    justifyContent: "space-between",
  }}
>
  <CopilotStep
    text="Menu Sessions: menampilkan jadwal sesi dan kalender booking trainer."
    order={4}
    name="sessions-menu"
  >
    <WalkthroughableTouchable
      onPress={() => router.push(items[1].route)}
      activeOpacity={0.86}
      style={{
        width: "48.5%",
      }}
    >
      <TrainerStatCard
        item={items[1]}
        palette={palette}
        fs={fs}
      />
    </WalkthroughableTouchable>
  </CopilotStep>

  <CopilotStep
    text="Menu Customers: menampilkan riwayat customer yang pernah melakukan booking."
    order={5}
    name="customers-menu"
  >
    <WalkthroughableTouchable
      onPress={() => router.push(items[2].route)}
      activeOpacity={0.86}
      style={{
        width: "48.5%",
      }}
    >
      <TrainerStatCard
        item={items[2]}
        palette={palette}
        fs={fs}
      />
    </WalkthroughableTouchable>
  </CopilotStep>
</View>

          <View style={{ marginTop: hp("3%") }}>
            <SectionHeader title="Today’s Session" palette={palette} fs={fs} />
            <FrostPanel palette={palette} style={{ padding: wp("4.4%") }}>
              {nextTodaySession ? (
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      flex: 1,
                    }}
                  >
                    <Image
                      source={{
                        uri:
                          nextTodaySession.booking.customer_avatar_url ||
                          `https://ui-avatars.com/api/?name=${encodeURIComponent(nextTodaySession.booking.customer_name || "Customer")}&background=2b2b2b&color=facc15`,
                      }}
                      style={{
                        width: wp("11%"),
                        height: wp("11%"),
                        maxWidth: 48,
                        maxHeight: 48,
                        borderRadius: 999,
                        marginRight: wp("3%"),
                      }}
                    />
                    <View style={{ flex: 1 }}>
                      <Text
                        style={{
                          color: palette.text,
                          fontFamily: FONT.black,
                          fontSize: fs.body,
                        }}
                        numberOfLines={1}
                      >
                        {nextTodaySession.booking.customer_name}
                      </Text>
                      <Text
                        style={{
                          color: palette.subtext,
                          fontFamily: FONT.medium,
                          fontSize: fs.small,
                          marginTop: hp("0.25%"),
                        }}
                        numberOfLines={1}
                      >
                        {nextTodaySession.booking.category_name ??
                          "Personal Training"}
                      </Text>
                    </View>
                  </View>
                  <View
                    style={{
                      backgroundColor: "rgba(232,199,90,0.12)",
                      borderRadius: 999,
                      paddingHorizontal: wp("3%"),
                      paddingVertical: hp("0.7%"),
                    }}
                  >
                    <Text
                      style={{
                        color: palette.gold,
                        fontFamily: FONT.bold,
                        fontSize: fs.small,
                      }}
                    >
                      {normalizeHM(nextTodaySession.time)}
                    </Text>
                  </View>
                </View>
              ) : (
                <Text
                  style={{
                    color: palette.subtext,
                    fontSize: fs.small,
                    fontFamily: FONT.medium,
                  }}
                >
                  Tidak ada sesi hari ini.
                </Text>
              )}
            </FrostPanel>
          </View>

          <View style={{ marginTop: hp("3.5%") }}>
            <SectionHeader
              title="Akses Cepat"
              subtitle="Kelola pesan, jadwal, riwayat, dan availability."
              palette={palette}
              fs={fs}
            />

            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                justifyContent: "space-between",
                rowGap: hp("1.2%"),
              }}
            >
              {quickActions.map((action) => (
                <CopilotStep
                  key={action.title}
                  text={action.copilotText}
                  order={action.copilotOrder}
                  name={action.copilotName}
                >
                  <WalkthroughableTouchable
                    onPress={action.onPress}
                    activeOpacity={0.88}
                    style={{
                      width: "48.5%",
                    }}
                  >
                    <TrainerQuickActionTile
                      action={action}
                      palette={palette}
                      fs={fs}
                    />
                  </WalkthroughableTouchable>
                </CopilotStep>
              ))}
            </View>
          </View>

<View
  style={{
    marginTop: hp("3%"),
    marginBottom: hp("2%"),
  }}
>
  <SectionHeader
    title="Weekly Income"
    subtitle="Pendapatan booking 7 hari terakhir."
    palette={palette}
    fs={fs}
  />

  <FrostPanel
    palette={palette}
    style={{
      minHeight: hp("22.5%"),
      paddingHorizontal: wp("4%"),
      paddingTop: hp("1.4%"),
      paddingBottom: hp("1.6%"),
      justifyContent: "space-between",
    }}
  >
<LineChart
  data={weeklyChartData}
  width={width - wp(compact ? "18%" : "19.5%")}
  height={hp("11.5%")}
  bezier
  withDots
  withShadow={false}
  withInnerLines
  withOuterLines={false}
  withVerticalLines={false}
  withHorizontalLines
  withVerticalLabels={false}
  withHorizontalLabels={false}
  hidePointsAtIndex={weeklyChartData.datasets[0].data
    .map((_, index) => index)
    .filter(
      (index) =>
        index !== weeklyChartData.datasets[0].data.length - 1,
    )}
  chartConfig={{
    backgroundGradientFrom: "transparent",
    backgroundGradientTo: "transparent",
    backgroundGradientFromOpacity: 0,
    backgroundGradientToOpacity: 0,

    decimalPlaces: 0,

    color: (opacity = 1) =>
      `rgba(232,199,90,${opacity})`,

    strokeWidth: 3,

    propsForBackgroundLines: {
      stroke: palette.isLight
        ? "rgba(23,20,11,0.08)"
        : "rgba(255,255,255,0.07)",
      strokeWidth: 1,
    },

    propsForDots: {
      r: "5",
      strokeWidth: "2",
      stroke: "#FFF4D2",
      fill: "#E8C75A",
    },
  }}
/>

    <View>
      <Text
        style={{
          color: palette.text,
          fontFamily: FONT.black,
          fontSize: fs.title,
        }}
      >
        {trainerIncome ?? totalIncome}
      </Text>

      <Text
        style={{
          color: palette.subtext,
          fontFamily: FONT.regular,
          fontSize: fs.small,
          marginTop: hp("0.25%"),
        }}
      >
        Total income minggu ini
      </Text>
    </View>
  </FrostPanel>
</View>

  <View style={{ marginTop: hp("3%") }}>
            <SectionHeader
              title="New Customers"
              subtitle="Customer aktif terbaru."
              actionLabel="View All"
              onAction={() => router.push("/trainer/trainercalendar/")}
              palette={palette}
              fs={fs}
            />
            <FrostPanel palette={palette} style={{ padding: wp("3.6%") }}>
              {newCustomers.length ? (
                newCustomers.map((c, i) => (
                  <View
                    key={c.customer_id}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      paddingVertical: hp("1%"),
                      borderBottomWidth: i === newCustomers.length - 1 ? 0 : 1,
                      borderBottomColor: palette.line,
                    }}
                  >
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        flex: 1,
                      }}
                    >
                      <Image
                        source={{
                          uri:
                            c.avatar_url ||
                            `https://ui-avatars.com/api/?name=${encodeURIComponent(c.customer_name || "Customer")}&background=2b2b2b&color=facc15`,
                        }}
                        style={{
                          width: wp("10.5%"),
                          height: wp("10.5%"),
                          maxWidth: 46,
                          maxHeight: 46,
                          borderRadius: 999,
                          marginRight: wp("3%"),
                        }}
                      />
                      <View style={{ flex: 1 }}>
                        <Text
                          style={{
                            color: palette.text,
                            fontFamily: FONT.black,
                            fontSize: fs.body,
                          }}
                          numberOfLines={1}
                        >
                          {c.customer_name}
                        </Text>
                        <Text
                          style={{
                            color: palette.subtext,
                            fontFamily: FONT.medium,
                            fontSize: fs.small,
                            marginTop: hp("0.2%"),
                          }}
                        >
                          {c.totalSessions} Sessions
                        </Text>
                      </View>
                    </View>
                    <StarIcon color={palette.gold} size={18} />
                  </View>
                ))
              ) : (
                <Text
                  style={{
                    color: palette.subtext,
                    fontSize: fs.small,
                    fontFamily: FONT.medium,
                  }}
                >
                  Belum ada customer.
                </Text>
              )}
            </FrostPanel>
          </View>


        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
};

export default HomeScreen;
