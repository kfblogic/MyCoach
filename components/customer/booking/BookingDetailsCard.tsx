import React from "react";
import { View, Text, TouchableOpacity, Image } from "react-native";
import { Ionicons } from "@expo/vector-icons";

type BookingModeKey = "single" | "couple" | "group" | "corporate";

type Session = {
  date: string;
  time: string;
  status: string;
};

type MemberPreview = {
  customerCode: string;
  name: string;
  avatar: string;
};

type PackageInfo = {
  id: string;
  session_count: number;
  service_category_id: string | null;
};

type Props = {
  sessions: Session[];
  bookingMode: BookingModeKey;
  participantCount: number;
  labelMode: (mode: BookingModeKey) => string;

  memberDetails: MemberPreview[];
  loadingMembers: boolean;

  ownerCustomerCode: string | null;
  loadingOwnerCode: boolean;

  packageInfo: PackageInfo | null;
  serviceCategoryName?: string;

  onClearSessions: () => void;
  onEditSessions: () => void;
};

const BookingDetailsCard: React.FC<Props> = ({
  sessions,
  bookingMode,
  participantCount,
  labelMode,
  memberDetails,
  loadingMembers,
  ownerCustomerCode,
  loadingOwnerCode,
  packageInfo,
  serviceCategoryName,
  onClearSessions,
  onEditSessions,
}) => {
  return (
    <View className="bg-[#1B1B1B] rounded-2xl p-4 mb-4 border border-[#2C2C2C]">
      <View className="flex-row justify-between items-center mb-2">
        <Text className="text-[#E7CA66] font-semibold">Informasi Detail</Text>
        {sessions.length > 0 && (
          <TouchableOpacity onPress={onClearSessions}>
            <Text className="text-red-400 text-xs">Hapus Semua</Text>
          </TouchableOpacity>
        )}
      </View>

      <Text className="text-gray-300 text-sm mb-1">Pesanan: Jasa Coach</Text>
      <Text className="text-gray-300 text-sm mb-2">
        Tipe Booking: {labelMode(bookingMode)} ({participantCount} orang)
      </Text>

      {bookingMode !== "single" && (
        <View className="bg-[#151515] rounded-xl p-3 mb-3 border border-[#E7CA66]/20">
          <View className="flex-row justify-between items-center mb-2">
            <View>
              <Text className="text-gray-200 text-xs font-semibold">Peserta Booking</Text>
              <Text className="text-gray-400 text-[11px]">Termasuk kamu sebagai owner</Text>
            </View>
            <View className="px-2 py-1 rounded-full bg-[#2A2A2A] border border-[#444]">
              <Text className="text-gray-200 text-[10px]">{participantCount} orang</Text>
            </View>
          </View>

          <View className="flex-row items-center py-2 px-2 rounded-lg bg-[#1F1F1F] mb-2 border border-[#2A2A2A]">
            <View className="w-8 h-8 rounded-full bg-[#E7CA66]/20 items-center justify-center mr-3">
              <Ionicons name="person" size={16} color="#E7CA66" />
            </View>
            <View className="flex-1">
              <Text className="text-white text-xs font-semibold">Kamu (Owner)</Text>
              <Text className="text-gray-400 text-[11px]">
                {loadingOwnerCode ? "ID Customer: ..." : `ID Customer: ${ownerCustomerCode ?? "-"}`}
              </Text>
            </View>
          </View>

          {loadingMembers ? (
            <Text className="text-gray-400 text-[11px] mt-1">Memuat data peserta...</Text>
          ) : memberDetails.length > 0 ? (
            memberDetails.map((m) => (
              <View
                key={m.customerCode}
                className="flex-row items-center py-2 px-2 rounded-lg bg-[#1F1F1F] mb-2 border border-[#2A2A2A]"
              >
                <Image source={{ uri: m.avatar }} className="w-8 h-8 rounded-full mr-3 bg-[#333]" />
                <View className="flex-1">
                  <Text className="text-white text-xs font-semibold">{m.name}</Text>
                  <Text className="text-[#E7CA66] text-[11px]">ID Customer: {m.customerCode}</Text>
                </View>
              </View>
            ))
          ) : (
            <Text className="text-gray-400 text-[11px] mt-1">Belum ada anggota tambahan.</Text>
          )}
        </View>
      )}

      {packageInfo && bookingMode !== "single" && (
        <View className="mb-3 p-3 rounded-2xl bg-[#151515] border border-[#E7CA66]/20">
          <Text className="text-[#E7CA66] text-sm font-semibold">
            Paket tidak bisa dipakai untuk booking dengan anggota
          </Text>
          <Text className="text-gray-400 text-xs mt-1">
            Untuk sekarang, pembayaran paket/poin hanya tersedia untuk booking single.
          </Text>
        </View>
      )}

      {sessions.length > 0 ? (
        <>
          <Text className="text-gray-300 text-sm mb-2">Sesi: {sessions.length} kali</Text>

          {sessions.map((s, i) => (
            <TouchableOpacity
              key={i}
              onPress={onEditSessions}
              className="flex-row justify-between items-center bg-[#1B1B1B]/60 p-2 rounded-lg mb-1 border border-[#E7CA66]/20"
            >
              <Text className="text-gray-400 text-xs">
                {s.date} — {s.time}
              </Text>
              <Ionicons name="create-outline" size={14} color="#E7CA66" />
            </TouchableOpacity>
          ))}

          <TouchableOpacity onPress={onEditSessions} className="mt-2">
            <Text className="text-[#E7CA66] text-sm">✚ Tambah atau Edit Sesi</Text>
          </TouchableOpacity>
        </>
      ) : (
        <TouchableOpacity onPress={onEditSessions}>
          <Text className="text-[#E7CA66] text-sm mt-1">Tambahkan sesi & jadwal →</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

export default BookingDetailsCard;
