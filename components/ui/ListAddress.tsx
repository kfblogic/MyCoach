import React, { JSX } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
} from "react-native";
import {
  EditIcon as PencilSquareIcon,
  TrashIconFigma as TrashIcon,
  AddIcon as PlusCircleIcon,
  LocationIcon as MapPinIcon,
  PhoneIcon,
  UserFigmaIcon as UserIcon,
} from "@lib/icons";
import { useRouter } from "expo-router";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import { C } from "@components/auth/AuthTokens";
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
            <View style={{ width: 3, height: 16, borderRadius: 2, backgroundColor: C.primary }} />
            <Text style={{ fontSize: 13, fontWeight: "700", color: C.textPrimary }}>{title}</Text>
          </View>
          <Text style={{ fontSize: 10, color: C.textSecondary, marginTop: 4, marginLeft: 9 }}>
            Ketuk alamat untuk menjadikannya default. Kelola lokasi sesi latihan kamu di sini.
          </Text>
        </View>
      ) : null}

      {/* Loading state */}
      {loading && addresses.length === 0 && (
        <View className="mt-8 items-center">
          <Text style={{ fontSize: 11, color: C.textSecondary }}>
            Memuat alamat...
          </Text>
        </View>
      )}

      {/* Empty state */}
      {!loading && addresses.length === 0 && (
        <View className="mt-6 items-center px-2">
          <View
            style={{
              width: "100%", borderRadius: 20,
              borderWidth: 1, borderColor: C.border,
              backgroundColor: C.surface,
              padding: 24, alignItems: "center",
            }}
          >
            <View style={{
              width: 60, height: 60, borderRadius: 30,
              backgroundColor: C.surfaceAlt,
              borderWidth: 1, borderColor: `${C.primary}40`,
              alignItems: "center", justifyContent: "center",
              marginBottom: 14,
            }}>
              <MapPinIcon color={C.primary} size={wp(7)} />
            </View>
            <Text style={{ fontSize: 13, fontWeight: "700", color: C.textPrimary, marginBottom: 8 }}>
              Belum Ada Alamat
            </Text>
            <Text style={{ fontSize: 11, color: C.textSecondary, textAlign: "center", lineHeight: 18 }}>
              Tambahkan lokasi untuk sesi latihan,{"\n"}pengantaran, atau penjemputan kamu.
            </Text>
          </View>
        </View>
      )}

      {/* List alamat */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: hp(14) }}
        refreshControl={
          onRefresh ? (
            <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={C.primary} colors={[C.primary]} />
          ) : undefined
        }
      >
        {addresses.map((item) => (
          <TouchableOpacity
            key={String(item.id)}
            activeOpacity={0.9}
            onPress={() => onSelect?.(item)}   // 🔹 klik alamat
            style={{
              borderRadius: 18,
              marginBottom: wp(4),
              padding: 14,
              backgroundColor: item.isDefault ? C.primarySurface : C.surface,
              borderWidth: 1,
              borderColor: item.isDefault ? C.primary : C.border,
            }}
          >
            {/* Nama */}
            <View className="flex-row items-center mb-1.5">
              <UserIcon color={C.primary} size={wp(4.5)} />
              <Text style={{ marginLeft: 8, fontSize: 13, fontWeight: "600", color: C.textPrimary }}>
                {item.name}
              </Text>
              {item.isDefault && (
                <View style={{ marginLeft: 8, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: C.bg, borderWidth: 1, borderColor: `${C.primary}99` }}>
                  <Text style={{ fontSize: 8, color: C.primary, fontWeight: "600" }}>
                    Default
                  </Text>
                </View>
              )}
            </View>

            {/* Telepon */}
            <View className="flex-row items-center mb-1">
              <PhoneIcon color={C.primary} size={wp(4.2)} />
              <Text style={{ marginLeft: 8, fontSize: 11, color: C.textSecondary }}>
                {item.phone}
              </Text>
            </View>

            {/* Alamat */}
            <View className="flex-row items-start mt-1.5">
              <MapPinIcon color={C.primary} size={wp(4.4)} />
              <Text
                style={{ marginLeft: 8, flex: 1, fontSize: 11, color: C.textSecondary, lineHeight: 18 }}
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
                style={{ backgroundColor: C.surfaceAlt, borderColor: `${C.primary}66` }}
              >
                <PencilSquareIcon
                  size={wp(3.8)}
                  color={C.primary}
                />
                <Text style={{ marginLeft: 6, fontSize: 10, color: C.primary, fontWeight: "500" }}>
                  Edit
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => handleDelete(item.id)}
                className="flex-row items-center px-3 py-2 rounded-full border"
                style={{ backgroundColor: C.surfaceAlt, borderColor: `${C.error}66` }}
              >
                <TrashIcon size={wp(3.8)} color={C.error} />
                <Text style={{ marginLeft: 4, fontSize: 10, color: C.error, fontWeight: "500" }}>
                  Hapus
                </Text>
              </TouchableOpacity>
            </View>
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
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          paddingHorizontal: wp(5),
          paddingVertical: hp(1.5),
          backgroundColor: C.primary,
        }}
      >
        <PlusCircleIcon size={wp(5)} color={C.bg} />
        <Text
          style={{
            marginLeft: wp(1.2),
            fontSize: wp(3.4),
            fontWeight: "700",
            color: C.bg,
          }}
        >
          Tambah Alamat
        </Text>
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
