// app/customer/package-sessions/index.tsx — Figma_Customer/Home/Package Sessions.png
import React, { useMemo, useState } from "react";
import { View, Text, ScrollView, TouchableOpacity, RefreshControl, Modal, Image } from "react-native";
import { router } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";

import HeaderActions, { useHeaderContentTop } from "@ui/BackChatHeader";
import { CategoryLoader } from "@ui/CategoryLoader";
import { useCustomerPackageSessionsRealtime, type PackageSessionVM } from "@hooks/customer/useCustomerPackageSessionsRealtime";
import { useBookingsRealtime } from "@hooks/useBookingsRealtime";
import { TAB_BAR_SPACER_HEIGHT } from "@ui/AppTabBar";
import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import { heightPercentageToDP as hp } from "react-native-responsive-screen";
import { CategoryIcon, getCategoryAccent } from "@lib/icons/categoryIcon";
import { svgIcon } from "@lib/icons";
import PackageSessionSvg from "@icons/package-session.svg";
import ChevronDownSvg from "@icons/chevron-down.svg";
import UserSvg from "@icons/user.svg";

const PackageSessionIcon = svgIcon(PackageSessionSvg);
const ChevronDownIcon = svgIcon(ChevronDownSvg);
const UserIcon = svgIcon(UserSvg);

const H_PAD = cw(4.3);
const TYPE_FILTERS = ["All Types", "Single", "Couple"] as const;
type TypeFilter = (typeof TYPE_FILTERS)[number];

function formatNextSession(date?: string | null, time?: string | null): string {
  if (!date) return "-";
  const [y, m, d] = date.split("-").map(Number);
  if (!y || !m || !d) return "-";
  const dt = new Date(y, m - 1, d);
  const label = dt.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  return time ? `${label} ${String(time).slice(0, 5).replace(":", ".")}` : label;
}

/** Bar progres bersegmen — 1 segmen per sesi, terpakai = warna kategori. */
function SessionProgress({ used, total, color }: { used: number; total: number; color: string }) {
  const segments = Math.max(total, 1);
  return (
    <View style={{ flexDirection: "row", gap: cw(1.6), marginTop: cw(1.8) }}>
      {Array.from({ length: segments }).map((_, i) => (
        <View
          key={i}
          style={{
            flex: 1,
            height: 3,
            borderRadius: 2,
            backgroundColor: i < used ? color : C.border,
          }}
        />
      ))}
    </View>
  );
}

export default function PackageSessionsScreen() {
  const headerTop = useHeaderContentTop();
  const { packages: items, loading, reload } = useCustomerPackageSessionsRealtime();
  const { upcoming } = useBookingsRealtime();

  const [filter, setFilter] = useState<TypeFilter>("All Types");
  const [filterOpen, setFilterOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Hook bisa mengembalikan undefined sesaat saat hot-reload / bundle lama,
  // jadi list selalu dinormalkan sebelum dipakai.
  const packageList = useMemo<PackageSessionVM[]>(() => (Array.isArray(items) ? items : []), [items]);

  const totalRemaining = useMemo(
    () => packageList.reduce((sum, p) => sum + Number(p.remaining ?? 0), 0),
    [packageList]
  );

  const filtered = useMemo(() => {
    if (filter === "All Types") return packageList;
    return packageList.filter((p) => p.booking_type === filter.toLowerCase());
  }, [packageList, filter]);

  /** Sesi terdekat per (trainer, kategori) dari booking yang akan datang. */
  const nextSessionByKey = useMemo(() => {
    const map = new Map<string, { date: string; time: string }>();
    (upcoming ?? []).forEach((b: any) => {
      const key = `${b.trainer_id}|${b.service_category_id ?? ""}`;
      const sessions: any[] = Array.isArray(b.sessions) ? b.sessions : [];
      sessions
        .filter((s) => s?.date)
        .forEach((s) => {
          const prev = map.get(key);
          const candidate = { date: String(s.date), time: String(s.time ?? "") };
          if (!prev || `${candidate.date}${candidate.time}` < `${prev.date}${prev.time}`) {
            map.set(key, candidate);
          }
        });
    });
    return map;
  }, [upcoming]);

  const onRefresh = async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  };

  const openBooking = async (item: PackageSessionVM) => {
    await AsyncStorage.removeItem("booking_members");
    if (item.booking_type === "couple") {
      router.push({
        pathname: "/customer/booking/invite-members",
        params: { mode: "couple", coachId: item.coach.id, packageId: item.id },
      });
      return;
    }
    router.push({
      pathname: "/customer/booking",
      params: { coachId: item.coach.id, packageId: item.id, mode: "single" },
    });
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <HeaderActions
        backTo="/customer"
        title="Package Sessions"
        forceDark
        onPressChat={() => router.push("/customer/message/CustomerChatList")}
      />

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: H_PAD,
          paddingTop: headerTop,
          paddingBottom: TAB_BAR_SPACER_HEIGHT,
        }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} colors={[C.primary]} />
        }
      >
        <Text style={{ fontFamily: F.body, fontSize: cw(3.4), color: C.textSecondary, lineHeight: cw(5) }}>
          Choose package to start Bookings. Package only available for Single / Couple
        </Text>

        {/* KARTU RINGKASAN */}
        <View style={{ backgroundColor: C.surface, borderRadius: cw(3.2), padding: cw(4.2), marginTop: hp("1.6%") }}>
          <Text style={{ fontFamily: F.body, fontSize: cw(3.7), color: C.textPrimary }}>Package Sessions</Text>

          <View style={{ flexDirection: "row", alignItems: "center", marginTop: cw(3) }}>
            <PackageSessionIcon size={cw(9)} color={C.primary} />
            <Text
              style={{
                fontFamily: F.heading,
                fontSize: cw(10),
                color: C.textPrimary,
                marginLeft: cw(3),
                letterSpacing: 0.5,
              }}
            >
              {totalRemaining}
            </Text>
          </View>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => router.push("/customer/trainer?packageMode=1")}
            style={{
              alignSelf: "flex-end",
              backgroundColor: C.primary,
              borderRadius: cw(2.2),
              paddingHorizontal: cw(5),
              paddingVertical: cw(2.6),
              marginTop: cw(3.4),
            }}
          >
            <Text style={{ fontFamily: F.bodyMedium, fontSize: cw(3.8), color: C.bg }}>Buy Package</Text>
          </TouchableOpacity>
        </View>

        {/* FILTER TIPE */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => setFilterOpen(true)}
          style={{
            alignSelf: "flex-end",
            flexDirection: "row",
            alignItems: "center",
            gap: cw(2),
            backgroundColor: C.surface,
            borderRadius: cw(2.2),
            paddingHorizontal: cw(3.4),
            paddingVertical: cw(2.4),
            marginTop: hp("2%"),
            marginBottom: hp("1.6%"),
          }}
        >
          <Text style={{ fontFamily: F.body, fontSize: cw(3.5), color: C.textPrimary }}>{filter}</Text>
          <ChevronDownIcon size={cw(3.6)} color={C.textSecondary} />
        </TouchableOpacity>

        {loading && packageList.length === 0 ? (
          <View style={{ paddingVertical: hp("6%") }}>
            <CategoryLoader size={150} label="Memuat paket sesi…" />
          </View>
        ) : filtered.length === 0 ? (
          <View style={{ alignItems: "center", marginTop: hp("6%") }}>
            <Text style={{ fontFamily: F.body, fontSize: cw(3.5), color: C.textSecondary, textAlign: "center" }}>
              No package sessions yet.
            </Text>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => router.push("/customer/trainer?packageMode=1")}
              style={{
                borderWidth: 1,
                borderColor: C.primary,
                borderRadius: cw(2.6),
                paddingHorizontal: cw(5),
                paddingVertical: cw(3),
                marginTop: hp("2%"),
              }}
            >
              <Text style={{ fontFamily: F.bodyMedium, fontSize: cw(3.6), color: C.primary }}>Find Coach</Text>
            </TouchableOpacity>
          </View>
        ) : (
          filtered.map((item) => {
            const accent = getCategoryAccent(item.training_name);
            const used = Math.max(0, item.sessions - item.remaining);
            const next = nextSessionByKey.get(`${item.coach.id}|${item.service_category_id ?? ""}`);

            return (
              <TouchableOpacity
                key={item.id}
                activeOpacity={0.85}
                onPress={() => openBooking(item)}
                style={{
                  backgroundColor: C.surface,
                  borderRadius: cw(3.2),
                  padding: cw(3.6),
                  marginBottom: hp("1.4%"),
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <CategoryIcon name={item.training_name} size={cw(7.4)} />
                  <Text
                    numberOfLines={1}
                    style={{ flex: 1, fontFamily: F.bodyMedium, fontSize: cw(4), color: accent.main, marginLeft: cw(2.6) }}
                  >
                    {item.training_name}
                  </Text>
                  <Text style={{ fontFamily: F.body, fontSize: cw(3.2), color: C.textSecondary }}>
                    {item.booking_type === "couple" ? "Couple" : "Single"}
                  </Text>
                </View>

                <View style={{ flexDirection: "row", alignItems: "center", marginTop: cw(1.6), marginLeft: cw(10) }}>
                  {item.coach.avatar_url ? (
                    <Image
                      source={{ uri: item.coach.avatar_url }}
                      style={{ width: cw(4), height: cw(4), borderRadius: cw(2) }}
                    />
                  ) : (
                    <View
                      style={{
                        width: cw(4),
                        height: cw(4),
                        borderRadius: cw(2),
                        backgroundColor: C.surfaceAlt,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <UserIcon size={cw(2.6)} color={C.textSecondary} />
                    </View>
                  )}
                  <Text
                    numberOfLines={1}
                    style={{ fontFamily: F.body, fontSize: cw(3.2), color: C.textPrimary, marginLeft: cw(1.6) }}
                  >
                    {item.coach.name}
                  </Text>
                </View>

                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    marginTop: cw(1.6),
                    marginLeft: cw(10),
                  }}
                >
                  <Text style={{ fontFamily: F.body, fontSize: cw(3.4), color: C.textPrimary }}>Next Session</Text>
                  <Text style={{ fontFamily: F.body, fontSize: cw(3.2), color: C.textSecondary }}>
                    {formatNextSession(next?.date, next?.time)}
                  </Text>
                </View>

                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    marginTop: cw(3),
                  }}
                >
                  <Text style={{ fontFamily: F.body, fontSize: cw(3.3), color: C.textSecondary }}>Session</Text>
                  <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.5), color: C.textPrimary }}>
                    {used} / {item.sessions}
                  </Text>
                </View>
                <SessionProgress used={used} total={item.sessions} color={accent.main} />
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>

      {/* Pilihan filter tipe */}
      <Modal visible={filterOpen} transparent animationType="fade" onRequestClose={() => setFilterOpen(false)}>
        <TouchableOpacity
          style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "center", paddingHorizontal: cw(12) }}
          activeOpacity={1}
          onPress={() => setFilterOpen(false)}
        >
          <View style={{ backgroundColor: C.surface, borderRadius: cw(3.2), paddingVertical: cw(2) }}>
            {TYPE_FILTERS.map((option) => (
              <TouchableOpacity
                key={option}
                activeOpacity={0.8}
                onPress={() => {
                  setFilter(option);
                  setFilterOpen(false);
                }}
                style={{ paddingVertical: cw(3.4), paddingHorizontal: cw(4.4) }}
              >
                <Text
                  style={{
                    fontFamily: option === filter ? F.bodySemiBold : F.body,
                    fontSize: cw(3.7),
                    color: option === filter ? C.primary : C.textPrimary,
                  }}
                >
                  {option}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}
