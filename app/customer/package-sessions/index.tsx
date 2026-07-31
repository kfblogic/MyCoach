// package-sessions.tsx
import React, { JSX, useCallback, useMemo, useState } from "react";
import {
  View,
  Text,
  Image,
  FlatList,
  Pressable,
  Platform,
  useWindowDimensions,
  RefreshControl,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { ChevronRightIcon } from "react-native-heroicons/solid";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import HeaderActions from "@ui/BackChatHeader";

import { ActivityIndicator } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage"; 
import { useCustomerPackageSessionsRealtime, type PackageSessionVM } from "@hooks/customer/useCustomerPackageSessionsRealtime";

// palette
const ACCENT_1 = "#E7CA66";
const ACCENT_2 = "#C79B44";
const ACCENT_3 = "#B8860B";

type PackageSession = {
  id: string;
  sessions: number;
  remaining: number;
  coach: { id: string; name: string; avatar_url?: string | null };
  training_name: string;
  booking_type: "single" | "couple";
  bought_at?: string;
};


function safeDateLabel(iso?: string) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  try {
    return d.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
  } catch {
    return d.toLocaleDateString();
  }
}

function initials(name: string) {
  const s = String(name || "").trim();
  if (!s) return "U";
  const parts = s.split(/\s+/);
  if (parts.length === 1) return (parts[0][0] || "U").toUpperCase();
  return `${(parts[0][0] || "U").toUpperCase()}${(parts[1][0] || "U").toUpperCase()}`;
}

type FilterTab = "all" | "single" | "couple";

export default function PackageSessionsPage(): JSX.Element {
  const insets = useSafeAreaInsets();
  const { width: W, height: H } = useWindowDimensions();

  // data (ganti ke real data hook)
  const { packages, loading: loadingPackages, reload: reloadPackages } = useCustomerPackageSessionsRealtime();
  const [refreshing, setRefreshing] = useState(false);
  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await reloadPackages?.();
    } finally {
      setRefreshing(false);
    }
  };

  const [tab, setTab] = useState<FilterTab>("all");

  // layout responsif (hp / tablet)
  const MAX_W = 920;
  const pagePad = 16;
  const cardMaxW = Math.min(MAX_W, W - pagePad * 2);
  const cardH = Math.max(104, Math.min(156, Math.round(W * 0.24)));

  const visiblePackages = useMemo(() => {
  const base = packages.filter((p) => p.booking_type === "single" || p.booking_type === "couple");

  const filtered = tab === "all" ? base : base.filter((p) => p.booking_type === tab);

  const sorted = [...filtered].sort((a, b) => {
    const ad = a.bought_at ? new Date(a.bought_at).getTime() : 0;
    const bd = b.bought_at ? new Date(b.bought_at).getTime() : 0;
    return bd - ad;
  });

  return sorted;
}, [packages, tab]);


  const totalCount = useMemo(() => {
  const base = packages.filter((p) => p.booking_type === "single" || p.booking_type === "couple");
  return base.length;
}, [packages]);


  const handleOpenBooking = useCallback((pkg: PackageSessionVM ) => {
  (async () => {
    // ✅ bersihin anggota lama biar ga kebawa
    try { await AsyncStorage.removeItem("booking_members"); } catch {}

    // ✅ kalau couple, wajib invite member dulu
    if (pkg.booking_type === "couple") {
      router.push({
        pathname: "/customer/booking/invite-members",
        params: {
          packageId: pkg.id,
          coachId: pkg.coach.id,
          mode: "couple",
        },
      } as any);
      return;
    }

    // ✅ single langsung ke checkout booking (pakai paket)
    router.push({
      pathname: "/customer/booking",
      params: {
        packageId: pkg.id,
        coachId: pkg.coach.id,
        mode: "single",
      },
    } as any);
  })();
}, []);


  const Avatar = ({ name, url }: { name: string; url?: string }) => {
    if (url) {
      return (
        <Image
          source={{ uri: url }}
          style={{
            width: 52,
            height: 52,
            borderRadius: 18,
            backgroundColor: "#222",
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.08)",
          }}
        />
      );
    }

    return (
      <View
        style={{
          width: 52,
          height: 52,
          borderRadius: 18,
          backgroundColor: "rgba(255,255,255,0.06)",
          borderWidth: 1,
          borderColor: "rgba(255,255,255,0.08)",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Text style={{ color: "white", fontWeight: "800" }}>{initials(name)}</Text>
      </View>
    );
  };

  const TabButton = ({ id, label }: { id: FilterTab; label: string }) => {
    const active = tab === id;
    return (
      <Pressable
        onPress={() => setTab(id)}
        style={({ pressed }) => ({
          paddingVertical: 10,
          paddingHorizontal: 14,
          borderRadius: 999,
          flexDirection: "row",
          alignItems: "center",
          borderWidth: 1,
          borderColor: active ? "rgba(231,202,102,0.55)" : "rgba(255,255,255,0.10)",
          backgroundColor: active ? "rgba(231,202,102,0.16)" : "rgba(255,255,255,0.04)",
          transform: [{ scale: pressed ? 0.98 : 1 }],
        })}
      >
        <View
          style={{
            width: 8,
            height: 8,
            borderRadius: 999,
            marginRight: 8,
            backgroundColor: active ? ACCENT_1 : "rgba(255,255,255,0.25)",
          }}
        />
        <Text
          style={{
            color: active ? "white" : "rgba(255,255,255,0.85)",
            fontWeight: "700",
            fontSize: 12,
            letterSpacing: 0.2,
          }}
        >
          {label}
        </Text>
      </Pressable>
    );
  };

  const renderItem = ({ item }: { item: PackageSessionVM  }) => {
    const isSingle = item.booking_type === "single";
    const badgeBg = isSingle ? "rgba(231,202,102,0.16)" : "rgba(199,155,68,0.14)";
    const badgeBorder = isSingle ? "rgba(231,202,102,0.26)" : "rgba(199,155,68,0.24)";
    const badgeText = isSingle ? ACCENT_1 : ACCENT_2;

    return (
      <View style={{ paddingHorizontal: pagePad, marginBottom: 14 }}>
        <Pressable
          onPress={() => handleOpenBooking(item)}
          style={({ pressed }) => ({
            width: cardMaxW,
            alignSelf: "center",
            transform: [{ scale: pressed ? 0.985 : 1 }],
          })}
        >
          {/* Outer shell (border glow) */}
          <LinearGradient
            colors={["rgba(231,202,102,0.20)", "rgba(255,255,255,0.04)", "rgba(0,0,0,0)"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              borderRadius: 22,
              padding: 1,
            }}
          >
            {/* Card body */}
            <View
              style={{
                height: cardH,
                borderRadius: 22,
                overflow: "hidden",
                backgroundColor: Platform.OS === "android" ? "#101010" : "rgba(255,255,255,0.03)",
                borderWidth: 1,
                borderColor: "rgba(255,255,255,0.08)",
                ...(Platform.OS === "ios"
                  ? {
                    shadowColor: "#000",
                    shadowOpacity: 0.25,
                    shadowRadius: 14,
                    shadowOffset: { width: 0, height: 10 },
                  }
                  : { elevation: 6 }),
              }}
            >
              {/* subtle top accent bar */}
              <LinearGradient
                colors={["rgba(231,202,102,0.16)", "rgba(231,202,102,0.00)"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 0, y: 1 }}
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  height: 52,
                }}
              />

              <View
                style={{
                  flex: 1,
                  padding: 14,
                  flexDirection: "row",
                  alignItems: "center",
                }}
              >
                {/* Left: sessions badge */}
                <View
                  style={{
                    width: Math.max(74, Math.min(92, Math.round(cardH * 0.62))),
                    height: Math.max(74, Math.min(92, Math.round(cardH * 0.62))),
                    borderRadius: 18,
                    marginRight: 12,
                    backgroundColor: "rgba(231,202,102,0.10)",
                    borderWidth: 1,
                    borderColor: "rgba(231,202,102,0.18)",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Text style={{ color: ACCENT_1, fontSize: 22, fontWeight: "900", lineHeight: 26 }}>
                    {item.remaining}
                  </Text>
                  <Text style={{ color: "rgba(255,255,255,0.70)", fontSize: 11, fontWeight: "800" }}>
                    sisa
                  </Text>
                  <Text style={{ color: "rgba(255,255,255,0.45)", fontSize: 10, marginTop: 4, fontWeight: "700" }}>
                    dari {item.sessions}
                  </Text>

                </View>

                {/* Middle */}
                <View style={{ flex: 1, justifyContent: "center" }}>
                  <View style={{ flexDirection: "row", alignItems: "center" }}>
                    <Avatar name={item.coach.name} url={item.coach.avatar_url ? item.coach.avatar_url : "https://i.pravatar.cc/150?img=15"} />
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Text
                        numberOfLines={1}
                        style={{ color: "white", fontSize: 15, fontWeight: "800" }}
                      >
                        {item.coach.name}
                      </Text>
                      <Text
                        numberOfLines={1}
                        style={{
                          color: "rgba(255,255,255,0.78)",
                          fontSize: 12,
                          marginTop: 2,
                          fontWeight: "600",
                        }}
                      >
                        {item.training_name}
                      </Text>

                      <View style={{ flexDirection: "row", alignItems: "center", marginTop: 10 }}>
                        <View
                          style={{
                            paddingHorizontal: 10,
                            paddingVertical: 6,
                            borderRadius: 999,
                            backgroundColor: badgeBg,
                            borderWidth: 1,
                            borderColor: badgeBorder,
                          }}
                        >
                          <Text style={{ color: badgeText, fontWeight: "800", fontSize: 11 }}>
                            {isSingle ? "Single" : "Couple"}
                          </Text>
                        </View>

                        {!!item.bought_at && (
                          <Text
                            style={{
                              marginLeft: 10,
                              color: "rgba(255,255,255,0.45)",
                              fontSize: 11,
                              fontWeight: "600",
                            }}
                            numberOfLines={1}
                          >
                            Dibeli: {safeDateLabel(item.bought_at)}
                          </Text>
                        )}
                      </View>
                    </View>
                  </View>
                </View>

                {/* Right */}
                <View style={{ width: 36, alignItems: "center", justifyContent: "center" }}>
                  <ChevronRightIcon size={22} color={ACCENT_3} />
                </View>
              </View>
            </View>
          </LinearGradient>
        </Pressable>
      </View>

    );
  };

  const LoadingState = () => (
    <View style={{ paddingHorizontal: 22, paddingTop: 26 }}>
      <View
        style={{
          borderRadius: 22,
          padding: 18,
          backgroundColor: "rgba(255,255,255,0.04)",
          borderWidth: 1,
          borderColor: "rgba(255,255,255,0.08)",
          alignItems: "center",
        }}
      >
        <ActivityIndicator />
        <Text style={{ color: "rgba(255,255,255,0.85)", fontWeight: "800", marginTop: 10 }}>
          Memuat paket sesi...
        </Text>
        <Text style={{ color: "rgba(255,255,255,0.55)", marginTop: 6, fontSize: 12, textAlign: "center" }}>
          Mohon tunggu sebentar.
        </Text>
      </View>
    </View>
  );


  const ListHeader = () => (
    <View style={{ paddingHorizontal: pagePad, paddingBottom: 10 }}>
      {/* Title block */}
      <View style={{ marginTop: 6, marginBottom: 14 }}>
        <Text style={{ color: ACCENT_1, fontSize: 22, fontWeight: "900", letterSpacing: 0.2 }}>
          Paket Sesi Kamu
        </Text>
        <Text style={{ color: "rgba(255,255,255,0.55)", marginTop: 6, fontSize: 12, lineHeight: 16 }}>
          Pilih paket untuk mulai booking. Paket hanya tersedia untuk Single / Couple.
        </Text>

        {loadingPackages && (
          <Text style={{ color: "rgba(255,255,255,0.45)", marginTop: 6, fontSize: 11 }}>
            Sinkronisasi paket sesi...
          </Text>
        )}

        {/* mini stats */}
        <View style={{ flexDirection: "row", marginTop: 12, gap: 10 }}>
          <View
            style={{
              flex: 1,
              padding: 12,
              borderRadius: 16,
              backgroundColor: "rgba(255,255,255,0.04)",
              borderWidth: 1,
              borderColor: "rgba(255,255,255,0.08)",
            }}
          >
            <Text style={{ color: "rgba(255,255,255,0.55)", fontSize: 11, fontWeight: "700" }}>
              Total Paket
            </Text>
            <Text style={{ color: "white", fontSize: 18, fontWeight: "900", marginTop: 4 }}>
              {totalCount}
            </Text>
          </View>

          <View
            style={{
              flex: 1,
              padding: 12,
              borderRadius: 16,
              backgroundColor: "rgba(231,202,102,0.08)",
              borderWidth: 1,
              borderColor: "rgba(231,202,102,0.15)",
            }}
          >
            <Text style={{ color: "rgba(255,255,255,0.55)", fontSize: 11, fontWeight: "700" }}>
              Filter Aktif
            </Text>
            <Text style={{ color: "white", fontSize: 14, fontWeight: "900", marginTop: 6 }}>
              {tab === "all" ? "Semua" : tab === "single" ? "Single" : "Couple"}
            </Text>
          </View>
        </View>
      </View>

      {/* Tabs */}
      <View style={{ flexDirection: "row", gap: 10 }}>
        <TabButton id="all" label="Semua" />
        <TabButton id="single" label="Single" />
        <TabButton id="couple" label="Couple" />
      </View>
    </View>
  );

  return (
    <LinearGradient
      colors={["#000000", "#1C1B1B", "#0D0D0D"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ flex: 1 }}
    >
      <View style={{ flex: 1, paddingTop: insets.top + 56, paddingBottom: Math.max(16, insets.bottom) }}>
        <HeaderActions
          backTo="/customer"
          showChatDot={true}
          onPressChat={() => router.push("/customer/message/CustomerChatList")}
        />

        <FlatList
          data={visiblePackages}
          keyExtractor={(i) => i.id}
          renderItem={renderItem}
          ListHeaderComponent={ListHeader}
          contentContainerStyle={{
            paddingBottom: 40,
          }}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor="#E7CA66" colors={["#E7CA66"]} />}
          ListEmptyComponent={() =>
            loadingPackages ? (
              <LoadingState />
            ) : (
              <View style={{ paddingHorizontal: 22, paddingTop: 26 }}>
                <View
                  style={{
                    borderRadius: 22,
                    padding: 18,
                    backgroundColor: "rgba(255,255,255,0.04)",
                    borderWidth: 1,
                    borderColor: "rgba(255,255,255,0.08)",
                  }}
                >
                  <Text style={{ color: "white", fontWeight: "900", fontSize: 15 }}>
                    Belum ada paket sesi
                  </Text>
                  <Text style={{ color: "rgba(255,255,255,0.55)", marginTop: 6, fontSize: 12, lineHeight: 16 }}>
                    Kamu belum punya paket sesi yang aktif. Silakan beli paket sesi terlebih dahulu.
                  </Text>

                  <Pressable
                    onPress={() => router.push({ pathname: "/customer/trainer", params: { packageMode: "1" } })}
                    style={({ pressed }) => ({
                      marginTop: 14,
                      borderRadius: 999,
                      overflow: "hidden",
                      transform: [{ scale: pressed ? 0.99 : 1 }],
                    })}
                  >
                    <LinearGradient
                      colors={[ACCENT_1, ACCENT_2, ACCENT_3]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                    >
                      <View style={{ paddingVertical: 12, alignItems: "center" }}>
                        <Text style={{ color: "black", fontWeight: "900" }}>Cari Coach & Beli Paket</Text>
                      </View>
                    </LinearGradient>
                  </Pressable>
                </View>
              </View>
            )}
        />
      </View>
    </LinearGradient>
  );
}
