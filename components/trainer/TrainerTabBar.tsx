// components/trainer/TrainerTabBar.tsx
import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { useRouter, usePathname } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  HomeIcon,
  ChatBubbleOvalLeftIcon,
  CalendarDaysIcon,
  ClipboardDocumentListIcon,
  UserIcon,
} from "react-native-heroicons/solid";
import { useTheme } from "@hooks/useTheme";
import { useTranslation } from "@lib/i18n/useTranslation";

const TABS = [
  { key: "home" as const, route: "/trainer", Icon: HomeIcon, match: (p: string) => p === "/trainer" },
  { key: "chat" as const, route: "/trainer/message/TrainerChatList", Icon: ChatBubbleOvalLeftIcon, match: (p: string) => p === "/trainer/message/TrainerChatList" },
  { key: "calendar" as const, route: "/trainer/calendar", Icon: CalendarDaysIcon, match: (p: string) => p === "/trainer/calendar" },
  { key: "bookings" as const, route: "/trainer/bookings", Icon: ClipboardDocumentListIcon, match: (p: string) => p === "/trainer/bookings" },
  { key: "account" as const, route: "/trainer/profile", Icon: UserIcon, match: (p: string) => p === "/trainer/profile" },
];

/**
 * Persistent bottom tab bar (Home/Chat/Calendar/Bookings/Profile) rendered
 * on top of the existing flat Stack — ponytail: a hand-rolled tab bar keyed
 * off `usePathname()` instead of migrating every trainer route into a nested
 * expo-router Tabs navigator, which would touch dozens of already-working
 * screens for the same visual result.
 */
export default function TrainerTabBar() {
  const router = useRouter();
  const pathname = usePathname();
  const { colors } = useTheme();
  const { t } = useTranslation();

  const isTabRoot = TABS.some((t) => t.match(pathname));
  if (!isTabRoot) return null;

  return (
    <SafeAreaView
      edges={["bottom"]}
      style={{ position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border }}
    >
      <View style={{ flexDirection: "row" }}>
        {TABS.map((tab) => {
          const active = tab.match(pathname);
          return (
            <TouchableOpacity
              key={tab.key}
              onPress={() => router.push(tab.route as any)}
              activeOpacity={0.8}
              style={{ flex: 1, alignItems: "center", paddingVertical: 10, gap: 3 }}
            >
              <tab.Icon size={22} color={active ? "#E7CA66" : colors.subtext} />
              <Text style={{ fontSize: 11, fontWeight: active ? "700" : "500", color: active ? "#E7CA66" : colors.subtext }}>
                {t("tabBar", tab.key)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

export const TAB_BAR_SPACER_HEIGHT = 150;
