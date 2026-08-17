import React, { useMemo, useState } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { ChevronDownIcon } from "react-native-heroicons/solid";
import { C } from "@components/auth/AuthTokens";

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
      <Text style={{ color: C.primary, marginBottom: 8, fontWeight: "600", fontSize: 18 }}>{label}</Text>

      <TouchableOpacity
        onPress={() => setOpen((s) => !s)}
        className="px-4 py-3 rounded-xl flex-row justify-between items-center border"
        style={{ backgroundColor: C.surfaceAlt, borderColor: C.border }}
        disabled={!!loading}
        activeOpacity={0.9}
      >
        <Text style={{ color: C.textPrimary, fontSize: 15 }}>
          {selectedLabel || (loading ? "Memuat kategori..." : placeholder || "Pilih kategori")}
        </Text>
        <ChevronDownIcon color={C.primary} size={22} />
      </TouchableOpacity>

      {open && (
        <View className="border rounded-xl mt-2 overflow-hidden" style={{ backgroundColor: C.surface, borderColor: C.border }}>
          {options.length === 0 ? (
            <View className="px-4 py-3">
              <Text style={{ color: C.textSecondary, fontSize: 13 }}>{emptyText || "Belum ada kategori terverifikasi."}</Text>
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
                style={{ borderColor: C.border }}
                activeOpacity={0.9}
              >
                <Text style={{ color: C.textPrimary, fontSize: 15 }}>{c.label}</Text>
              </TouchableOpacity>
            ))
          )}
        </View>
      )}
    </View>
  );
}
