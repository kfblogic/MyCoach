// package-sessions.tsx
import React, { JSX, useMemo, useState, useEffect } from "react";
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

// ✅ import modal maintenance
import MaintenanceModal, {
  type MaintenanceFeature,
} from "@components/modal/MaintenanceModal";

// gunakan Dimensions sesuai permintaan
const { width: SCREEN_WIDTH } = Dimensions.get("window");

// palette dan ukuran responsif
const ACCENT_1 = "#E7CA66";
const ACCENT_2 = "#C79B44";
const ACCENT_3 = "#B8860B";

// hitung ukuran kartu responsif (berguna untuk hp & tablet)
const CARD_HORIZONTAL_PADDING = 32;
const CARD_WIDTH = Math.min(920, SCREEN_WIDTH - CARD_HORIZONTAL_PADDING); // max width untuk tablet
const CARD_HEIGHT = Math.max(96, Math.min(140, Math.round(SCREEN_WIDTH * 0.22))); // responsif berdasarkan layar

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

  // hanya show paket dengan group_type single atau couple
  const visiblePackages = useMemo(
    () => packages.filter((p) => p.group_type === "single" || p.group_type === "couple"),
    [packages]
  );

  /**
   * ============================
   * MAINTENANCE STATE
   * ============================
   */
  const [maintenanceVisible, setMaintenanceVisible] = useState(false);
  const [pendingPkg, setPendingPkg] = useState<PackageSession | null>(null);

  // 🔧 Kamu bisa set flag maintenance di sini (nanti bisa dari remote config / supabase)
  const IS_PACKAGE_MAINTENANCE = true;

  const maintenanceFeatures: MaintenanceFeature[] = useMemo(
    () => [
      {
        key: "package_sessions",
        title: "Pembayaran dengan Paket Sesi",
        description:
          "Saat ini kami sedang meningkatkan stabilitas perhitungan sisa sesi dan sinkronisasi booking.",
        etaText: "Estimasi: segera tersedia",
      },
    ],
    []
  );

  // ✅ Kalau kamu mau modal muncul otomatis saat halaman dibuka:
  // useEffect(() => {
  //   if (IS_PACKAGE_MAINTENANCE) setMaintenanceVisible(true);
  // }, []);

  const closeMaintenance = () => {
    setMaintenanceVisible(false);
    setPendingPkg(null);
  };

  const proceedAfterMaintenance = () => {
    // kalau kamu ingin tetap izinkan lanjut setelah user klik "Mengerti",
    // tinggal pakai pendingPkg sebagai target.
    if (!pendingPkg) return closeMaintenance();

    router.push({
      pathname: "/customer/booking",
      params: { packageId: pendingPkg.id, coachId: pendingPkg.coach.id, mode: pendingPkg.group_type },
    } as any);

    closeMaintenance();
  };

  const handleOpenBooking = (pkg: PackageSession) => {
    /**
     * ✅ Pola: cegat dulu kalau fitur sedang maintenance
     */
    if (IS_PACKAGE_MAINTENANCE) {
      setPendingPkg(pkg);
      setMaintenanceVisible(true);
      return;
    }

    // kalau tidak maintenance, langsung lanjut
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
            borderColor: IS_PACKAGE_MAINTENANCE
              ? "rgba(231,202,102,0.25)" // ✅ border lebih “emas” saat maintenance
              : "rgba(255,255,255,0.06)",
            overflow: "hidden",
          }}
        >
          {/* Left: session count */}
          <View
            className="items-center justify-center rounded-lg"
            style={{
              width: CARD_HEIGHT - 24,
              height: CARD_HEIGHT - 24,
              backgroundColor: "rgba(231,202,102,0.08)",
              borderRadius: 12,
              marginRight: 12,
              borderWidth: 1,
              borderColor: "rgba(231,202,102,0.15)",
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
                  borderWidth: 1,
                  borderColor: "rgba(231,202,102,0.18)",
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

              {/* ✅ Badge maintenance kecil */}
              {IS_PACKAGE_MAINTENANCE && (
                <View className="ml-3 px-2 py-1 rounded-full bg-[#E7CA66]/10 border border-[#E7CA66]/25">
                  <Text className="text-[#E7CA66] text-[10px] font-semibold">
                    Maintenance
                  </Text>
                </View>
              )}
            </View>
          </View>

          {/* Right: chevron */}
          <View className="ml-3" style={{ width: 36, alignItems: "center", justifyContent: "center" }}>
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

          {/* ✅ Info maintenance (optional) */}
          {IS_PACKAGE_MAINTENANCE && (
            <View className="mt-3 p-3 rounded-2xl bg-[#E7CA66]/10 border border-[#E7CA66]/20">
              <Text className="text-white/80 text-[11px] leading-4">
                Beberapa fitur terkait{" "}
                <Text className="text-[#E7CA66] font-bold">Paket Sesi</Text>{" "}
                sedang maintenance. Tap paket untuk melihat detail.
              </Text>
            </View>
          )}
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

      {/* ✅ MAINTENANCE MODAL */}
      <MaintenanceModal
        visible={maintenanceVisible}
        onClose={closeMaintenance}
        title="Fitur Sedang Maintenance"
        subtitle="Paket sesi sementara tidak bisa dipakai untuk booking."
        features={maintenanceFeatures}
        primaryText={pendingPkg ? "Mengerti" : "Tutup"}
        onPrimary={() => {
          // Pilih salah satu:
          // A) kalau mau hanya info (tidak lanjut): closeMaintenance()
          // closeMaintenance();

          // B) kalau mau lanjut setelah baca (misal ke halaman booking tetap): proceedAfterMaintenance()
          // tapi karena maintenance, biasanya kita stop. Aku set default stop:
          closeMaintenance();
        }}
        secondaryText={pendingPkg ? "Kembali" : undefined}
        onSecondary={closeMaintenance}
      />
    </LinearGradient>
  );
}
