// app/customer/index.tsx
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { FadeIn, FadeInDown, FadeOut } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import {
  AdjustmentsHorizontalIcon,
  ArrowRightIcon,
  BoltIcon,
  CalendarDaysIcon,
  ChatBubbleLeftRightIcon,
  ChevronRightIcon,
  ClipboardDocumentListIcon,
  GiftIcon,
  LightBulbIcon,
  LockClosedIcon,
  MagnifyingGlassIcon,
  MapPinIcon,
  ShieldCheckIcon,
  SparklesIcon,
  StarIcon,
  UserCircleIcon,
  XMarkIcon,
} from "react-native-heroicons/solid";
import {
  CopilotStep,
  walkthroughable,
  useCopilot,
} from "react-native-copilot";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import { Navbar } from "@ui/Navbar";
import SkeletonLoader from "@components/ui/SkeletonLoader";
import SupportSection from "@components/customer/SupportSection";
import TutorialOverlay from "@components/customer/TutorialOverlay";
import TNCModal from "@components/customer/TNCModal";
import { supabase } from "@lib/supabase";
import { logErrorToServer } from "@lib/errorLogger";
import { useTheme } from "@hooks/useTheme";
import { useProfile } from "@hooks/useProfile";
import { useCategoriesRealtime, type Category } from "@hooks/useCategoriesRealtime";
import { useTrainerRealtime } from "@hooks/trainer/useTrainerRealtime";
import { useCustomerPackageSessionsRealtime } from "@hooks/customer/useCustomerPackageSessionsRealtime";
import { useNotifications } from "@hooks/useNotifications";
import { useBookingsRealtime } from "@hooks/useBookingsRealtime";

const WalkthroughableTouchable = walkthroughable(TouchableOpacity);
const WalkthroughableView = walkthroughable(View);

const HERO_IMAGE =
  "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=1000&q=80";

const TRAINING_LIBRARY = [
  {
    id: "power",
    title: "Strength Primer",
    category: "Gym",
    duration: "38 menit",
    image:
      "https://images.unsplash.com/photo-1534368270820-9de3d8053204?auto=format&fit=crop&w=700&q=80",
  },
  {
    id: "mobility",
    title: "Mobility Reset",
    category: "Recovery",
    duration: "24 menit",
    image:
      "https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=700&q=80",
  },
  {
    id: "cardio",
    title: "Cardio Control",
    category: "Cardio",
    duration: "30 menit",
    image:
      "https://images.unsplash.com/photo-1549060279-7e168fcee0c2?auto=format&fit=crop&w=700&q=80",
  },
];

type TncType = "training" | "payment";

type Palette = {
  isLight: boolean;
  gold: string;
  brass: string;
  blue: string;
  teal: string;
  coral: string;
  coal: string;
  porcelain: string;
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

type QuickAction = {
  id: string;
  title: string;
  caption: string;
  icon: React.ComponentType<{ size?: number; color?: string }>;
  accent: string;
  onPress: () => void;
};

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

const getInitials = (name: string): string => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "MC";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
};

const formatRupiahCompact = (value: number | null | undefined): string => {
  if (typeof value !== "number") return "Harga fleksibel";
  if (value >= 1000000) return `Rp ${(value / 1000000).toFixed(1)} jt`;
  if (value >= 1000) return `Rp ${Math.round(value / 1000)} rb`;
  return `Rp ${value.toLocaleString("id-ID")}`;
};

function SectionHeader({
  title,
  subtitle,
  actionLabel,
  onAction,
  palette,
  fs,
  accent,
}: {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
  palette: Palette;
  fs: FontScale;
  accent?: string;
}): React.ReactNode {
  const activeAccent = accent ?? palette.gold;

  return (
    <View style={{ marginBottom: hp("1.3%") }}>
      <View
        style={{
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
            gap: wp("2%"),
          }}
        >
          <View
            style={{
              width: wp("1.2%"),
              height: hp("2.3%"),
              borderRadius: wp("1%"),
              backgroundColor: activeAccent,
            }}
          />
          <Text
            style={{
              color: palette.text,
              fontSize: fs.section,
              fontWeight: "900",
              flex: 1,
            }}
            numberOfLines={1}
          >
            {title}
          </Text>
        </View>
        {actionLabel && onAction ? (
          <TouchableOpacity
            onPress={onAction}
            activeOpacity={0.86}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: wp("1%"),
            }}
          >
            <Text
              style={{
                color: activeAccent,
                fontSize: fs.small,
                fontWeight: "900",
              }}
            >
              {actionLabel}
            </Text>
            <ChevronRightIcon size={wp("3.8%")} color={activeAccent} />
          </TouchableOpacity>
        ) : null}
      </View>
      {subtitle ? (
        <Text
          style={{
            color: palette.subtext,
            fontSize: fs.small,
            marginTop: hp("0.35%"),
            lineHeight: fs.small + hp("0.75%"),
          }}
        >
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
}

function MiniMetric({
  label,
  value,
  icon: Icon,
  accent,
  palette,
  fs,
  loading,
  onPress,
}: {
  label: string;
  value: string | number;
  icon: React.ComponentType<{ size?: number; color?: string }>;
  accent: string;
  palette: Palette;
  fs: FontScale;
  loading?: boolean;
  onPress?: () => void;
}): React.ReactNode {
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={0.86}
      style={{
        flex: 1,
        minHeight: hp("9.6%"),
        borderRadius: wp("4%"),
        borderWidth: 1,
        borderColor: palette.isLight ? `${accent}24` : palette.border,
        backgroundColor: palette.surface,
        padding: wp("3.2%"),
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: wp("1.8%") }}>
        <View
          style={{
            width: wp("7.5%"),
            height: wp("7.5%"),
            maxWidth: 34,
            maxHeight: 34,
            borderRadius: wp("3.8%"),
            backgroundColor: `${accent}16`,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon size={wp("4%")} color={accent} />
        </View>
        <Text
          style={{
            color: palette.subtext,
            fontSize: fs.small,
            fontWeight: "800",
            flex: 1,
          }}
          numberOfLines={1}
        >
          {label}
        </Text>
      </View>

      {loading ? (
        <SkeletonLoader
          width={wp("16%")}
          height={hp("2%")}
          borderRadius={6}
          style={{ marginTop: hp("1%") }}
        />
      ) : (
        <Text
          style={{
            color: palette.text,
            fontSize: fs.title,
            fontWeight: "900",
            marginTop: hp("0.75%"),
          }}
          numberOfLines={1}
        >
          {value}
        </Text>
      )}
    </TouchableOpacity>
  );
}

function QuickActionTile({
  action,
  palette,
  fs,
  compact,
}: {
  action: QuickAction;
  palette: Palette;
  fs: FontScale;
  compact: boolean;
}): React.ReactNode {
  const Icon = action.icon;

  return (
    <TouchableOpacity
      onPress={action.onPress}
      activeOpacity={0.88}
      style={{
        width: "48.5%",
        minHeight: hp("11.4%"),
        borderRadius: wp("4%"),
        borderWidth: 1,
        borderColor: palette.isLight ? `${action.accent}22` : palette.border,
        backgroundColor: palette.surface,
        padding: wp("3.4%"),
        justifyContent: "space-between",
        overflow: "hidden",
      }}
    >
      <View
        style={{
          width: wp("10%"),
          height: wp("10%"),
          maxWidth: 44,
          maxHeight: 44,
          borderRadius: wp("5%"),
          backgroundColor: `${action.accent}14`,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon size={wp("5%")} color={action.accent} />
      </View>

      <View>
        <Text
          style={{
            color: palette.text,
            fontSize: fs.section,
            fontWeight: "900",
          }}
          numberOfLines={1}
        >
          {action.title}
        </Text>
        <Text
          style={{
            color: palette.subtext,
            fontSize: fs.small,
            lineHeight: fs.small + hp("0.65%"),
            marginTop: hp("0.35%"),
          }}
          numberOfLines={2}
        >
          {action.caption}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

function CategoryCard({
  item,
  selected,
  palette,
  fs,
  width,
  accent,
  onPress,
}: {
  item: Category;
  selected: boolean;
  palette: Palette;
  fs: FontScale;
  width: number;
  accent: string;
  onPress: () => void;
}): React.ReactNode {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.9}
      style={{
        width,
        borderRadius: wp("4%"),
        overflow: "hidden",
        borderWidth: 1,
        borderColor: selected ? accent : `${accent}28`,
        backgroundColor: palette.surface,
      }}
    >
      <View
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          height: hp("0.45%"),
          backgroundColor: accent,
          zIndex: 2,
        }}
      />
      <View style={{ aspectRatio: 1.16, backgroundColor: palette.surfaceAlt }}>
        <Image
          source={{
            uri:
              item.image_url ||
              "https://images.unsplash.com/photo-1554284126-aa88f22d8b74?auto=format&fit=crop&w=700&q=80",
          }}
          style={{ width: "100%", height: "100%" }}
          resizeMode="cover"
        />
        <LinearGradient
          colors={["rgba(0,0,0,0.02)", "rgba(0,0,0,0.76)"]}
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 0,
            bottom: 0,
            justifyContent: "flex-end",
            padding: wp("3%"),
          }}
        >
          <Text
            style={{
              color: "#FFFFFF",
              fontSize: fs.section,
              fontWeight: "900",
            }}
            numberOfLines={2}
          >
            {item.name}
          </Text>
          <Text
            style={{
              color: "rgba(255,255,255,0.72)",
              fontSize: fs.tiny,
              marginTop: hp("0.25%"),
              fontWeight: "800",
            }}
          >
            {formatRupiahCompact(item.price_per_session)}
          </Text>
        </LinearGradient>
      </View>
    </TouchableOpacity>
  );
}

function LockedLibraryCard({
  item,
  width,
  palette,
  fs,
  accent,
  onPress,
}: {
  item: (typeof TRAINING_LIBRARY)[number];
  width: number;
  palette: Palette;
  fs: FontScale;
  accent: string;
  onPress: () => void;
}): React.ReactNode {
  return (
    <TouchableOpacity
      activeOpacity={0.9}
      onPress={onPress}
      style={{
        width,
        borderRadius: wp("4%"),
        overflow: "hidden",
        backgroundColor: palette.surface,
        borderWidth: 1,
        borderColor: `${accent}30`,
        marginRight: wp("3%"),
      }}
    >
      <View style={{ height: hp("15.5%"), backgroundColor: palette.surfaceAlt }}>
        <Image source={{ uri: item.image }} style={{ width: "100%", height: "100%" }} resizeMode="cover" />
        <View
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 0,
            bottom: 0,
            backgroundColor: "rgba(0,0,0,0.36)",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <View
            style={{
              width: wp("10%"),
              height: wp("10%"),
              maxWidth: 42,
              maxHeight: 42,
              borderRadius: wp("5%"),
              backgroundColor: `${accent}44`,
              alignItems: "center",
              justifyContent: "center",
              borderWidth: 1,
              borderColor: `${accent}66`,
            }}
          >
            <LockClosedIcon size={wp("4.8%")} color="#FFFFFF" />
          </View>
        </View>
      </View>
      <View style={{ padding: wp("3.2%") }}>
        <Text
          style={{ color: palette.text, fontSize: fs.body, fontWeight: "900" }}
          numberOfLines={1}
        >
          {item.title}
        </Text>
        <Text
          style={{ color: accent, fontSize: fs.tiny, marginTop: hp("0.35%"), fontWeight: "900" }}
          numberOfLines={1}
        >
          {item.category} . {item.duration}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

function ComingSoonModal({
  visible,
  palette,
  fs,
  onClose,
}: {
  visible: boolean;
  palette: Palette;
  fs: FontScale;
  onClose: () => void;
}): React.ReactNode {
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
      <Animated.View
        entering={FadeIn.duration(180)}
        exiting={FadeOut.duration(160)}
        style={{
          flex: 1,
          backgroundColor: "rgba(0,0,0,0.72)",
          justifyContent: "center",
          paddingHorizontal: wp("5%"),
        }}
      >
        <View
          style={{
            borderRadius: wp("5%"),
            backgroundColor: palette.surface,
            borderWidth: 1,
            borderColor: palette.border,
            overflow: "hidden",
          }}
        >
          <LinearGradient
            colors={[`${palette.blue}1F`, `${palette.teal}12`, "transparent"]}
            style={{ padding: wp("5%") }}
          >
            <View style={{ flexDirection: "row", justifyContent: "space-between", gap: wp("3%") }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: palette.text, fontSize: fs.title, fontWeight: "900" }}>
                  Training Library segera hadir
                </Text>
                <Text
                  style={{
                    color: palette.subtext,
                    fontSize: fs.small,
                    lineHeight: fs.small + hp("0.8%"),
                    marginTop: hp("0.6%"),
                  }}
                >
                  Konten video premium akan berisi program ringkas, warm-up,
                  teknik dasar, dan latihan mandiri yang bisa dipakai di rumah
                  maupun gym.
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
                <XMarkIcon size={wp("4.6%")} color={palette.gold} />
              </TouchableOpacity>
            </View>

            <View style={{ marginTop: hp("2%"), gap: hp("1%") }}>
              {TRAINING_LIBRARY.map((item, index) => {
                const accent = [palette.gold, palette.blue, palette.teal, palette.coral][
                  index % 4
                ];
                return (
                  <View
                    key={item.id}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: wp("3%"),
                      borderRadius: wp("3.5%"),
                      borderWidth: 1,
                      borderColor: `${accent}30`,
                      backgroundColor: palette.isLight ? `${accent}0B` : palette.surfaceAlt,
                      padding: wp("3%"),
                    }}
                  >
                    <Image
                      source={{ uri: item.image }}
                      style={{
                        width: wp("16%"),
                        height: wp("16%"),
                        borderRadius: wp("3%"),
                        backgroundColor: palette.surfaceMuted,
                      }}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: palette.text, fontWeight: "900", fontSize: fs.body }}>
                        {item.title}
                      </Text>
                      <Text style={{ color: palette.subtext, fontSize: fs.tiny, marginTop: hp("0.25%") }}>
                        {item.category} . {item.duration}
                      </Text>
                    </View>
                    <LockClosedIcon size={wp("4.4%")} color={accent} />
                  </View>
                );
              })}
            </View>
          </LinearGradient>
        </View>
      </Animated.View>
    </Modal>
  );
}

export default function HomeScreen(): React.ReactNode {
  const { width } = useWindowDimensions();
  const compact = width < 390;
  const { theme, colors } = useTheme();
  const { start, copilotEvents } = useCopilot();
  const { user, profile } = useProfile();
  const { unreadCount } = useNotifications({ role: "customer", onlyUnread: true });
  const {
    packages,
    loading: loadingPackages,
    reload: reloadPackages,
  } = useCustomerPackageSessionsRealtime();
  const {
    groups,
    loading: loadingCategories,
    reload: reloadCategories,
  } = useCategoriesRealtime();
  const {
    bestCoachOfWeek,
    loading: loadingTrainers,
    reload: reloadTrainers,
  } = useTrainerRealtime();
  const { bookings: gymBookings } = useBookingsRealtime();

  const hasActiveGymSession = useMemo(() => {
    const activeStatuses = ["in_progress", "ongoing", "upcoming", "pending_confirmation", "waiting_customer_confirm"];
    return gymBookings.some((b) => {
      const sessions = Array.isArray(b.sessions) ? (b.sessions as any[]) : [];
      return sessions.some((s) => activeStatuses.includes(String(s.status ?? "upcoming")));
    });
  }, [gymBookings]);

  const [search, setSearch] = useState<string>("");
  const [selectedMainCategory, setSelectedMainCategory] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [points, setPoints] = useState<number>(0);
  const [loadingPoints, setLoadingPoints] = useState<boolean>(true);
  const [customerCode, setCustomerCode] = useState<string | null>(null);
  const [loadingCustomerCode, setLoadingCustomerCode] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [showTutorial, setShowTutorial] = useState<boolean>(false);
  const [tncType, setTncType] = useState<TncType>("training");
  const [showTNC, setShowTNC] = useState<boolean>(false);
  const [showComingSoon, setShowComingSoon] = useState<boolean>(false);

  const fs: FontScale = useMemo(
    () => ({
      hero: clamp(width * 0.072, 25, 34),
      title: clamp(width * 0.052, 19, 24),
      section: clamp(width * 0.043, 16, 20),
      body: clamp(width * 0.036, 13, 16),
      small: clamp(width * 0.031, 11, 13),
      tiny: clamp(width * 0.026, 9, 11),
    }),
    [width],
  );

  const space: SpaceScale = useMemo(
    () => ({
      page: wp(compact ? "4.5%" : "5.2%"),
      xs: wp("1.4%"),
      sm: wp("2.6%"),
      md: wp("3.6%"),
      lg: wp("4.8%"),
      xl: wp("6%"),
    }),
    [compact],
  );

  const palette: Palette = useMemo(
    () => ({
      isLight: theme === "light",
      gold: "#E7CA66",
      brass: "#C79B44",
      blue: "#2563EB",
      teal: "#0F766E",
      coral: "#E85D3D",
      coal: "#0A0A0C",
      porcelain: "#F8F5E7",
      text: colors.text,
      subtext: colors.subtext,
      muted: theme === "light" ? "#6B7280" : "#8E8E8E",
      surface: colors.surface,
      surfaceAlt: colors.surfaceAlt,
      surfaceMuted: colors.surfaceMuted,
      border: colors.border,
      input: colors.input,
      placeholder: colors.placeholder,
      iconSurface: colors.iconSurface,
      shadow: colors.shadow,
    }),
    [colors, theme],
  );

  const accentCycle = useMemo(
    () => [palette.gold, palette.blue, palette.teal, palette.coral],
    [palette.blue, palette.coral, palette.gold, palette.teal],
  );

  useEffect(() => {
    if (!copilotEvents) return;
    const stopListener = (): void => console.log("Panduan selesai");
    copilotEvents.on("stop", stopListener);
    return () => {
      copilotEvents.off("stop", stopListener);
    };
  }, [copilotEvents]);

  useEffect(() => {
    (async () => {
      try {
        const seen = await AsyncStorage.getItem("mycoach_tutorial_seen_v1");
        if (!seen) setShowTutorial(true);
      } catch {
        // non-blocking
      }
    })();
  }, []);

  const rawName =
    profile?.full_name || user?.user_metadata?.full_name || user?.email || "";
  const firstName = rawName?.split(" ")[0] || "Friend";
  const avatarUri =
    profile?.avatar_url ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(firstName)}`;

  const activePackages = useMemo(
    () =>
      (packages ?? []).filter(
        (pkg) =>
          (pkg.booking_type === "single" || pkg.booking_type === "couple") &&
          Number(pkg.remaining ?? 0) > 0,
      ),
    [packages],
  );
  const totalPackages = activePackages.length;
  const totalSessions = useMemo(
    () => activePackages.reduce((sum, pkg) => sum + Number(pkg.remaining ?? 0), 0),
    [activePackages],
  );

  const activeGroup = useMemo(
    () => groups.find((group) => group.id === selectedMainCategory) || groups[0],
    [groups, selectedMainCategory],
  );

  const featuredCategories = useMemo(() => {
    const activeCategories = activeGroup?.categories ?? [];
    if (activeCategories.length) return activeCategories;
    return groups.flatMap((group) => group.categories).slice(0, 8);
  }, [activeGroup?.categories, groups]);

  const loadCustomerMeta = useCallback(async (): Promise<void> => {
    if (!user?.id) return;

    try {
      setLoadingPoints(true);
      setLoadingCustomerCode(true);

      const { data, error } = await supabase
        .from("customer")
        .select("customer_id, points")
        .eq("id", user.id)
        .maybeSingle();

      if (error) {
        await logErrorToServer({ error, tag: "HomeScreen:loadCustomerMeta" });
        return;
      }

      setPoints(Number(data?.points ?? 0));

      if (data?.customer_id) {
        setCustomerCode(String(data.customer_id));
        return;
      }

      const generateCode = (): string => String(Math.floor(1000 + Math.random() * 9000));
      let newCode: string | null = null;

      for (let i = 0; i < 10; i += 1) {
        const candidate = generateCode();
        const { data: exists, error: checkErr } = await supabase
          .from("customer")
          .select("id")
          .eq("customer_id", candidate)
          .limit(1);

        if (checkErr) {
          await logErrorToServer({
            error: checkErr,
            tag: "HomeScreen:checkCustomerCode",
          });
          break;
        }

        if (!exists || exists.length === 0) {
          newCode = candidate;
          break;
        }
      }

      if (!newCode) return;

      const { error: updateErr } = await supabase
        .from("customer")
        .update({ customer_id: newCode })
        .eq("id", user.id);

      if (updateErr) {
        await logErrorToServer({ error: updateErr, tag: "HomeScreen:updateCustomerCode" });
        return;
      }

      setCustomerCode(newCode);
    } catch (error) {
      await logErrorToServer({ error, tag: "HomeScreen:loadCustomerMetaException" });
    } finally {
      setLoadingPoints(false);
      setLoadingCustomerCode(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadCustomerMeta();
  }, [loadCustomerMeta]);

  const handleTutorialComplete = async (): Promise<void> => {
    setShowTutorial(false);
    try {
      await AsyncStorage.setItem("mycoach_tutorial_seen_v1", "true");
    } catch {
      // non-blocking
    }
  };

  const handleOpenTNC = (type: TncType): void => {
    setTncType(type);
    setShowTNC(true);
  };

  const onRefresh = useCallback(async (): Promise<void> => {
    setRefreshing(true);
    try {
      await Promise.all([
        loadCustomerMeta(),
        reloadPackages(),
        reloadCategories(),
        reloadTrainers(),
      ]);
    } finally {
      setRefreshing(false);
    }
  }, [loadCustomerMeta, reloadCategories, reloadPackages, reloadTrainers]);

  const handleSearchSubmit = (): void => {
    const q = search.trim();
    router.push({
      pathname: "/customer/trainer",
      params: q ? { search: q } : {},
    });
  };

  const handleSelectCategory = (catId: string, catName: string): void => {
    setSelectedCategory((prev) => (prev === catId ? null : catId));
    if (catName.toLowerCase().includes("gym")) {
      router.push("/customer/gym" as any);
      return;
    }
    router.push({
      pathname: "/customer/location-picker",
      params: {
        categoryId: catId,
        category: catName,
      },
    });
  };

  const openPackageSessions = (): void => {
    router.push({ pathname: "/customer/package-sessions", params: {} } as any);
  };

  const quickActions: QuickAction[] = useMemo(
    () => [
      {
        id: "gym",
        title: "Jadwal",
        caption: "Latihan & kesehatan",
        icon: BoltIcon,
        accent: palette.gold,
        onPress: () => router.push("/customer/gym" as any),
      },
      {
        id: "trainer",
        title: "Cari Trainer",
        caption: "Sesuai lokasi",
        icon: MagnifyingGlassIcon,
        accent: palette.blue,
        onPress: () => router.push("/customer/trainer" as any),
      },
      {
        id: "activity",
        title: "Aktivitas",
        caption: "Riwayat sesi",
        icon: ClipboardDocumentListIcon,
        accent: palette.teal,
        onPress: () => router.push("/customer/activity" as any),
      },
      {
        id: "location",
        title: "Lokasi",
        caption: "Titik latihan",
        icon: MapPinIcon,
        accent: palette.coral,
        onPress: () => router.push("/customer/location-picker" as any),
      },
    ],
    [palette.blue, palette.coral, palette.gold, palette.teal],
  );

  const categoryCardWidth = compact ? width * 0.56 : width * 0.46;
  const libraryCardWidth = compact ? width * 0.68 : width * 0.52;

  return (
    <LinearGradient
      colors={colors.gradient}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ flex: 1 }}
    >
      <SafeAreaView edges={["top"]} style={{ flex: 1 }}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: space.page,
            paddingBottom: hp("14%"),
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
          <Animated.View
            entering={FadeInDown.delay(40).duration(520)}
            style={{
              paddingTop: hp("0.8%"),
              paddingBottom: hp("1.4%"),
              flexDirection: "row",
              alignItems: "center",
              gap: wp("3%"),
            }}
          >
            <CopilotStep
              text="Profil dibuat ringkas agar tidak memakan ruang. Tekan area ini untuk melihat preview profil, ID customer, dan identitas akun."
              order={1}
              name="home-compact-profile"
            >
              <WalkthroughableTouchable
                onPress={() => router.push("/customer/profile-preview")}
                activeOpacity={0.9}
                style={{
                  flex: 1,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: wp("2.7%"),
                }}
              >
                <Image
                  source={{ uri: avatarUri }}
                  style={{
                    width: wp("12%"),
                    height: wp("12%"),
                    maxWidth: 54,
                    maxHeight: 54,
                    borderRadius: wp("6%"),
                    backgroundColor: palette.surfaceAlt,
                    borderWidth: 1,
                    borderColor: `${palette.gold}88`,
                  }}
                />
                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      color: palette.subtext,
                      fontSize: fs.tiny,
                      fontWeight: "900",
                      textTransform: "uppercase",
                    }}
                    numberOfLines={1}
                  >
                    Welcome back
                  </Text>
                  <Text
                    style={{
                      color: palette.text,
                      fontSize: fs.title,
                      fontWeight: "900",
                    }}
                    numberOfLines={1}
                  >
                    {firstName}
                  </Text>
                </View>
              </WalkthroughableTouchable>
            </CopilotStep>

            <TouchableOpacity
              onPress={() => router.push("/customer/message/CustomerChatList")}
              activeOpacity={0.86}
              style={{
                width: wp("10.5%"),
                height: wp("10.5%"),
                maxWidth: 46,
                maxHeight: 46,
                borderRadius: wp("5.5%"),
                backgroundColor: palette.iconSurface,
                borderWidth: 1,
                borderColor: palette.border,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <ChatBubbleLeftRightIcon size={wp("5%")} color={palette.gold} />
              {unreadCount > 0 ? (
                <View
                  style={{
                    position: "absolute",
                    top: hp("0.6%"),
                    right: wp("1.3%"),
                    minWidth: wp("4%"),
                    height: wp("4%"),
                    borderRadius: wp("2%"),
                    backgroundColor: palette.gold,
                    alignItems: "center",
                    justifyContent: "center",
                    paddingHorizontal: wp("0.8%"),
                  }}
                >
                  <Text
                    style={{
                      color: "#000000",
                      fontWeight: "900",
                      fontSize: fs.tiny,
                    }}
                  >
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </Text>
                </View>
              ) : null}
            </TouchableOpacity>

            <CopilotStep
              text="Gunakan tombol panduan kapan saja. Copilot akan menyorot area penting dari pencarian, paket, kategori, hingga navigasi bawah."
              order={2}
              name="home-smart-guide"
            >
              <WalkthroughableTouchable
                onPress={() => start()}
                activeOpacity={0.88}
                style={{
                  width: wp("10.5%"),
                  height: wp("10.5%"),
                  maxWidth: 46,
                  maxHeight: 46,
                  borderRadius: wp("5.5%"),
                  backgroundColor: palette.gold,
                  alignItems: "center",
                  justifyContent: "center",
                  shadowColor: palette.gold,
                  shadowOpacity: 0.28,
                  shadowRadius: 8,
                  elevation: 4,
                }}
              >
                <LightBulbIcon size={wp("5.2%")} color="#000000" />
              </WalkthroughableTouchable>
            </CopilotStep>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(90).duration(560)}>
            <LinearGradient
              colors={palette.isLight ? ["#FFFFFF", "#F8FAFC", "#EFF6FF"] : ["#07111F", "#111827", "#0F172A"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                borderRadius: wp("5.2%"),
                overflow: "hidden",
                minHeight: hp(compact ? "25%" : "23%"),
                borderWidth: 1,
                borderColor: palette.isLight ? `${palette.blue}18` : "rgba(255,255,255,0.08)",
              }}
            >
              <Image
                source={{ uri: HERO_IMAGE }}
                style={{
                  position: "absolute",
                  right: 0,
                  top: 0,
                  bottom: 0,
                  width: "54%",
                  height: "100%",
                  opacity: palette.isLight ? 0.12 : 0.22,
                }}
                resizeMode="cover"
              />
              <LinearGradient
                colors={
                  palette.isLight
                    ? ["rgba(255,255,255,0.88)", "rgba(255,255,255,0.98)"]
                    : ["rgba(7,17,31,0.34)", "rgba(7,17,31,0.94)"]
                }
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={{
                  padding: space.lg,
                  minHeight: hp(compact ? "25%" : "23%"),
                  justifyContent: "space-between",
                }}
              >
                <View>
                  <View
                    style={{
                      alignSelf: "flex-start",
                      flexDirection: "row",
                      alignItems: "center",
                      gap: wp("1.5%"),
                      borderRadius: wp("7%"),
                      paddingHorizontal: wp("3%"),
                      paddingVertical: hp("0.55%"),
                      backgroundColor: palette.isLight ? `${palette.gold}18` : "rgba(0,0,0,0.22)",
                      borderWidth: 1,
                      borderColor: palette.isLight ? `${palette.gold}38` : `${palette.blue}55`,
                    }}
                  >
                    <SparklesIcon size={wp("3.8%")} color={palette.gold} />
                    <Text
                      style={{
                        color: palette.isLight ? palette.text : "#FFFFFF",
                        fontSize: fs.tiny,
                        fontWeight: "900",
                      }}
                    >
                      MULAI DARI SINI
                    </Text>
                  </View>
                  <Text
                    style={{
                      color: palette.isLight ? palette.text : "#FFFFFF",
                      fontSize: fs.hero,
                      lineHeight: fs.hero + hp("0.8%"),
                      fontWeight: "900",
                      marginTop: hp("1.2%"),
                      maxWidth: "86%",
                    }}
                  >
                    Pilih latihan dengan mudah.
                  </Text>
                  <Text
                    style={{
                      color: palette.isLight ? palette.subtext : "rgba(255,255,255,0.78)",
                      fontSize: fs.body,
                      lineHeight: fs.body + hp("0.9%"),
                      marginTop: hp("0.7%"),
                      maxWidth: "86%",
                    }}
                  >
                    Buka jadwal, lihat paket, atau cari trainer dari satu halaman.
                  </Text>
                </View>

                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: wp("2.2%"), marginTop: hp("2%") }}>
                  <TouchableOpacity
                    onPress={() => router.push("/customer/gym" as any)}
                    activeOpacity={0.88}
                    style={{
                      backgroundColor: palette.gold,
                      borderRadius: wp("7%"),
                      paddingHorizontal: wp("4.4%"),
                      paddingVertical: hp("1.15%"),
                      flexDirection: "row",
                      alignItems: "center",
                      gap: wp("1.5%"),
                    }}
                  >
                    <BoltIcon size={wp("4%")} color="#000000" />
                    <Text style={{ color: "#000000", fontWeight: "900", fontSize: fs.small }}>
                      Buka Jadwal
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={openPackageSessions}
                    activeOpacity={0.88}
                    style={{
                      backgroundColor: palette.isLight ? "#FFFFFF" : `${palette.blue}24`,
                      borderWidth: 1,
                      borderColor: `${palette.blue}45`,
                      borderRadius: wp("7%"),
                      paddingHorizontal: wp("4.4%"),
                      paddingVertical: hp("1.15%"),
                      flexDirection: "row",
                      alignItems: "center",
                      gap: wp("1.5%"),
                    }}
                  >
                    <GiftIcon size={wp("4%")} color={palette.blue} />
                    <Text style={{ color: palette.isLight ? palette.blue : "#FFFFFF", fontWeight: "900", fontSize: fs.small }}>
                      Lihat Paket
                    </Text>
                  </TouchableOpacity>
                </View>
              </LinearGradient>
            </LinearGradient>
          </Animated.View>

          <CopilotStep
            text="Command center ini untuk mencari trainer langsung. Tulis nama atau kategori, lalu tekan ikon pencarian untuk masuk ke daftar trainer."
            order={3}
            name="home-command-search"
          >
            <WalkthroughableView
              style={{
                marginTop: hp("1.8%"),
                borderRadius: wp("4.2%"),
                borderWidth: 1,
                borderColor: palette.border,
                backgroundColor: palette.input,
                paddingHorizontal: wp("3.3%"),
                paddingVertical: hp("1.2%"),
                flexDirection: "row",
                alignItems: "center",
                gap: wp("2.2%"),
              }}
            >
              <MagnifyingGlassIcon size={wp("4.7%")} color={palette.blue} />
              <TextInput
                value={search}
                onChangeText={setSearch}
                onSubmitEditing={handleSearchSubmit}
                placeholder="Cari trainer atau jenis latihan"
                placeholderTextColor={palette.placeholder}
                returnKeyType="search"
                autoCapitalize="none"
                style={{
                  flex: 1,
                  color: palette.text,
                  fontSize: fs.body,
                  paddingVertical: 0,
                }}
              />
              <TouchableOpacity
                onPress={handleSearchSubmit}
                activeOpacity={0.84}
                style={{
                  width: wp("9%"),
                  height: wp("9%"),
                  maxWidth: 40,
                  maxHeight: 40,
                  borderRadius: wp("4.5%"),
                  backgroundColor: palette.blue,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <ArrowRightIcon size={wp("4.5%")} color="#000000" />
              </TouchableOpacity>
            </WalkthroughableView>
          </CopilotStep>

          <CopilotStep
            text="Ringkasan ini membantu mengambil keputusan cepat: poin reward, sisa paket sesi, ID customer, dan status chat terbaru."
            order={4}
            name="home-live-metrics"
          >
            <WalkthroughableView
              style={{
                flexDirection: "row",
                gap: wp("2.4%"),
                marginTop: hp("1.6%"),
              }}
            >
              <MiniMetric
                label="Poin"
                value={points}
                icon={GiftIcon}
                accent={palette.gold}
                palette={palette}
                fs={fs}
                loading={loadingPoints}
                onPress={() => router.push("/customer/point")}
              />
              <MiniMetric
                label="Sisa Sesi"
                value={totalSessions}
                icon={CalendarDaysIcon}
                accent={palette.blue}
                palette={palette}
                fs={fs}
                loading={loadingPackages}
                onPress={openPackageSessions}
              />
              {!compact ? (
                <MiniMetric
                  label="ID Saya"
                  value={customerCode || "-"}
                  icon={ShieldCheckIcon}
                  accent={palette.teal}
                  palette={palette}
                  fs={fs}
                  loading={loadingCustomerCode}
                  onPress={() => router.push("/customer/profile-preview")}
                />
              ) : null}
            </WalkthroughableView>
          </CopilotStep>

          {compact ? (
            <View style={{ marginTop: hp("1.1%") }}>
              <MiniMetric
                label="ID Saya"
                value={customerCode || "-"}
                icon={ShieldCheckIcon}
                accent={palette.teal}
                palette={palette}
                fs={fs}
                loading={loadingCustomerCode}
                onPress={() => router.push("/customer/profile-preview")}
              />
            </View>
          ) : null}

          <CopilotStep
            text="Aksi cepat disusun untuk alur paling sering: buka Gym Hub, cari trainer, cek aktivitas, dan atur lokasi latihan."
            order={5}
            name="home-action-grid"
          >
            <WalkthroughableView
              style={{
                marginTop: hp("2.4%"),
              }}
            >
              {hasActiveGymSession && (
                <TouchableOpacity
                  onPress={() => router.push("/customer/gym" as any)}
                  activeOpacity={0.88}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: wp("2.5%"),
                    backgroundColor: `${palette.gold}16`,
                    borderWidth: 1,
                    borderColor: `${palette.gold}45`,
                    borderRadius: wp("4%"),
                    padding: wp("3.5%"),
                    marginBottom: hp("1.5%"),
                  }}
                >
                  <BoltIcon color={palette.gold} size={wp("4.5%")} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: palette.gold, fontWeight: "800", fontSize: fs.small }}>
                      Ada aktivitas gym aktif
                    </Text>
                    <Text style={{ color: palette.subtext, fontSize: fs.tiny }}>
                      Tap untuk lihat Gym Hub
                    </Text>
                  </View>
                  <ChevronRightIcon color={palette.gold} size={wp("4%")} />
                </TouchableOpacity>
              )}

              <SectionHeader
                title="Menu Cepat"
                subtitle="Pilih satu tindakan utama."
                palette={palette}
                fs={fs}
                accent={palette.blue}
              />
              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  rowGap: hp("1.1%"),
                }}
              >
                {quickActions.map((action) => (
                  <QuickActionTile
                    key={action.id}
                    action={action}
                    palette={palette}
                    fs={fs}
                    compact={compact}
                  />
                ))}
              </View>
            </WalkthroughableView>
          </CopilotStep>

          <View style={{ marginTop: hp("2.8%") }}>
            <SectionHeader
              title="Jenis Latihan"
              subtitle="Pilih kategori latihan yang diinginkan."
              palette={palette}
              fs={fs}
              accent={palette.teal}
            />

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: wp("2%"), paddingBottom: hp("1%") }}
            >
              {loadingCategories ? (
                <View style={{ flexDirection: "row", gap: wp("2%") }}>
                  {[0, 1, 2].map((item) => (
                    <SkeletonLoader key={item} width={wp("24%")} height={hp("4.4%")} borderRadius={99} />
                  ))}
                </View>
              ) : (
                groups.map((group, index) => {
                  const selected = activeGroup?.id === group.id;
                  const accent = accentCycle[index % accentCycle.length];
                  return (
                    <TouchableOpacity
                      key={group.id}
                      onPress={() => {
                        setSelectedMainCategory(group.id);
                        setSelectedCategory(null);
                      }}
                      activeOpacity={0.86}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: wp("1.4%"),
                        borderRadius: wp("7%"),
                        borderWidth: 1,
                        borderColor: selected ? palette.gold : palette.border,
                        backgroundColor: selected ? `${palette.gold}22` : palette.surface,
                        paddingHorizontal: wp("3.8%"),
                        paddingVertical: hp("1%"),
                      }}
                    >
                      <AdjustmentsHorizontalIcon
                        size={wp("3.8%")}
                        color={selected ? palette.gold : accent}
                      />
                      <Text
                        style={{
                          color: palette.text,
                          fontSize: fs.small,
                          fontWeight: "900",
                        }}
                        numberOfLines={1}
                      >
                        {group.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>

            {loadingCategories ? (
              <View style={{ paddingVertical: hp("2%"), alignItems: "center" }}>
                <ActivityIndicator color={palette.gold} />
              </View>
            ) : featuredCategories.length ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {featuredCategories.map((cat, index) => (
                  <View key={cat.id} style={{ marginRight: wp("3%") }}>
                    <CategoryCard
                      item={cat}
                      selected={selectedCategory === cat.id}
                      palette={palette}
                      fs={fs}
                      width={categoryCardWidth}
                      accent={accentCycle[index % accentCycle.length]}
                      onPress={() => handleSelectCategory(cat.id, cat.name)}
                    />
                  </View>
                ))}
              </ScrollView>
            ) : (
              <View
                style={{
                  borderRadius: wp("4%"),
                  borderWidth: 1,
                  borderColor: palette.border,
                  backgroundColor: palette.surface,
                  padding: space.lg,
                  alignItems: "center",
                }}
              >
                <Text style={{ color: palette.subtext, fontSize: fs.small }}>
                  Belum ada kategori pada grup ini.
                </Text>
              </View>
            )}
          </View>

          <View style={{ marginTop: hp("2.8%") }}>
            <SectionHeader
              title="Trainer Rekomendasi"
              subtitle="Pilihan terbaik minggu ini."
              actionLabel="Lihat"
              onAction={() =>
                bestCoachOfWeek
                  ? router.push({
                      pathname: "/customer/trainer",
                      params: { search: bestCoachOfWeek.name },
                    })
                  : router.push("/customer/trainer" as any)
              }
              palette={palette}
              fs={fs}
              accent={palette.coral}
            />

            {loadingTrainers ? (
              <SkeletonLoader width="100%" height={hp("13%")} borderRadius={wp("4%")} />
            ) : bestCoachOfWeek ? (
              <TouchableOpacity
                activeOpacity={0.9}
                onPress={() =>
                  router.push({
                    pathname: "/customer/trainer/detail",
                    params: { id: bestCoachOfWeek.id },
                  })
                }
                style={{
                  borderRadius: wp("4.5%"),
                  borderWidth: 1,
                  borderColor: palette.border,
                  backgroundColor: palette.surface,
                  padding: space.md,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: wp("3.2%"),
                }}
              >
                <Image
                  source={{
                    uri:
                      bestCoachOfWeek.avatar_url ||
                      `https://ui-avatars.com/api/?name=${encodeURIComponent(
                        bestCoachOfWeek.name,
                      )}`,
                  }}
                  style={{
                    width: wp("18%"),
                    height: wp("18%"),
                    maxWidth: 78,
                    maxHeight: 78,
                    borderRadius: wp("4%"),
                    backgroundColor: palette.surfaceAlt,
                  }}
                />
                <View style={{ flex: 1 }}>
                  <View
                    style={{
                      alignSelf: "flex-start",
                      flexDirection: "row",
                      alignItems: "center",
                      gap: wp("1.1%"),
                      backgroundColor: `${palette.coral}16`,
                      borderRadius: wp("5%"),
                      paddingHorizontal: wp("2.2%"),
                      paddingVertical: hp("0.35%"),
                      borderWidth: 1,
                      borderColor: `${palette.coral}35`,
                    }}
                  >
                    <StarIcon size={wp("3.2%")} color={palette.coral} />
                    <Text
                      style={{ color: palette.coral, fontSize: fs.tiny, fontWeight: "900" }}
                    >
                      {bestCoachOfWeek.rating.toFixed(1)}
                    </Text>
                  </View>
                  <Text
                    style={{
                      color: palette.text,
                      fontSize: fs.body,
                      fontWeight: "900",
                      marginTop: hp("0.7%"),
                    }}
                    numberOfLines={1}
                  >
                    {bestCoachOfWeek.name}
                  </Text>
                  <Text
                    style={{
                      color: palette.subtext,
                      fontSize: fs.small,
                      lineHeight: fs.small + hp("0.7%"),
                      marginTop: hp("0.35%"),
                    }}
                    numberOfLines={2}
                  >
                    {bestCoachOfWeek.total_approved_services} layanan verified .
                    Mulai {formatRupiahCompact(bestCoachOfWeek.min_price)}
                  </Text>
                </View>
                <View
                  style={{
                    width: wp("9%"),
                    height: wp("9%"),
                    maxWidth: 40,
                    maxHeight: 40,
                    borderRadius: wp("4.5%"),
                    backgroundColor: palette.gold,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <ChevronRightIcon size={wp("4.4%")} color="#000000" />
                </View>
              </TouchableOpacity>
            ) : (
              <View
                style={{
                  borderRadius: wp("4%"),
                  borderWidth: 1,
                  borderColor: palette.border,
                  backgroundColor: palette.surface,
                  padding: space.lg,
                  alignItems: "center",
                }}
              >
                <UserCircleIcon size={wp("9%")} color={palette.muted} />
                <Text
                  style={{
                    color: palette.subtext,
                    fontSize: fs.small,
                    marginTop: hp("1%"),
                    textAlign: "center",
                  }}
                >
                  Coach pilihan minggu ini belum tersedia.
                </Text>
              </View>
            )}
          </View>

          {activePackages.length > 0 ? (
            <View style={{ marginTop: hp("2.8%") }}>
              <SectionHeader
                title="Paket Saya"
                subtitle="Sisa paket yang bisa digunakan."
                actionLabel="Kelola"
                onAction={openPackageSessions}
                palette={palette}
                fs={fs}
                accent={palette.gold}
              />
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {activePackages.slice(0, 5).map((pkg, index) => {
                  const accent = accentCycle[index % accentCycle.length];
                  return (
                    <TouchableOpacity
                      key={pkg.id}
                      onPress={openPackageSessions}
                      activeOpacity={0.9}
                      style={{
                        width: compact ? width * 0.7 : width * 0.5,
                        marginRight: wp("3%"),
                        borderRadius: wp("4%"),
                        borderWidth: 1,
                        borderColor: palette.border,
                        backgroundColor: palette.surface,
                        padding: space.md,
                      }}
                    >
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: wp("2.4%"),
                        }}
                      >
                        {pkg.coach.avatar_url ? (
                          <Image
                            source={{ uri: pkg.coach.avatar_url }}
                            style={{
                              width: wp("11%"),
                              height: wp("11%"),
                              maxWidth: 48,
                              maxHeight: 48,
                              borderRadius: wp("5.5%"),
                              backgroundColor: palette.surfaceAlt,
                            }}
                          />
                        ) : (
                          <View
                            style={{
                              width: wp("11%"),
                              height: wp("11%"),
                              maxWidth: 48,
                              maxHeight: 48,
                              borderRadius: wp("5.5%"),
                              backgroundColor: `${accent}16`,
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            <Text style={{ color: accent, fontSize: fs.small, fontWeight: "900" }}>
                              {getInitials(pkg.coach.name)}
                            </Text>
                          </View>
                        )}
                        <View style={{ flex: 1 }}>
                          <Text
                            style={{ color: palette.text, fontSize: fs.body, fontWeight: "900" }}
                            numberOfLines={1}
                          >
                            {pkg.training_name}
                          </Text>
                          <Text
                            style={{ color: palette.subtext, fontSize: fs.tiny, marginTop: hp("0.25%") }}
                            numberOfLines={1}
                          >
                            {pkg.coach.name} . {pkg.booking_type}
                          </Text>
                        </View>
                      </View>
                      <View
                        style={{
                          height: hp("0.7%"),
                          borderRadius: hp("0.4%"),
                          backgroundColor: palette.isLight
                            ? "rgba(15,23,42,0.08)"
                            : "rgba(255,255,255,0.08)",
                          marginTop: hp("1.4%"),
                          overflow: "hidden",
                        }}
                      >
                        <View
                          style={{
                            height: "100%",
                            width: `${clamp((pkg.remaining / Math.max(pkg.sessions, 1)) * 100, 8, 100)}%`,
                            backgroundColor: accent,
                          }}
                        />
                      </View>
                      <Text
                        style={{
                          color: accent,
                          fontSize: fs.small,
                          fontWeight: "900",
                          marginTop: hp("0.8%"),
                        }}
                      >
                        {pkg.remaining}/{pkg.sessions} sesi tersisa
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}

          <View style={{ marginTop: hp("2.8%") }}>
            <SectionHeader
              title="Video Latihan"
              subtitle="Video sederhana untuk latihan mandiri."
              actionLabel="Preview"
              onAction={() => setShowComingSoon(true)}
              palette={palette}
              fs={fs}
              accent={palette.teal}
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {TRAINING_LIBRARY.map((item, index) => (
                <LockedLibraryCard
                  key={item.id}
                  item={item}
                  width={libraryCardWidth}
                  palette={palette}
                  fs={fs}
                  accent={accentCycle[index % accentCycle.length]}
                  onPress={() => setShowComingSoon(true)}
                />
              ))}
            </ScrollView>
          </View>

          <SupportSection onOpenTNC={handleOpenTNC} />
        </ScrollView>

        <View
          pointerEvents="box-none"
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: hp("0.2%"),
          }}
        >
          <Navbar />
        </View>

        {showTutorial ? <TutorialOverlay onComplete={handleTutorialComplete} /> : null}

        <TNCModal visible={showTNC} type={tncType} onClose={() => setShowTNC(false)} />

        <ComingSoonModal
          visible={showComingSoon}
          palette={palette}
          fs={fs}
          onClose={() => setShowComingSoon(false)}
        />
      </SafeAreaView>
    </LinearGradient>
  );
}
