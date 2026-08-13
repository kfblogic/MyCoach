import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { useRouter, usePathname } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import type { SvgProps } from "react-native-svg";
import { useTheme } from "@hooks/useTheme";
import { useTranslation } from "@lib/i18n/useTranslation";
import type { dict } from "@lib/i18n/dict";
import { cw } from "@lib/responsive";
import { useAppLocked } from "@components/security/AppLockGate";

export const TAB_BAR_SPACER_HEIGHT = 150;

/** Gold from the Figma style guide (Primary/Main). */
export const TAB_ACTIVE_COLOR = "#EFD36A";

export type AppTab = {
  /** Key into the `tabBar` i18n section. */
  key: keyof (typeof dict)["tabBar"];
  route: string;
  Icon: React.ComponentType<{ size?: number; color?: string } & Partial<SvgProps>>;
  match: (pathname: string) => boolean;
};

/**
 * Persistent bottom tab bar rendered on top of a flat Stack — a hand-rolled
 * bar keyed off `usePathname()` instead of migrating every route into a nested
 * expo-router Tabs navigator, which would touch dozens of working screens for
 * the same visual result.
 *
 * Shared by trainer (5 tabs) and customer (4 tabs); the tab list is the only
 * thing that differs, so it is a prop rather than a forked component.
 */
export default function AppTabBar({ tabs }: { tabs: AppTab[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const { colors } = useTheme();
  const { t } = useTranslation();

  // Layar kunci PIN adalah View absolut ber-zIndex/elevation 999, bukan <Modal>
  // (autofocus TextInput di dalam Modal sering diabaikan Android). Di perangkat,
  // bar ini tetap TERCETAK DI ATAS overlay itu — terverifikasi lewat screenshot
  // adb: label Home/Chat/Calendar/Bookings/Account terbaca penuh di atas layar
  // "INPUT YOUR PIN". Menebak-nebak urutan lapis Android tidak akan andal, jadi
  // bar-nya cukup tidak dirender selama terkunci.
  const locked = useAppLocked();

  const isTabRoot = tabs.some((tab) => tab.match(pathname));
  if (locked || !isTabRoot) return null;

  return (
    <SafeAreaView
      edges={["bottom"]}
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: colors.surface,
        borderTopWidth: 1,
        borderTopColor: colors.border,
      }}
    >
      <View style={{ flexDirection: "row" }}>
        {tabs.map((tab) => {
          const active = tab.match(pathname);
          const color = active ? TAB_ACTIVE_COLOR : colors.subtext;
          return (
            <TouchableOpacity
              key={tab.key}
              // dismissTo() pops back to the tab if it is already in the stack,
              // and otherwise REPLACES the current screen with it. Either way the
              // stack depth never grows. push()/navigate() both append a new
              // entry, so tabbing around used to pile up screens indefinitely.
              onPress={() => router.dismissTo(tab.route as never)}
              activeOpacity={0.8}
              style={{ flex: 1, alignItems: "center", paddingVertical: cw(2.5), gap: cw(0.8) }}
            >
              <tab.Icon size={cw(5.5)} color={color} />
              <Text
                numberOfLines={1}
                style={{ fontSize: cw(2.7), fontWeight: active ? "700" : "500", color }}
              >
                {t("tabBar", tab.key)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </SafeAreaView>
  );
}
