import React, { JSX } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import {
  PencilSquareIcon,
  TrashIcon,
  PlusCircleIcon,
  MapPinIcon,
  PhoneIcon,
  UserIcon,
} from "react-native-heroicons/solid";
import { useRouter } from "expo-router";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import { useTheme } from "@hooks/useTheme";
import { showAppAlert } from "@components/ui/AppAlert";

/**
 * Base shape alamat untuk list.
 * Bisa diperluas (extends) misalnya UiAddress yang punya field `raw`, dsb.
 */
export interface AddressBase {
  id: string | number;
  name: string;
  phone: string;
  address: string;
  isDefault?: boolean;
}
export interface AddressListProps<T extends AddressBase = AddressBase> {
  title: string;
  role: "trainer" | "customer";
  loading?: boolean;
  initialAddresses: T[];
  onAdd?: () => void;
  onEdit?: (address: T) => void;
  onDelete?: (id: T["id"]) => void;
  onSelect?: (address: T) => void;
  refreshing?: boolean;
  onRefresh?: () => void;
}

function AddressListInner<T extends AddressBase = AddressBase>({
  title,
  role,
  loading = false,
  initialAddresses,
  onAdd,
  onEdit,
  onDelete,
  onSelect,
  refreshing,
  onRefresh,
}: AddressListProps<T>) {
  const router = useRouter();
  const { theme, colors } = useTheme();
  const isLight = theme === "light";
  const titleClass = isLight ? "text-[#0a0a0a]" : "text-neutral-100";
  const subtextClass = isLight ? "text-gray-600" : "text-neutral-400";
  const bodyClass = isLight ? "text-gray-700" : "text-neutral-300";
  const emptyGradient: [string, string] = isLight ? ["#FFFFFF", "#F3F4F6"] : ["#1a1a1a", "#080808"];
  const cardGradient: [string, string] = isLight ? ["#FFFFFF", "#E5E7EB"] : ["#1A1A1A", "#0A0A0A"];
  const addresses = initialAddresses ?? [];

  const handleAddAddress = () => {
    if (onAdd) return onAdd();

    router.push(
      role === "trainer"
        ? "/trainer/address/addAddress"
        : "/customer/address/addAddress"
    );
  };

  const handleEditAddress = (item: T) => {
    if (onEdit) return onEdit(item);

    router.push({
      pathname:
        role === "trainer"
          ? "/trainer/address/updateAddress"
          : "/customer/address/updateAddress",
      params: { id: String(item.id) },
    });
  };

  const handleDelete = (id: T["id"]) => {
    showAppAlert({
      type: "warning",
      title: "Hapus Alamat",
      message: "Yakin ingin menghapus alamat ini?",
      actions: [
        { label: "Batal", style: "cancel" },
        {
          label: "Hapus",
          style: "destructive",
          onPress: () => {
            onDelete?.(id);
          },
        },
      ],
    });
  };

  return (
    <View className="flex-1 px-4">
      {/* Header list */}
      {title ? (
        <View className="mt-3 mb-4">
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <View style={{ width: 3, height: 16, borderRadius: 2, backgroundColor: "#E7CA66" }} />
            <Text className={`text-sm font-bold ${titleClass}`}>{title}</Text>
          </View>
          <Text className={`text-[10px] ${subtextClass} mt-1`} style={{ marginLeft: 9 }}>
            Ketuk alamat untuk menjadikannya default. Kelola lokasi sesi latihan kamu di sini.
          </Text>
        </View>
      ) : null}

      {/* Loading state */}
      {loading && addresses.length === 0 && (
        <View className="mt-8 items-center">
          <Text className={`text-[11px] ${subtextClass}`}>
            Memuat alamat...
          </Text>
        </View>
      )}

      {/* Empty state */}
      {!loading && addresses.length === 0 && (
        <View className="mt-6 items-center px-2">
          <LinearGradient
            colors={emptyGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              width: "100%", borderRadius: 20,
              borderWidth: 1, borderColor: colors.border,
              padding: 24, alignItems: "center",
            }}
          >
            <View style={{
              width: 60, height: 60, borderRadius: 30,
              backgroundColor: isLight ? "#F3F4F6" : "#1A1A1A",
              borderWidth: 1, borderColor: "#E7CA6640",
              alignItems: "center", justifyContent: "center",
              marginBottom: 14,
            }}>
              <MapPinIcon color="#E7CA66" size={wp(7)} />
            </View>
            <Text className={`text-[13px] font-bold ${titleClass} mb-2`}>
              Belum Ada Alamat
            </Text>
            <Text className={`text-[11px] ${bodyClass} text-center leading-5`}>
              Tambahkan lokasi untuk sesi latihan,{"\n"}pengantaran, atau penjemputan kamu.
            </Text>
          </LinearGradient>
        </View>
      )}

      {/* List alamat */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: hp(14) }}
        refreshControl={
          onRefresh ? (
            <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor="#E7CA66" colors={["#E7CA66"]} />
          ) : undefined
        }
      >
        {addresses.map((item) => (
          <TouchableOpacity
            key={String(item.id)}
            activeOpacity={0.9}
            onPress={() => onSelect?.(item)}   // 🔹 klik alamat
          >
            <LinearGradient
              colors={item.isDefault ? ["#E7CA66", "#C79B44"] : cardGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                padding: 3,
                borderRadius: 20,
                marginBottom: wp(4),
                shadowColor: item.isDefault ? "#E7CA66" : colors.shadow,
                shadowOpacity: item.isDefault ? 0.25 : 0.08,
                shadowRadius: 10,
                elevation: 4,
              }}
            >
              <View
                className="rounded-2xl px-4 py-3.5"
                style={{
                  backgroundColor: item.isDefault
                    ? isLight
                      ? "#FFFBEB"
                      : "#090909"
                    : colors.surface,
                  borderWidth: item.isDefault ? 0 : 1,
                  borderColor: colors.border,
                }}
              >
                {/* Nama */}
                <View className="flex-row items-center mb-1.5">
                  <UserIcon color="#E7CA66" size={wp(4.5)} />
                  <Text className={`ml-2 text-[13px] font-semibold ${titleClass}`}>
                    {item.name}
                  </Text>
                  {item.isDefault && (
                    <View className="ml-2 px-2 py-0.5 rounded-full bg-black/80 border border-[#E7CA66]/60">
                      <Text className="text-[8px] text-[#E7CA66] font-semibold">
                        Default
                      </Text>
                    </View>
                  )}
                </View>

                {/* Telepon */}
                <View className="flex-row items-center mb-1">
                  <PhoneIcon color="#E7CA66" size={wp(4.2)} />
                  <Text className={`ml-2 text-[11px] ${subtextClass}`}>
                    {item.phone}
                  </Text>
                </View>

                {/* Alamat */}
                <View className="flex-row items-start mt-1.5">
                  <MapPinIcon color="#E7CA66" size={wp(4.4)} />
                  <Text
                    className={`ml-2 flex-1 text-[11px] ${bodyClass} leading-5`}
                    numberOfLines={3}
                  >
                    {item.address}
                  </Text>
                </View>

                {/* Actions */}
                <View className="flex-row justify-end mt-3 space-x-2">
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => handleEditAddress(item)}
                    className="flex-row items-center px-3.5 py-2 rounded-full border"
                    style={{ backgroundColor: colors.surfaceMuted, borderColor: "#E7CA6666" }}
                  >
                    <PencilSquareIcon
                      size={wp(3.8)}
                      color="#E7CA66"
                    />
                    <Text className="ml-1.5 text-[10px] text-[#E7CA66] font-medium">
                      Edit
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => handleDelete(item.id)}
                    className="flex-row items-center px-3 py-2 rounded-full border"
                    style={{ backgroundColor: colors.surfaceMuted, borderColor: "#dc262666" }}
                  >
                    <TrashIcon size={wp(3.8)} color="#FF5A5A" />
                    <Text className="ml-1 text-[10px] text-red-400 font-medium">
                      Hapus
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </LinearGradient>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Tombol Tambah Alamat */}
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={handleAddAddress}
        style={{
          position: "absolute",
          bottom: hp(3.5),
          alignSelf: "center",
          borderRadius: 50,
          overflow: "hidden",
          shadowColor: "#E7CA66",
          shadowOpacity: 0.4,
          shadowOffset: { width: 0, height: 3 },
          shadowRadius: 6,
          elevation: 6,
        }}
      >
        <LinearGradient
          colors={["#E7CA66", "#C79B44"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            paddingHorizontal: wp(5),
            paddingVertical: hp(1.5),
            borderRadius: 50,
          }}
        >
          <PlusCircleIcon size={wp(5)} color="#111" />
          <Text
            style={{
              marginLeft: wp(1.2),
              fontSize: wp(3.4),
              fontWeight: "700",
              color: "#111",
            }}
          >
            Tambah Alamat
          </Text>
        </LinearGradient>
      </TouchableOpacity>
    </View>
  );
}

/**
 * Export sebagai komponen generik:
 * - T otomatis di-infer dari `initialAddresses`.
 * - Misal kamu kirim UiAddress[], maka onEdit akan expect (UiAddress) => void.
 */
const AddressList = AddressListInner as <T extends AddressBase = AddressBase>(
  props: AddressListProps<T>
) => JSX.Element;

export default AddressList;
