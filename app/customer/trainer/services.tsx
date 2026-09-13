// app/customer/trainer/services.tsx — Figma_Customer/Home/Services.png
import React, { useMemo, useState } from "react";
import { View, Text, TextInput, ScrollView, TouchableOpacity } from "react-native";
import { router, useLocalSearchParams } from "expo-router";

import HeaderActions, { useHeaderContentTop } from "@ui/BackChatHeader";
import { CategoryLoader } from "@ui/CategoryLoader";
import { showAppAlert } from "@components/ui/AppAlert";
import { useCoachProfile } from "@hooks/useCoachProfile";
import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import { heightPercentageToDP as hp } from "react-native-responsive-screen";
import { CategoryIcon, getCategoryAccent } from "@lib/icons/categoryIcon";
import { svgIcon } from "@lib/icons";
import SearchSvg from "@icons/search.svg";
import ClockSvg from "@icons/clock.svg";

const SearchIcon = svgIcon(SearchSvg);
const DurationIcon = svgIcon(ClockSvg);
const H_PAD = cw(4.3);

export default function CoachServices() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const headerTop = useHeaderContentTop();
  const { services, loading } = useCoachProfile(id);
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return services;
    return services.filter((s) => s.categoryName.toLowerCase().includes(q));
  }, [services, search]);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <HeaderActions backTo="back" title="Services" forceDark hideChat />

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: H_PAD, paddingTop: headerTop, paddingBottom: hp("6%") }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: C.surface,
            borderRadius: cw(3.2),
            paddingHorizontal: cw(4),
            marginBottom: hp("2%"),
          }}
        >
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search Service"
            placeholderTextColor={C.placeholder}
            style={{ flex: 1, fontFamily: F.body, fontSize: cw(3.6), color: C.textPrimary, paddingVertical: cw(3.2) }}
          />
          <SearchIcon size={cw(4.8)} color={C.primary} />
        </View>

        {loading && services.length === 0 ? (
          <View style={{ paddingVertical: hp("6%") }}>
            <CategoryLoader size={150} label="Memuat layanan…" />
          </View>
        ) : filtered.length === 0 ? (
          <Text style={{ fontFamily: F.body, fontSize: cw(3.4), color: C.textSecondary, textAlign: "center" }}>
            No service found.
          </Text>
        ) : (
          filtered.map((service) => {
            const accent = getCategoryAccent(service.categoryName);
            return (
              <TouchableOpacity
                key={service.id}
                activeOpacity={0.85}
                onPress={() => {
                  if (!service.isOpenNow) {
                    showAppAlert({
                      type: "info",
                      title: "Sedang Tidak Tersedia",
                      message: `Layanan ${service.categoryName} sedang di luar jam operasional trainer ini. Coba lagi nanti.`,
                    });
                    return;
                  }
                  router.push({
                    pathname: "/customer/booking",
                    params: {
                      coachId: String(id),
                      serviceCategoryId: service.categoryId ?? "",
                      serviceCategoryName: service.categoryName,
                      serviceDuration: String(service.durationMinutes),
                    },
                  });
                }}
                style={{
                  backgroundColor: C.surface,
                  borderRadius: cw(3.2),
                  padding: cw(3.6),
                  marginBottom: hp("1.4%"),
                  opacity: service.isOpenNow ? 1 : 0.5,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <CategoryIcon name={service.categoryName} size={cw(7.4)} />
                  <Text
                    numberOfLines={1}
                    style={{
                      flex: 1,
                      fontFamily: F.bodyMedium,
                      fontSize: cw(4),
                      color: accent.main,
                      marginLeft: cw(2.6),
                    }}
                  >
                    {service.categoryName}
                  </Text>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: cw(1.2),
                      backgroundColor: accent.surface,
                      borderRadius: cw(1.8),
                      paddingHorizontal: cw(2),
                      paddingVertical: cw(1),
                    }}
                  >
                    <DurationIcon size={cw(3.2)} color={accent.main} />
                    <Text style={{ fontFamily: F.body, fontSize: cw(2.8), color: accent.main }}>
                      {service.durationMinutes} m
                    </Text>
                  </View>
                </View>

                <Text style={{ fontFamily: F.body, fontSize: cw(4), color: C.textPrimary, marginTop: cw(2.2) }}>
                  Start from {service.price ? service.price.toLocaleString("id-ID") : "-"}
                </Text>

                {service.bookingTypes.length ? (
                  <Text style={{ fontFamily: F.body, fontSize: cw(3), color: C.textMuted, marginTop: cw(1) }}>
                    {service.bookingTypes.join(", ")}
                  </Text>
                ) : null}

                {!service.isOpenNow ? (
                  <Text style={{ fontFamily: F.bodyMedium, fontSize: cw(3), color: C.error, marginTop: cw(1) }}>
                    Tidak tersedia sekarang
                  </Text>
                ) : null}
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}
