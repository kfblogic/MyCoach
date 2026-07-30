// app/customer/videos/index.tsx — Figma_Customer/Home/Videos.png
// Grid-nya dibangun sesuai Figma, tapi kontennya masih "Coming Soon": backend
// video (trainer_videos + komentar) belum dipromosikan. Supaya tetap bisa
// dicoba, tombol "Try Preview" membuka demo lokal yang sudah ada — pilih video
// dari galeri, tersimpan di device, bisa diputar ulang. Tidak ada upload.
import React, { useState } from "react";
import { Image, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { LockClosedIcon, PlayIcon } from "react-native-heroicons/solid";
import { MagnifyingGlassIcon } from "react-native-heroicons/outline";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import HeaderActions, { useHeaderContentTop } from "@ui/BackChatHeader";
import LocalVideoDemoModal from "@components/trainer/LocalVideoDemoModal";
import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import { TAB_BAR_SPACER_HEIGHT } from "@ui/AppTabBar";

const TEASERS = [
  require("../../../assets/auth/onboarding-1.jpg"),
  require("../../../assets/auth/onboarding-2.jpg"),
  require("../../../assets/auth/onboarding-3.jpg"),
  require("../../../assets/auth/hero-sign-in.jpg"),
];

export default function CustomerVideos() {
  const [demoOpen, setDemoOpen] = useState(false);
  const headerTop = useHeaderContentTop();

  return (
    <View style={{ flex: 1 }}>
      <HeaderActions backTo="back" title="Videos" hideChat />

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: wp("5%"),
          paddingTop: headerTop,
          paddingBottom: TAB_BAR_SPACER_HEIGHT,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={{
            backgroundColor: C.surface,
            borderRadius: cw(3),
            paddingHorizontal: cw(4),
            paddingVertical: cw(3.4),
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: hp("2%"),
            opacity: 0.6,
          }}
        >
          <Text style={{ fontFamily: F.body, fontSize: cw(3.4), color: C.placeholder }}>Search Videos</Text>
          <MagnifyingGlassIcon size={cw(4.6)} color={C.primary} />
        </View>

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => setDemoOpen(true)}
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: wp("2%"),
            borderWidth: 1,
            borderColor: C.primary,
            borderRadius: cw(3),
            paddingVertical: cw(3.4),
            marginBottom: hp("2.5%"),
          }}
        >
          <PlayIcon size={cw(4.4)} color={C.primary} />
          <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.5), color: C.primary }}>
            Try Preview
          </Text>
        </TouchableOpacity>

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: wp("3%") }}>
          {TEASERS.map((img, i) => (
            <View key={i} style={{ width: wp("43%") }}>
              <View
                style={{
                  width: "100%",
                  height: hp("14%"),
                  borderRadius: cw(3),
                  overflow: "hidden",
                  backgroundColor: C.surface,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Image
                  source={img}
                  style={{ position: "absolute", width: "100%", height: "100%", opacity: 0.25 }}
                  resizeMode="cover"
                />
                <LockClosedIcon size={cw(6)} color={C.primary} />
              </View>
              <Text
                style={{
                  fontFamily: F.bodySemiBold,
                  fontSize: cw(3.3),
                  color: C.textPrimary,
                  marginTop: cw(2),
                }}
              >
                Coming Soon
              </Text>
              <Text
                style={{
                  fontFamily: F.body,
                  fontSize: cw(2.9),
                  color: C.textSecondary,
                  marginTop: cw(0.8),
                  marginBottom: hp("2%"),
                }}
              >
                Coach videos are on the way.
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>

      <LocalVideoDemoModal visible={demoOpen} onClose={() => setDemoOpen(false)} />
    </View>
  );
}
