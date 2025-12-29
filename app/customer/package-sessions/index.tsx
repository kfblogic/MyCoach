// package-sessions.tsx
import React, { JSX, useMemo, useState } from "react";
import {
  View,
  Text,
  Image,
  FlatList,
  TouchableOpacity,
  Dimensions,
  Platform,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { ChevronRightIcon } from "react-native-heroicons/solid";
import HeaderActions from "@ui/BackChatHeader";

// ✅ import modal maintenance full screen (sesuaikan path file kamu)
import FullScreenMaintenanceModal from "@components/modal/MaintenanceModal";

// gunakan Dimensions sesuai permintaan
const { width: SCREEN_WIDTH } = Dimensions.get("window");

// palette dan ukuran responsif
const ACCENT_1 = "#E7CA66";
const ACCENT_2 = "#C79B44";
const ACCENT_3 = "#B8860B";

// hitung ukuran kartu responsif (berguna untuk hp & tablet)
const CARD_HORIZONTAL_PADDING = 32;
const CARD_WIDTH = Math.min(920, SCREEN_WIDTH - CARD_HORIZONTAL_PADDING); // max width untuk tablet
const CARD_HEIGHT = Math.max(
  96,
  Math.min(140, Math.round(SCREEN_WIDTH * 0.22))
); // responsif berdasarkan layar

// Type definitions
type PackageSession = {
  id: string;
  sessions: number; // jumlah paket sesi
  coach: {
    id: string;
    name: string;
    avatar_url?: string;
  };
  training_name: string;
  group_type: "single" | "couple" | "group" | "corporate"; // kita akan filter hanya single & couple
  bought_at?: string; // optional
};

// NOTE:
// replace this sample data with your real hook (eg. useCustomerPackages / API call)
const SAMPLE_PACKAGES: PackageSession[] = [
  {
    id: "p_1",
    sessions: 10,
    coach: {
      id: "c_1",
      name: "Rendi Pratama",
      avatar_url: "https://i.pravatar.cc/150?img=12",
    },
    training_name: "Strength & Conditioning",
    group_type: "single",
    bought_at: "2025-12-01",
  },
  {
    id: "p_2",
    sessions: 5,
    coach: {
      id: "c_2",
      name: "Dewi Aulia",
      avatar_url: "https://i.pravatar.cc/150?img=47",
    },
    training_name: "Yoga Flow",
    group_type: "couple",
    bought_at: "2025-11-20",
  },
  {
    id: "p_3",
    sessions: 20,
    coach: {
      id: "c_3",
      name: "Anton Sutanto",
      avatar_url: "https://i.pravatar.cc/150?img=3",
    },
    training_name: "HIIT Training",
    group_type: "group",
    bought_at: "2025-10-12",
  },
];

export default function PackageSessionsPage(): JSX.Element {
  // TODO: replace SAMPLE_PACKAGES with real data hook
  // const { packages, loading } = useCustomerPurchasedPackages();
  const packages = SAMPLE_PACKAGES;

  // ✅ FLAG MAINTENANCE (nanti kamu bisa ganti dari remote config / table supabase)
  const [maintenanceVisible, setMaintenanceVisible] = useState<boolean>(false);

  // hanya show paket dengan group_type single atau couple
  const visiblePackages = useMemo(
    () => packages.filter((p) => p.group_type === "single" || p.group_type === "couple"),
    [packages]
  );

  const handleOpenBooking = (pkg: PackageSession) => {
    // ✅ kalau fitur ini sedang maintenance, tampilkan modal full screen
    // contoh: kamu anggap "paket sesi" sedang maintenance, jadi semua klik diblok.
    // kalau mau per logic tertentu, bisa conditional per pkg / per status.
    const PACKAGE_SESSIONS_IS_MAINTENANCE = true;

    if (PACKAGE_SESSIONS_IS_MAINTENANCE) {
      setMaintenanceVisible(true);
      return;
    }

    // arahkkan ke halaman booking, kirim params sesuai kebutuhan backend Anda
    // contoh: /customer/booking?packageId=...
    router.push({
      pathname: "/customer/booking",
      params: { packageId: pkg.id, coachId: pkg.coach.id, mode: pkg.group_type },
    } as any);
  };

  const renderItem = ({ item }: { item: PackageSession }) => {
    const isSingle = item.group_type === "single";

    return (
      <TouchableOpacity
        activeOpacity={0.88}
        onPress={() => handleOpenBooking(item)}
        className="mx-4 mb-4"
        style={{
          width: CARD_WIDTH,
          alignSelf: "center",
        }}
      >
        <View
          className="flex-row items-center rounded-2xl"
          style={{
            height: CARD_HEIGHT,
            padding: 12,
            backgroundColor:
              Platform.OS === "android" ? "#0F0F0F" : "rgba(255,255,255,0.02)",
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.06)",
            overflow: "hidden",
          }}
        >
          {/* Left: session count */}
          <View
            className="items-center justify-center rounded-lg"
            style={{
              width: CARD_HEIGHT - 24,
              height: CARD_HEIGHT - 24,
              backgroundColor: "rgba(232,202,102,0.08)",
              borderRadius: 12,
              marginRight: 12,
            }}
          >
            <Text className="text-xl font-bold" style={{ color: ACCENT_1 }}>
              {item.sessions}
            </Text>
            <Text className="text-xs" style={{ color: "#CFCFCF" }}>
              sesi
            </Text>
          </View>

          {/* Middle: coach + training */}
          <View style={{ flex: 1, justifyContent: "center" }}>
            <View className="flex-row items-center">
              <Image
                source={{ uri: item.coach.avatar_url || undefined }}
                className="w-12 h-12 rounded-full mr-3 bg-[#222]"
                style={{ width: 48, height: 48, borderRadius: 10 }}
              />
              <View style={{ flex: 1 }}>
                <Text className="text-white text-base font-semibold" numberOfLines={1}>
                  {item.coach.name}
                </Text>
                <Text className="text-gray-300 text-sm mt-0.5" numberOfLines={1}>
                  {item.training_name}
                </Text>
              </View>
            </View>

            <View className="flex-row items-center mt-3">
              <View
                className="px-3 py-1 rounded-full"
                style={{
                  backgroundColor: isSingle
                    ? "rgba(231,202,102,0.12)"
                    : "rgba(199,155,68,0.09)",
                }}
              >
                <Text
                  style={{
                    color: isSingle ? ACCENT_1 : ACCENT_2,
                    fontWeight: "600",
                    fontSize: 12,
                  }}
                >
                  {item.group_type === "single" ? "Single" : "Couple"}
                </Text>
              </View>

              {item.bought_at && (
                <Text className="text-xs text-gray-500 ml-3">
                  Dibeli: {new Date(item.bought_at).toLocaleDateString()}
                </Text>
              )}
            </View>
          </View>

          {/* Right: chevron */}
          <View
            className="ml-3"
            style={{ width: 36, alignItems: "center", justifyContent: "center" }}
          >
            <ChevronRightIcon size={22} color={ACCENT_3} />
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <LinearGradient
      colors={["#000000", "#1C1B1B", "#0D0D0D"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ flex: 1 }}
    >
      {/* ✅ FULL SCREEN MAINTENANCE MODAL */}
      <FullScreenMaintenanceModal
        visible={maintenanceVisible}
        onClose={() => setMaintenanceVisible(false)}
        title="Maintenance"
        subtitle="Fitur Paket Sesi sedang dalam perbaikan."
        etaText="Estimasi selesai: 3 hari kerja"
        message="Kami sedang melakukan pemeliharaan pada fitur Paket Sesi untuk peningkatan keamanan, performa, dan stabilitas. Selama maintenance, kamu belum bisa menggunakan paket sesi untuk booking."
        reasonItems={[
          "Sinkronisasi & validasi paket sesi",
          "Peningkatan keamanan transaksi",
          "Optimasi performa pemakaian paket",
        ]}
        primaryText="Mengerti"
        showRetry
        onRetry={() => {
          // nanti bisa kamu ganti: refetch flag maintenance dari server
          setMaintenanceVisible(false);
        }}
      />

      <View className="flex-1 pt-16 pb-6">
        <HeaderActions
          backTo="/customer"
          showChatDot={true}
          onPressChat={() => router.push("/customer/message/TrainerChatList")}
        />

        {/* Header */}
        <View className="px-4 mb-3 mt-16">
          <Text className="text-white text-2xl font-bold">Paket Sesi Saya</Text>
          <Text className="text-gray-400 text-sm mt-1">
            Daftar paket sesi yang sudah Anda beli (Single & Couple)
          </Text>

          {/* ✅ Optional: tombol untuk test modal maintenance */}
          <TouchableOpacity
            onPress={() => setMaintenanceVisible(true)}
            activeOpacity={0.9}
            className="mt-3 self-start px-3 py-2 rounded-xl border border-[#E7CA66]/30 bg-[#E7CA66]/10"
          >
            <Text className="text-[#E7CA66] text-[11px] font-semibold">
              Lihat Pengumuman Maintenance
            </Text>
          </TouchableOpacity>
        </View>

        {/* List */}
        <FlatList
          data={visiblePackages}
          keyExtractor={(i) => i.id}
          renderItem={renderItem}
          contentContainerStyle={{ paddingBottom: 40, paddingTop: 4 }}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={() => (
            <View className="flex-1 items-center justify-center mt-12 px-6">
              <Text className="text-gray-400 text-center">
                Tidak menemukan paket sesi. Coba beli paket sesi terlebih dahulu.
              </Text>
            </View>
          )}
        />
      </View>
    </LinearGradient>
  );
}
