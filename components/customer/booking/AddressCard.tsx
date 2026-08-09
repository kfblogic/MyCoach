// components/customer/booking/AddressCard.tsx — Figma_Customer/Home/Checkout*.png
import React from "react";
import { View, Text, TextInput, TouchableOpacity } from "react-native";

import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import { heightPercentageToDP as hp } from "react-native-responsive-screen";
import { svgIcon } from "@lib/icons";
import PinCheckSvg from "@icons/pin-check.svg";
import FlagSvg from "@icons/flag.svg";
import ChevronRightSvg from "@icons/chevron-right.svg";

const BookmarkIcon = svgIcon(PinCheckSvg);
const NoteIcon = svgIcon(FlagSvg);
const ChevronRightIcon = svgIcon(ChevronRightSvg);

type Props = {
  name: string;
  address: string;
  /** Catatan tersimpan pada alamat (baris "Rumah warna biru" di Figma). */
  savedNote?: string | null;
  /** Catatan untuk booking ini — ditulis ke bookings.notes. */
  note: string;
  onChangeNote: (value: string) => void;
  isFar: boolean;
  onPress: () => void;
};

const AddressCard: React.FC<Props> = ({ name, address, savedNote, note, onChangeNote, isFar, onPress }) => {
  return (
    <View
      style={{
        backgroundColor: C.surface,
        borderRadius: cw(3.2),
        padding: cw(3.6),
        marginBottom: hp("1.6%"),
      }}
    >
      <TouchableOpacity
        onPress={onPress}
        activeOpacity={0.85}
        style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}
      >
        <Text style={{ fontFamily: F.body, fontSize: cw(3.7), color: C.textPrimary }}>Choose Address</Text>
        <ChevronRightIcon size={cw(4)} color={C.textSecondary} />
      </TouchableOpacity>

      <View style={{ flexDirection: "row", alignItems: "center", marginTop: cw(2.6) }}>
        <BookmarkIcon size={cw(4.2)} color={C.primary} />
        <Text
          numberOfLines={1}
          style={{ flex: 1, fontFamily: F.bodyMedium, fontSize: cw(4.2), color: C.textPrimary, marginLeft: cw(2.2) }}
        >
          {name}
        </Text>
      </View>

      <Text
        style={{
          fontFamily: F.body,
          fontSize: cw(3.4),
          color: C.textSecondary,
          lineHeight: cw(5),
          marginTop: cw(1.4),
        }}
      >
        {address}
      </Text>

      {savedNote ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: cw(1.8), marginTop: cw(1.6) }}>
          <NoteIcon size={cw(3.6)} color={C.textMuted} />
          <Text style={{ fontFamily: F.body, fontSize: cw(3.2), color: C.textMuted }}>{savedNote}</Text>
        </View>
      ) : null}

      <TextInput
        value={note}
        onChangeText={onChangeNote}
        placeholder="Notes"
        placeholderTextColor={C.placeholder}
        multiline
        style={{
          backgroundColor: C.bg,
          borderWidth: 1,
          borderColor: C.border,
          borderRadius: cw(2.6),
          paddingHorizontal: cw(3.4),
          paddingVertical: cw(3),
          marginTop: cw(2.6),
          fontFamily: F.body,
          fontSize: cw(3.5),
          color: C.textPrimary,
          minHeight: cw(11),
        }}
      />

      {isFar ? (
        <View
          style={{
            backgroundColor: C.primarySurface,
            borderWidth: 1,
            borderColor: C.primary,
            borderRadius: cw(2.6),
            padding: cw(2.6),
            marginTop: cw(2.4),
          }}
        >
          <Text style={{ fontFamily: F.body, fontSize: cw(3), color: C.primary, textAlign: "center" }}>
            Lokasi cukup jauh, mungkin dikenakan biaya tambahan.
          </Text>
        </View>
      ) : null}
    </View>
  );
};

export default AddressCard;
