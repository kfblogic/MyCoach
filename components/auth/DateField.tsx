import React, { useState, useMemo } from "react";
import { View, Text, TouchableOpacity, Platform, Modal } from "react-native";
import DateTimePicker, { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { RFValue } from "react-native-responsive-fontsize";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { CalendarDaysIcon, ChevronDownIcon } from "react-native-heroicons/outline";
import { C, F } from "./AuthTokens";

type Props = {
  label: string;
  value: Date | null;
  onChange: (date: Date) => void;
  placeholder?: string;
};

function formatDate(d: Date) {
  return d.toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" });
}

export default function DateField({ label, value, onChange, placeholder = "Enter Birthdate" }: Props) {
  const [open, setOpen] = useState(false);
  // maxDate/defaultDate di-freeze sekali (bukan `new Date()` tiap render) —
  // reference baru tiap render bikin prop `value` DateTimePicker berubah
  // identitas terus, memicu onChange berulang → re-render loop yang
  // memblokir tap "Selesai"/spinner (picker tidak bisa ditutup/dipilih).
  const [maxDate] = useState(() => new Date());
  const defaultDate = useMemo(
    () => new Date(maxDate.getFullYear() - 20, maxDate.getMonth(), maxDate.getDate()),
    [maxDate]
  );

  const handleChange = (event: any, selected?: Date) => {
    if (selected) onChange(selected);
  };

  // Android: DateTimePicker inline otomatis buka native dialog sendiri saat
  // di-mount, jadi kalau dibungkus Modal custom kita → dua overlay numpuk,
  // touch ke-block (bug "tidak bisa diklik"). Pakai API imperatif resmi
  // (DateTimePickerAndroid.open) = satu native dialog, tanpa Modal.
  const openPicker = () => {
    if (Platform.OS === "android") {
      DateTimePickerAndroid.open({
        value: value ?? defaultDate,
        mode: "date",
        display: "default",
        maximumDate: maxDate,
        onChange: handleChange,
      });
    } else {
      setOpen(true);
    }
  };

  return (
    <View>
      <Text style={{ fontFamily: F.body, fontSize: RFValue(11), color: C.textSecondary, marginBottom: 6, fontWeight: "500" }}>
        {label}
      </Text>
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={openPicker}
        style={{
          flexDirection: "row",
          alignItems: "center",
          backgroundColor: C.surface,
          borderColor: open ? C.borderFocus : C.border,
          borderWidth: 1,
          borderRadius: 12,
          paddingHorizontal: wp("4%"),
          paddingVertical: hp("1.8%"),
        }}
      >
        <CalendarDaysIcon size={18} color={value ? C.primary : C.textMuted} />
        <Text
          style={{
            flex: 1,
            fontFamily: value ? F.bodySemiBold : F.body,
            fontSize: RFValue(14),
            color: value ? C.textPrimary : C.placeholder,
            marginLeft: 10,
          }}
        >
          {value ? formatDate(value) : placeholder}
        </Text>
        <ChevronDownIcon size={16} color={C.textMuted} />
      </TouchableOpacity>

      {/* iOS-only: picker inline (bukan dialog terpisah), aman dibungkus
          Modal custom sendiri. Android pakai DateTimePickerAndroid.open()
          di atas (native dialog langsung, tanpa Modal ini). */}
      {Platform.OS === "ios" && (
      <Modal transparent animationType="slide" visible={open} onRequestClose={() => setOpen(false)}>
        <View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.55)" }}>
          <View
            style={{
              backgroundColor: C.surface,
              borderTopLeftRadius: 16,
              borderTopRightRadius: 16,
              paddingBottom: hp("2.5%"),
              borderWidth: 1,
              borderBottomWidth: 0,
              borderColor: C.border,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                paddingHorizontal: wp("4%"),
                paddingVertical: hp("1.4%"),
                borderBottomWidth: 1,
                borderBottomColor: C.divider,
              }}
            >
              <Text style={{ fontFamily: F.heading, fontSize: RFValue(15), color: C.textPrimary, letterSpacing: 0.5 }}>
                Pilih Tanggal
              </Text>
              <TouchableOpacity onPress={() => setOpen(false)}>
                <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(13), color: C.primary }}>Selesai</Text>
              </TouchableOpacity>
            </View>

            {open && (
              <DateTimePicker
                value={value ?? defaultDate}
                mode="date"
                display="spinner"
                maximumDate={maxDate}
                onChange={handleChange}
                textColor={C.textPrimary}
                themeVariant="dark"
                style={{ alignSelf: "center", backgroundColor: C.surface }}
              />
            )}
          </View>
        </View>
      </Modal>
      )}
    </View>
  );
}
