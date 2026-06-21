import React, { useMemo, useState } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { ChevronDownIcon } from "react-native-heroicons/solid";
import { useTheme } from "@hooks/useTheme";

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
  const { theme, colors } = useTheme();
  const textClass = theme === "light" ? "text-[#0a0a0a]" : "text-white";

  const selectedLabel = useMemo(() => {
    if (!valueId) return "";
    return options.find((o) => String(o.id) === String(valueId))?.label ?? "";
  }, [options, valueId]);

  return (
    <View>
      <Text className="text-[#E7CA66] mb-2 font-semibold text-lg">{label}</Text>

      <TouchableOpacity
        onPress={() => setOpen((s) => !s)}
        className="px-4 py-3 rounded-xl flex-row justify-between items-center border"
        style={{ backgroundColor: colors.input, borderColor: colors.border }}
        disabled={!!loading}
        activeOpacity={0.9}
      >
        <Text className={`${textClass} text-base`}>
          {selectedLabel || (loading ? "Memuat kategori..." : placeholder || "Pilih kategori")}
        </Text>
        <ChevronDownIcon color="#E7CA66" size={22} />
      </TouchableOpacity>

      {open && (
        <View className="border rounded-xl mt-2 overflow-hidden" style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
          {options.length === 0 ? (
            <View className="px-4 py-3">
              <Text className="text-sm" style={{ color: colors.subtext }}>{emptyText || "Belum ada kategori terverifikasi."}</Text>
            </View>
          ) : (
            options.map((c, idx) => (
              <TouchableOpacity
                key={c.id}
                onPress={() => {
                  onChange(c.id);
                  setOpen(false);
                }}
                className={`px-4 py-3 ${idx !== options.length - 1 ? "border-b" : ""}`}
                style={{ borderColor: colors.border }}
                activeOpacity={0.9}
              >
                <Text className={`${textClass} text-base`}>{c.label}</Text>
              </TouchableOpacity>
            ))
          )}
        </View>
      )}
    </View>
  );
}
