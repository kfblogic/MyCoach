import React from "react";
import { View, Text, TouchableOpacity, ScrollView, TextInput } from "react-native";
// Ikon paket Figma; nama lama dipertahankan sebagai alias agar JSX tak berubah.
import { SearchIcon as MagnifyingGlassIcon, CalendarIcon } from "@lib/icons";

type Props = {
  search: string;
  onSearchChange: (v: string) => void;

  categories: string[];
  categoryFilter: string;
  onCategoryChange: (v: string) => void;

  dateFrom: string;
  dateTo: string;
  onOpenRangePicker: () => void;
  onClearDate: () => void;
};

const HistoryFilters: React.FC<Props> = ({
  search,
  onSearchChange,
  categories,
  categoryFilter,
  onCategoryChange,
  dateFrom,
  dateTo,
  onOpenRangePicker,
  onClearDate,
}) => {
  return (
    <View className="mb-4">
      <View className="flex-row items-center space-x-2">
        <View className="flex-row items-center bg-[#0F0F0F] rounded-full flex-1 px-3 py-2 border border-[#E7CA66]/10">
          <MagnifyingGlassIcon size={18} color="#E7CA66" />
          <TextInput
            value={search}
            onChangeText={onSearchChange}
            placeholder="Search coach, category, status..."
            placeholderTextColor="#9a8b58"
            className="ml-2 text-sm text-gray-200 flex-1"
          />
        </View>
      </View>

      <View className="mt-3">
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {categories.map((c) => (
            <TouchableOpacity
              key={c}
              onPress={() => onCategoryChange(c)}
              className={`px-3 py-1 rounded-full mr-2 border ${
                categoryFilter === c ? "bg-[#C79B44]/10 border-[#C79B44]" : "border-[#E7CA66]/12"
              }`}
            >
              <Text className={`text-sm ${categoryFilter === c ? "text-[#C79B44]" : "text-gray-300"}`}>{c}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <View className="mt-3">
        <TouchableOpacity
          onPress={onOpenRangePicker}
          activeOpacity={0.9}
          className="flex-row items-center justify-between bg-[#0F0F0F] rounded-2xl px-4 py-3 border border-[#E7CA66]/10"
        >
          <View className="flex-row items-center">
            <CalendarIcon size={18} color="#E7CA66" />
            <Text className="text-gray-200 text-sm ml-2">
              {dateFrom && dateTo ? `${dateFrom}  →  ${dateTo}` : dateFrom ? `${dateFrom}  →  …` : "Filter by date range"}
            </Text>
          </View>
          <Text className="text-[#E7CA66] text-xs">Tap to pick</Text>
        </TouchableOpacity>

        {(dateFrom || dateTo) && (
          <TouchableOpacity
            onPress={onClearDate}
            className="self-start mt-2 px-3 py-1 rounded-full border border-[#E7CA66]/20 bg-[#141414]"
          >
            <Text className="text-[#E7CA66] text-xs">Clear date filter</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

export default HistoryFilters;
