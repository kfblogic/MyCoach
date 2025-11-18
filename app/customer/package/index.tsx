// ================================================================
//  PREMIUM REDESIGN PACKAGE PAGE
//  Horizontal Category Selector + Horizontal Training Selector
//  Minimalist Marketing-Ready UI
//  Price Calculation: (Harga Category × Jumlah Sesi Package) + Harga Paket
// ================================================================

import React, { JSX, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Dimensions,
  ScrollView,
  Modal,
  FlatList,
} from "react-native";
import { router } from "expo-router";
import {
  GiftIcon,
  SparklesIcon,
  FireIcon,
  StarIcon,
  BoltIcon,
  CheckCircleIcon,
  ChevronRightIcon,
} from "react-native-heroicons/solid";
import { LinearGradient } from "expo-linear-gradient";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import BackHeader from "my-coach/components/ui/BackHeader";

// ======================================================================
// TYPES
// ======================================================================

type PackageType = {
  id: number;
  title: string;
  session: string;
  sessionCount: number;
  price: number;
  icon: any;
  gradient: readonly [string, string] | readonly string[];
};

type TrainingItem = {
  name: string;
  price: number;
  icon: any;
};

type TrainingCategoryMap = {
  [key: string]: TrainingItem[];
};

// ======================================================================
// CONSTANTS
// ======================================================================

const { width: SCREEN_WIDTH } = Dimensions.get("window");

const PACKAGES: PackageType[] = [
  {
    id: 1,
    title: "Basic Session",
    session: "5 Sesi",
    sessionCount: 5,
    price: 150000,
    icon: GiftIcon,
    gradient: ["#FFE259", "#FFA751"] as const,
  },
  {
    id: 2,
    title: "Standard Session",
    session: "10 Sesi",
    sessionCount: 10,
    price: 290000,
    icon: SparklesIcon,
    gradient: ["#E3C770", "#C59B2A"] as const,
  },
  {
    id: 3,
    title: "Pro Session",
    session: "20 Sesi",
    sessionCount: 20,
    price: 550000,
    icon: FireIcon,
    gradient: ["#FFD194", "#D1913C"] as const,
  },
  {
    id: 4,
    title: "Ultimate Session",
    session: "40 Sesi",
    sessionCount: 40,
    price: 1000000,
    icon: StarIcon,
    gradient: ["#FCEABB", "#F8B500"] as const,
  },
];

const CATEGORY_TYPES = [
  {
    name: "Fitness",
    icon: BoltIcon,
    colors: ["#4ECDC4", "#556270"],
  },
  {
    name: "Kesehatan",
    icon: CheckCircleIcon,
    colors: ["#C6FFDD", "#FBD786"],
  },
] as const;

const TRAINING_CATEGORIES: TrainingCategoryMap = {
  Fitness: [
    { name: "Bodyweight Training", price: 200000, icon: BoltIcon },
    { name: "Cardio HIIT", price: 300000, icon: FireIcon },
    { name: "Weightlifting", price: 250000, icon: SparklesIcon },
  ],
  Kesehatan: [
    { name: "Rehabilitasi Cedera", price: 350000, icon: CheckCircleIcon },
    { name: "Mobility Therapy", price: 280000, icon: GiftIcon },
  ],
};

// ======================================================================
// MAIN COMPONENT
// ======================================================================

export default function PackagePage(): JSX.Element {
  const [selectedPackage, setSelectedPackage] = useState<PackageType | null>(
    null
  );
  const [selectedType, setSelectedType] = useState<string | null>(null);
  const [selectedTraining, setSelectedTraining] = useState<TrainingItem | null>(
    null
  );

  const [modalCategoryType, setModalCategoryType] = useState(false);
  const [modalTrainingCategory, setModalTrainingCategory] = useState(false);
  const [modalSummary, setModalSummary] = useState(false);

  const openPurchaseFlow = (pkg: PackageType) => {
    setSelectedPackage(pkg);
    setSelectedType(null);
    setSelectedTraining(null);
    setModalCategoryType(true);
  };

  const totalCategoryPrice =
    (selectedTraining?.price ?? 0) * (selectedPackage?.sessionCount ?? 0);

  const finalTotalPrice = (selectedPackage?.price ?? 0) + totalCategoryPrice;

  // ======================================================================
  // UI
  // ======================================================================
  const modalContainerStyle = {
    backgroundColor: "#1E1E1E",
    paddingVertical: 20,
    paddingHorizontal: 18,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderWidth: 1,
    borderColor: "#2F2F2F",
  };
  return (
    <LinearGradient colors={["#000000", "#141414"]} style={{ flex: 1 }}>
      <BackHeader title="Session Pack" backTo="/customer" />

      {/* ========================== HEADER =============================== */}
      <View className="px-5 mt-1 mb-4">
        <Text className="text-white font-bold" style={{ fontSize: wp(6) }}>
          Paket Pembelian Sesi
        </Text>
        <Text className="text-gray-300 mt-1" style={{ fontSize: wp(3.5) }}>
          Pilih paket sesi yang akan dikonversikan menjadi point.
        </Text>
      </View>

      {/* ========================= INFO BOX ============================== */}
      <View className="px-5 mb-6">
        <View className="bg-[#1F1E1E] rounded-2xl p-4 border border-[#E7CA66]/30">
          <Text
            className="text-[#E7CA66] font-semibold"
            style={{ fontSize: wp(3.8) }}
          >
            Informasi:
          </Text>
          <Text className="text-gray-300 mt-1" style={{ fontSize: wp(3.3) }}>
            Paket di bawah adalah pembelian sesi yang nantinya dikonversikan
            menjadi point dan dapat digunakan dalam aplikasi.
          </Text>
        </View>
      </View>

      {/* ===================== PACKAGE LIST (GRID) ======================= */}
      <ScrollView showsVerticalScrollIndicator={false}>
        <View className="flex-row flex-wrap justify-between px-4 pb-8">
          {PACKAGES.map((item) => {
            const IconComponent = item.icon;
            return (
              <LinearGradient
                key={item.id}
                colors={item.gradient as any}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{
                  width: SCREEN_WIDTH * 0.44,
                  borderRadius: 18,
                  padding: 12,
                  marginBottom: hp(2.5),
                  elevation: 5,
                }}
              >
                {/* Icon */}
                <View style={{ alignItems: "center", marginBottom: hp(1) }}>
                  <IconComponent color="white" size={wp(10)} />
                </View>

                {/* Title */}
                <Text
                  className="text-white text-center font-bold"
                  style={{ fontSize: wp(4) }}
                >
                  {item.title}
                </Text>

                <Text
                  className="text-white text-center opacity-90"
                  style={{ fontSize: wp(3.2), marginTop: 6 }}
                >
                  {item.session}
                </Text>

                {/* BUTTON */}
                <TouchableOpacity
                  onPress={() => openPurchaseFlow(item)}
                  style={{
                    marginTop: 12,
                    backgroundColor: "rgba(0,0,0,0.6)",
                    paddingVertical: 10,
                    borderRadius: 999,
                  }}
                >
                  <Text
                    className="text-white text-center font-semibold"
                    style={{ fontSize: wp(3.5) }}
                  >
                    Beli Sekarang
                  </Text>
                </TouchableOpacity>
              </LinearGradient>
            );
          })}
        </View>
      </ScrollView>

      <Modal visible={modalCategoryType} transparent animationType="slide">
        <View className="flex-1 bg-black/70 justify-end">
          <View
            style={{
              ...modalContainerStyle,
              height: hp(36),
            }}
          >
            <Text
              className="text-[#E7CA66] font-bold text-center mb-4"
              style={{ fontSize: wp(5) }}
            >
              Pilih Jenis Category
            </Text>

            <FlatList
              horizontal
              data={CATEGORY_TYPES}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 4 }}
              renderItem={({ item }) => (
                <TouchableOpacity
                  onPress={() => {
                    setSelectedType(item.name);
                    setModalCategoryType(false);
                    setModalTrainingCategory(true);
                  }}
                  style={{
                    width: SCREEN_WIDTH * 0.38,
                    marginRight: 12,
                    backgroundColor: "#242424",
                    padding: 12,
                    borderRadius: 14,
                    borderWidth: 1,
                    borderColor: "#303030",
                  }}
                >
                  <LinearGradient
                    colors={["#323232", "#262626"]}
                    style={{
                      paddingVertical: 16,
                      borderRadius: 12,
                      alignItems: "center",
                    }}
                  >
                    <Text
                      className="text-white font-semibold"
                      style={{ fontSize: wp(3.9) }}
                    >
                      {item.name}
                    </Text>
                  </LinearGradient>
                </TouchableOpacity>
              )}
            />

            <TouchableOpacity
              onPress={() => setModalCategoryType(false)}
              className="mt-5"
            >
              <Text className="text-gray-400 text-center">Batal</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ================================================================== */}
      {/* ========================== MODAL 2 =============================== */}
      {/* ================= PILIH CATEGORY PELATIHAN ======================= */}
      {/* ================================================================== */}

      <Modal visible={modalTrainingCategory} transparent animationType="slide">
        <View className="flex-1 bg-black/70 justify-end">
          <View
            style={{
              ...modalContainerStyle,
              height: hp(40),
            }}
          >
            <Text
              className="text-[#E7CA66] font-bold text-center mb-4"
              style={{ fontSize: wp(5) }}
            >
              Pilih Category Pelatihan
            </Text>

            <FlatList
              horizontal
              data={selectedType ? TRAINING_CATEGORIES[selectedType] : []}
              contentContainerStyle={{ paddingHorizontal: 4 }}
              showsHorizontalScrollIndicator={false}
              renderItem={({ item }) => (
                <TouchableOpacity
                  onPress={() => {
                    setSelectedTraining(item);
                    setModalTrainingCategory(false);
                    setModalSummary(true);
                  }}
                  style={{
                    width: SCREEN_WIDTH * 0.42,
                    marginRight: 12,
                    backgroundColor: "#242424",
                    padding: 12,
                    borderRadius: 14,
                    borderWidth: 1,
                    borderColor: "#303030",
                  }}
                >
                  <LinearGradient
                    colors={["#323232", "#242424"]}
                    style={{
                      paddingVertical: 16,
                      borderRadius: 12,
                      alignItems: "center",
                    }}
                  >
                    <Text
                      className="text-white font-semibold text-center"
                      style={{ fontSize: wp(3.9) }}
                    >
                      {item.name}
                    </Text>
                  </LinearGradient>

                  <Text
                    className="text-[#E7CA66] text-center mt-3 font-semibold"
                    style={{ fontSize: wp(3.4) }}
                  >
                    Rp {item.price.toLocaleString("id-ID")} / sesi
                  </Text>
                </TouchableOpacity>
              )}
            />

            <TouchableOpacity
              onPress={() => setModalTrainingCategory(false)}
              className="mt-5"
            >
              <Text className="text-gray-400 text-center">Batal</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ================================================================== */}
      {/* ========================== MODAL 3 =============================== */}
      {/* ======================== RINGKASAN =============================== */}
      {/* ================================================================== */}

      <Modal visible={modalSummary} transparent animationType="fade">
        <View className="flex-1 bg-black/70 justify-center items-center px-6">
          <View
            className="bg-[#1E1E1E] p-6 rounded-2xl w-full"
            style={{
              borderWidth: 1,
              borderColor: "#303030",
            }}
          >
            <Text
              className="text-[#E7CA66] font-bold text-center mb-4"
              style={{ fontSize: wp(5) }}
            >
              Ringkasan Pembelian
            </Text>

            <View className="space-y-2">
              <Text className="text-gray-300">
                Paket:{" "}
                <Text className="text-white font-bold">
                  {selectedPackage?.title ?? "-"}
                </Text>
              </Text>

              <Text className="text-gray-300">
                Jenis Category:{" "}
                <Text className="text-white font-bold">
                  {selectedType ?? "-"}
                </Text>
              </Text>

              <Text className="text-gray-300">
                Category Pelatihan:{" "}
                <Text className="text-white font-bold">
                  {selectedTraining?.name ?? "-"}
                </Text>
              </Text>

              <Text className="text-gray-300">
                Harga per sesi:{" "}
                <Text className="text-[#E7CA66] font-bold">
                  Rp {(selectedTraining?.price ?? 0).toLocaleString("id-ID")}
                </Text>
              </Text>

              <Text className="text-gray-300">
                Jumlah sesi:{" "}
                <Text className="text-[#E7CA66] font-bold">
                  {selectedPackage?.sessionCount ?? 0} sesi
                </Text>
              </Text>

              <Text className="text-gray-300">
                Subtotal:{" "}
                <Text className="text-white font-bold">
                  Rp {totalCategoryPrice.toLocaleString("id-ID")}
                </Text>
              </Text>

              <Text className="text-gray-300">
                Harga Paket:{" "}
                <Text className="text-white font-bold">
                  Rp {selectedPackage?.price.toLocaleString("id-ID")}
                </Text>
              </Text>
            </View>

            <Text
              className="text-[#E7CA66] font-bold mt-6 text-center"
              style={{ fontSize: wp(6) }}
            >
              Total: Rp {finalTotalPrice.toLocaleString("id-ID")}
            </Text>

            <TouchableOpacity
              onPress={() => {
                router.push("/customer/booking");
                setModalSummary(false);
              }}
              style={{
                marginTop: 22,
                backgroundColor: "#E7CA66",
                paddingVertical: 12,
                borderRadius: 12,
              }}
            >
              <Text
                className="text-black text-center font-bold"
                style={{ fontSize: wp(4) }}
              >
                Lanjut Booking
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setModalSummary(false)}
              style={{ marginTop: 12 }}
            >
              <Text className="text-gray-400 text-center">Batal</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </LinearGradient>
  );
}
