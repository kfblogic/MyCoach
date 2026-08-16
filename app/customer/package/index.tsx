// customer/package/index.tsx
import React, { act, JSX, useCallback, useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Dimensions,
  ScrollView,
  Modal,
  FlatList,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { router } from "expo-router";
// Ikon paket Figma; nama lama dipertahankan sebagai alias agar JSX tak berubah.
import {
  GiftIcon,
  FlashIcon as SparklesIcon,
  LightingIcon as FireIcon,
  StarIcon,
} from "@lib/icons";
import { LinearGradient } from "expo-linear-gradient";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import BackHeader from "@ui/BackHeader";
import { supabase } from "@lib/supabase";
import { useProfile } from "@hooks/useProfile";
import { PaymentWebviewModal  } from "@components/modal/PaymentWebviewModal";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

// ===================== TYPES ======================
type DbPackage = {
  id: string;
  name: string;
  description: string | null;
  session_count: number;
  icon_key: string | null;
  gradient_start: string | null;
  gradient_end: string | null;
};

type PackageUI = {
  id: string;
  title: string;
  sessionLabel: string;
  sessionCount: number;
  icon: any;
  gradient: [string, string];
};

type DbGroup = {
  id: string;
  name: string;
};

type DbCategory = {
  id: string;
  name: string;
  group_id: string;
  price_per_session: number | null;
};

interface ModalWrapperProps {
  children: React.ReactNode;
}

// ===================== MODAL WRAPPER ======================
const ModalWrapper: React.FC<ModalWrapperProps> = ({ children }) => (
  <View className="flex-1 bg-black/60 justify-center items-center px-6">
    <LinearGradient
      colors={["#000000", "#1C1B1B", "#0D0D0D"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{
        width: "94%",
        padding: 2,
        borderRadius: 28,
      }}
    >
      <View
        style={{
          paddingVertical: 24,
          paddingHorizontal: 20,
          shadowColor: "#E7CA66",
          shadowOpacity: 0.15,
          shadowRadius: 12,
        }}
        className="bg-gradient-to-t from-[#000000] via-[#1C1B1B] to-[#0D0D0D]"
      >
        {children}
      </View>
    </LinearGradient>
  </View>
);

// ===================== HELPER MAPPING ======================

function mapIcon(key?: string | null) {
  switch (key) {
    case "gift":
      return GiftIcon;
    case "sparkles":
      return SparklesIcon;
    case "fire":
      return FireIcon;
    case "star":
      return StarIcon;
    default:
      return GiftIcon;
  }
}

function mapPackageRow(row: DbPackage): PackageUI {
  const IconComp = mapIcon(row.icon_key);
  const g1 = row.gradient_start || "#FFE259";
  const g2 = row.gradient_end || "#FFA751";

  return {
    id: row.id,
    title: row.name,
    sessionLabel: `${row.session_count} Sesi`,
    sessionCount: row.session_count,
    icon: IconComp,
    gradient: [g1, g2],
  };
}

// ======================================================================
// MAIN COMPONENT
// ======================================================================

export default function PackagePage(): JSX.Element {
  const { user, profile } = useProfile();

  const [packages, setPackages] = useState<PackageUI[]>([]);
  const [groups, setGroups] = useState<DbGroup[]>([]);
  const [categories, setCategories] = useState<DbCategory[]>([]);
  const [loadingInit, setLoadingInit] = useState(true);

  const [selectedPackage, setSelectedPackage] = useState<PackageUI | null>(
    null
  );
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<DbCategory | null>(
    null
  );

  const [modalCategoryType, setModalCategoryType] = useState(false);
  const [modalTrainingCategory, setModalTrainingCategory] = useState(false);
  const [modalSummary, setModalSummary] = useState(false);

  // midtrans state
  const [midtransVisible, setMidtransVisible] = useState(false);
  const [midtransRedirectUrl, setMidtransRedirectUrl] = useState<string | null>(
    null
  );
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // ===================== LOAD DATA FROM DB ======================
  const loadCatalog = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoadingInit(true);

      const [pkgRes, grpRes, catRes] = await Promise.all([
        supabase
          .from("packages")
          .select(
            "id, name, description, session_count, icon_key, gradient_start, gradient_end"
          )
          .eq("is_active", true)
          .order("session_count", { ascending: true }),
        supabase
          .from("service_category_groups")
          .select("id, name")
          .order("created_at", { ascending: true }),
        supabase
          .from("service_categories")
          .select("id, name, group_id, price_per_session")
          .order("created_at", { ascending: true }),
      ]);

      if (pkgRes.error)
        logErrorToServer({
          error: pkgRes.error,
          tag: "PackagePage:load packages",
        });
      if (grpRes.error)
        logErrorToServer({
          error: grpRes.error,
          tag: "PackagePage:load groups",
        });
      if (catRes.error)
        logErrorToServer({
          error: catRes.error,
          tag: "PackagePage:load categories",
        });

      setPackages((pkgRes.data || []).map(mapPackageRow));
      setGroups(grpRes.data || []);
      setCategories(catRes.data || []);
    } catch (err) {
      logErrorToServer({
        error: err,
        tag: "PackagePage:loadData unexpected",
      });
    } finally {
      if (!silent) setLoadingInit(false);
    }
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadCatalog(true);
    setRefreshing(false);
  }, [loadCatalog]);

  const selectedGroup = useMemo(
    () => groups.find((g) => g.id === selectedGroupId) || null,
    [groups, selectedGroupId]
  );

  const trainingForSelectedGroup = useMemo(
    () =>
      selectedGroupId
        ? categories.filter((c) => c.group_id === selectedGroupId)
        : [],
    [categories, selectedGroupId]
  );

  const trainingPricePerSession = selectedCategory?.price_per_session ?? 0;
  const trainingSubtotal =
    trainingPricePerSession * (selectedPackage?.sessionCount ?? 0);
  const finalTotalPrice = trainingSubtotal;

  const openPurchaseFlow = (pkg: PackageUI) => {
    setSelectedPackage(pkg);
    setSelectedGroupId(null);
    setSelectedCategory(null);
    setModalCategoryType(true);
  };

  // ===================== HANDLE BAYAR ======================
  const handleLanjutBayar = async () => {
    if (!user?.id || !selectedPackage || !selectedGroup || !selectedCategory) {
      return;
    }

    try {
      setSubmitting(true);

      const sessions = selectedPackage.sessionCount;
      const subtotal = finalTotalPrice; // training + base package
      const tax = 0;
      const service_fee = 0;
      const total = subtotal + tax + service_fee;

      // 1) Insert package_orders
      const { data: order, error: orderErr } = await supabase
        .from("package_orders")
        .insert({
          customer_id: user.id,
          package_id: selectedPackage.id,
          service_category_group_id: selectedGroup.id,
          service_category_id: selectedCategory.id,
          session_count: sessions,
          training_price_per_session: trainingPricePerSession,
          training_subtotal: trainingSubtotal,
          subtotal_amount: subtotal,
          tax_amount: tax,
          service_fee,
          total_amount: total,
          status: "pending_payment",
        })
        .select("*")
        .single();

      if (orderErr || !order) {
        logErrorToServer({
          error: orderErr,
          tag: "PackagePage:create package_order",
        });
        return;
      }

      setActiveOrderId(order.id);

      // 2) Panggil edge function create-midtrans-package-transaction
      const customerPayload = {
        name:
          profile?.full_name ||
          user.user_metadata?.full_name ||
          user.email?.split("@")[0] ||
          "Customer",
        email: profile?.email || user.email,
        phone: profile?.phone || null,
      };

      const { data: mid, error: midErr } = await supabase.functions.invoke(
        "create-midtrans-package-transaction",
        {
          body: {
            package_order_id: order.id,
            amount: total,
            subtotal,
            tax,
            service_fee,
            total,
            customer: customerPayload,
          },
        }
      );

      if (midErr || !mid?.redirect_url) {
        logErrorToServer({
          error: midErr,
          tag: "PackagePage:create-midtrans-package-transaction",
        });
        return;
      }

      setMidtransRedirectUrl(mid.redirect_url);
      setMidtransVisible(true);
      setModalSummary(false);
    } catch (err) {
      logErrorToServer({
        error: err,
        tag: "PackagePage:handleLanjutBayar",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <LinearGradient
      colors={["#000000", "#1C1B1B", "#0D0D0D"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ flex: 1 }}
    >
      <BackHeader title="Session Pack" backTo="/customer" />

      {/* HEADER */}
      <View className="px-5 mt-1 mb-4">
        <Text className="text-white font-bold" style={{ fontSize: wp(6) }}>
          Paket Pembelian Sesi
        </Text>
        <Text className="text-gray-300 mt-1" style={{ fontSize: wp(3.5) }}>
          Pilih paket sesi yang akan dikonversikan menjadi point.
        </Text>
      </View>

      {/* INFO BOX */}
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
            menjadi point dan dapat digunakan dalam aplikasi. Point dari hasil pemebelian paket tersebut dapat digunakan hanya dalam 30 hari
          </Text>
        </View>
      </View>

      {/* LIST PAKET */}
      {loadingInit ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color="#E7CA66" />
          <Text className="text-[#E7CA66] mt-2 text-xs">
            Memuat paket sesi...
          </Text>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#E7CA66" colors={["#E7CA66"]} />}
        >
          <View className="flex-row flex-wrap justify-between px-4 pb-8">
            {packages.map((item) => {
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
                  <View
                    style={{ alignItems: "center", marginBottom: hp(1) }}
                  >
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
                    {item.sessionLabel}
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
      )}

      {/* MODAL CATEGORY TYPE (service_category_groups) */}
      <Modal visible={modalCategoryType} transparent animationType="fade">
        <ModalWrapper>
          <Text
            className="text-[#E7CA66] font-bold text-center mb-1"
            style={{ fontSize: wp(5) }}
          >
            Pilih Jenis Category
          </Text>

          <FlatList
            horizontal
            data={groups}
            keyExtractor={(item) => item.id}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingVertical: 10 }}
            renderItem={({ item }) => (
              <TouchableOpacity
                onPress={() => {
                  setSelectedGroupId(item.id);
                  setModalCategoryType(false);
                  setModalTrainingCategory(true);
                }}
                style={{
                  width: SCREEN_WIDTH * 0.38,
                  marginRight: 14,
                  backgroundColor: "rgba(255, 255, 255, 0.03)",
                  paddingVertical: 14,
                  borderRadius: 18,
                  borderWidth: 1,
                  borderColor: "rgba(231,202,102,0.25)",
                  alignItems: "center",
                }}
              >
                <Text
                  className="text-white font-semibold text-center"
                  style={{ fontSize: wp(3.6) }}
                >
                  {item.name}
                </Text>
              </TouchableOpacity>
            )}
          />

          <TouchableOpacity
            onPress={() => setModalCategoryType(false)}
            className="mt-4"
          >
            <Text className="text-gray-400 text-center">Batal</Text>
          </TouchableOpacity>
        </ModalWrapper>
      </Modal>

      {/* MODAL TRAINING CATEGORY (service_categories by group) */}
      <Modal visible={modalTrainingCategory} transparent animationType="fade">
        <ModalWrapper>
          <Text
            className="text-[#E7CA66] font-bold text-center mb-1"
            style={{ fontSize: wp(5) }}
          >
            Pilih Category Pelatihan
          </Text>

          <FlatList
            horizontal
            data={trainingForSelectedGroup}
            keyExtractor={(item) => item.id}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingVertical: 10 }}
            renderItem={({ item }) => (
              <TouchableOpacity
                onPress={() => {
                  setSelectedCategory(item);
                  setModalTrainingCategory(false);
                  setModalSummary(true);
                }}
                style={{
                  width: SCREEN_WIDTH * 0.5,
                  marginRight: 14,
                  backgroundColor: "rgba(255, 255, 255, 0.04)",
                  padding: 16,
                  borderRadius: 20,
                  borderWidth: 1,
                  borderColor: "rgba(231,202,102,0.25)",
                }}
              >
                <Text
                  className="text-white font-semibold text-center"
                  style={{ fontSize: wp(3.7) }}
                >
                  {item.name}
                </Text>

                <Text
                  className="text-[#E7CA66] text-center mt-3 font-semibold"
                  style={{ fontSize: wp(3.3) }}
                >
                  Rp {(item.price_per_session ?? 0).toLocaleString("id-ID")} / sesi
                </Text>
              </TouchableOpacity>
            )}
          />

          <TouchableOpacity
            onPress={() => setModalTrainingCategory(false)}
            className="mt-4"
          >
            <Text className="text-gray-400 text-center">Batal</Text>
          </TouchableOpacity>
        </ModalWrapper>
      </Modal>

      {/* MODAL SUMMARY */}
      <Modal visible={modalSummary} transparent animationType="fade">
        <ModalWrapper>
          <Text
            className="text-[#E7CA66] font-bold text-center mb-1"
            style={{ fontSize: wp(5) }}
          >
            Ringkasan Pembelian
          </Text>

          <View className="space-y-3 mt-2">
            <Row label="Paket" value={selectedPackage?.title} />
            <Row label="Jenis Category" value={selectedGroup?.name} />
            <Row label="Category Pelatihan" value={selectedCategory?.name} />
            <Row
              label="Harga per sesi"
              value={`Rp ${trainingPricePerSession.toLocaleString("id-ID")}`}
            />
            <Row
              label="Jumlah sesi"
              value={`${selectedPackage?.sessionCount ?? 0} sesi`}
            />
            <Row
              label="Subtotal Pelatihan"
              value={`Rp ${trainingSubtotal.toLocaleString("id-ID")}`}
            />
          </View>

          <Text
            className="text-[#E7CA66] font-bold mt-6 text-center"
            style={{ fontSize: wp(6) }}
          >
            Total: Rp {finalTotalPrice.toLocaleString("id-ID")}
          </Text>

          <TouchableOpacity
            onPress={handleLanjutBayar}
            disabled={submitting}
            style={{
              marginTop: 22,
              backgroundColor: submitting ? "#8f7a47" : "#E7CA66",
              paddingVertical: 12,
              borderRadius: 12,
            }}
          >
            <Text
              className="text-black text-center font-bold"
              style={{ fontSize: wp(4) }}
            >
              {submitting ? "Memproses..." : "Lanjut Bayar"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setModalSummary(false)}
            style={{ marginTop: 12 }}
          >
            <Text className="text-gray-400 text-center">Batal</Text>
          </TouchableOpacity>
        </ModalWrapper>
      </Modal>

      {/* MIDTRANS WEBVIEW MODAL */}
      <PaymentWebviewModal
        visible={midtransVisible}
        redirectUrl={midtransRedirectUrl}
        bookingId={activeOrderId || ""} // kita pakai sebagai "orderId" di callback
        onFinish={(packageOrderId) => {
          setMidtransVisible(false);
          router.replace({
            pathname: "/customer/package/result",
            params: { packageOrderId },
          });
          // Navigasi final akan di-handle oleh deep link "my-coach://midtrans/finish"
        }}
        onClose={() => {
          if (activeOrderId) {
            setMidtransVisible(false);
            setMidtransRedirectUrl(null);
            router.replace({
              pathname: "/customer/package/result",
              params: { packageOrderId: activeOrderId },
            });
          } else {
            setMidtransVisible(false);
            setMidtransRedirectUrl(null);
          }
        }}
      />
    </LinearGradient>
  );
}

const Row = ({ label, value }: { label: string; value: any }) => (
  <View className="flex-row justify-between mb-1">
    <Text className="text-gray-300">{label}</Text>
    <Text className="text-white font-semibold">
      {value === undefined || value === null ? "-" : String(value)}
    </Text>
  </View>
);
