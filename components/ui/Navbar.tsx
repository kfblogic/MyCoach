import React from "react";
import { View, TouchableOpacity } from "react-native";
import {
  HomeIcon,
  EnvelopeIcon,
  ClipboardDocumentListIcon,
  UserIcon,
} from "react-native-heroicons/solid";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// ⬇ import copilot
import { CopilotStep, walkthroughable } from "react-native-copilot";
import { View as RNView } from "react-native";

const WalkthroughableView = walkthroughable(RNView);

export const Navbar = () => {
  const insets = useSafeAreaInsets();
  const hasSystemNavBar = insets.bottom === 0;

  return (
    <LinearGradient
      colors={["#F8D64E", "#C79A27"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{
        marginHorizontal: hasSystemNavBar ? 0 : 16,
        marginBottom: hasSystemNavBar ? 0 : insets.bottom || 12,
        borderRadius: hasSystemNavBar ? 0 : 9999,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 6,
        elevation: 8,
      }}
    >
      <View className="flex-row justify-around items-center py-4">

        {/* Step 1 — Home */}
        <CopilotStep
          text="Ini adalah halaman utama untuk melihat semua aktivitas."
          order={6}
          name="step-home"
        >
          <WalkthroughableView>
            <TouchableOpacity activeOpacity={0.8} onPress={() => router.push("/customer/")}>
              <HomeIcon size={28} color="white" />
            </TouchableOpacity>
          </WalkthroughableView>
        </CopilotStep>

        {/* Step 2 — Chat */}
        <CopilotStep
          text="Di sini kamu bisa chat dengan trainer."
          order={7}
          name="step-chat"
        >
          <WalkthroughableView>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => router.push("/customer/message/CustomerChatList")}
            >
              <EnvelopeIcon size={28} color="white" />
            </TouchableOpacity>
          </WalkthroughableView>
        </CopilotStep>

        {/* Step 3 — Riwayat Booking */}
        <CopilotStep
          text="Lihat riwayat latihan dan booking kamu di sini."
          order={8}
          name="step-history"
        >
          <WalkthroughableView>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => router.push("/customer/history/")}
            >
              <ClipboardDocumentListIcon size={28} color="white" />
            </TouchableOpacity>
          </WalkthroughableView>
        </CopilotStep>

        {/* Step 4 — Profile */}
        <CopilotStep
          text="Kelola data diri kamu dan pengaturan akun lewat profil."
          order={9}
          name="step-profile"
        >
          <WalkthroughableView>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => router.push("/customer/profile/")}
            >
              <UserIcon size={28} color="white" />
            </TouchableOpacity>
          </WalkthroughableView>
        </CopilotStep>

      </View>
    </LinearGradient>
  );
};
