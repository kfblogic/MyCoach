import React from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import { router, usePathname } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CopilotStep, walkthroughable } from "react-native-copilot";
import { View as RNView } from "react-native";

const WalkthroughableView = walkthroughable(RNView);

const GOLD = "#E8C75A";
const GOLD_LIGHT = "#F3D978";
const MUTED = "rgba(255,255,255,0.66)";
const DIM = "rgba(255,255,255,0.46)";
const LINE = "rgba(255,255,255,0.10)";
const GLASS_BACKGROUND = "rgba(20,19,17,0.54)";

export type SvgIcon = React.ComponentType<{
  width?: number | string;
  height?: number | string;
  color?: string;
  fill?: string;
}>;

export type AppNavItem = {
  key: string;
  label: string;
  route: string;
  icon: SvgIcon;
  stepText: string;
  stepOrder: number;
  stepName: string;
  match: (pathname: string) => boolean;
};

type AppNavbarProps = {
  items: AppNavItem[];
};

export function AppNavbar({
  items,
}: AppNavbarProps): React.ReactNode {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const bottomSpacing = insets.bottom > 0 ? insets.bottom : 10;

  return (
    <View
      pointerEvents="box-none"
      style={{
        width: "100%",
        paddingHorizontal: 20,
        paddingBottom: bottomSpacing,
        alignItems: "center",
      }}
    >
      <LinearGradient
        colors={
          [
            "rgba(255,255,255,0.14)",
            "rgba(232,199,90,0.04)",
            "rgba(255,255,255,0.04)",
            "rgba(0,0,0,0.22)",
          ] as const
        }
        locations={[0, 0.28, 0.62, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          width: "100%",
          maxWidth: 360,
          borderRadius: 999,
          padding: 1,
          shadowColor: "#000000",
          shadowOffset: { width: 0, height: 14 },
          shadowOpacity: 0.34,
          shadowRadius: 22,
          elevation: 10,
        }}
      >
        <BlurView
          intensity={62}
          tint="dark"
          style={{
            borderRadius: 999,
            backgroundColor: GLASS_BACKGROUND,
            borderWidth: 1,
            borderColor: LINE,
            paddingHorizontal: 4,
            paddingVertical: 4,
            overflow: "hidden",
          }}
        >
          <LinearGradient
            pointerEvents="none"
            colors={
              [
                "rgba(255,255,255,0.11)",
                "rgba(218,205,164,0.016)",
                "rgba(0,0,0,0.15)",
              ] as const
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

          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {items.map((item) => {
              const Icon = item.icon;
              const active = item.match(pathname);

              return (
                <CopilotStep
                  key={item.key}
                  text={item.stepText}
                  order={item.stepOrder}
                  name={item.stepName}
                >
<WalkthroughableView
  style={{
    flex: 1,
    minWidth: 0,
    alignItems: "stretch",
  }}
>
  <TouchableOpacity
    activeOpacity={0.82}
    onPress={() => router.push(item.route as any)}
    style={{
      width: "100%",
      height: 58,
      alignItems: "center",
      justifyContent: "center",
    }}
  >
    {active ? (
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          left: 4,
          right: 4,
          top: 4,
          bottom: 4,
          borderRadius: 999,
          backgroundColor: "rgba(255,255,255,0.075)",
        }}
      />
    ) : null}

    <View
      style={{
        width: 24,
        height: 24,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Icon
        width={21}
        height={21}
        color={active ? GOLD_LIGHT : MUTED}
      />
    </View>

    <View
      style={{
        height: 15,
        marginTop: 4,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text
        style={{
          color: active ? GOLD : DIM,
          fontSize: 9.8,
          fontWeight: active ? "600" : "400",
          lineHeight: 12,
          letterSpacing: -0.1,
          textAlign: "center",
        }}
        numberOfLines={1}
      >
        {item.label}
      </Text>
    </View>
  </TouchableOpacity>
</WalkthroughableView>
                </CopilotStep>
              );
            })}
          </View>
        </BlurView>
      </LinearGradient>
    </View>
  );
}