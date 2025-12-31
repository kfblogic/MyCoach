import React, { useMemo, useState } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { ChevronDownIcon } from "react-native-heroicons/solid";

export type CategoryOption = { id: string; label: string };

type Props = {
  label: string;
  loading?: boolean;
  options: CategoryOption[];
  valueId: string | null;
  onChange: (id: string | null) => void;
  placeholder?: string;
  emptyText?: string;
};

export default function CategorySelect(props: Props) {
  const { label, loading, options, valueId, onChange, placeholder, emptyText } = props;
  const [open, setOpen] = useState(false);

  const selectedLabel = useMemo(() => {
    if (!valueId) return "";
    return options.find((o) => String(o.id) === String(valueId))?.label ?? "";
  }, [options, valueId]);

  return (
    <View>
      <Text className="text-[#E7CA66] mb-2 font-semibold text-lg">{label}</Text>

      <TouchableOpacity
        onPress={() => setOpen((s) => !s)}
        className="bg-[#0D0D0D] px-4 py-3 rounded-xl flex-row justify-between items-center border border-[#E7CA66]/30"
        disabled={!!loading}
        activeOpacity={0.9}
      >
        <Text className="text-white text-base">
          {selectedLabel || (loading ? "Memuat kategori..." : placeholder || "Pilih kategori")}
        </Text>
        <ChevronDownIcon color="#E7CA66" size={22} />
      </TouchableOpacity>

      {open && (
        <View className="bg-[#1C1B1B] border border-[#E7CA66]/30 rounded-xl mt-2 overflow-hidden">
          {options.length === 0 ? (
            <View className="px-4 py-3">
              <Text className="text-neutral-400 text-sm">{emptyText || "Belum ada kategori terverifikasi."}</Text>
            </View>
          ) : (
            options.map((c, idx) => (
              <TouchableOpacity
                key={c.id}
                onPress={() => {
                  onChange(c.id);
                  setOpen(false);
                }}
                className={`px-4 py-3 ${idx !== options.length - 1 ? "border-b border-[#E7CA66]/10" : ""}`}
                activeOpacity={0.9}
              >
                <Text className="text-white text-base">{c.label}</Text>
              </TouchableOpacity>
            ))
          )}
        </View>
      )}
    </View>
  );
}
