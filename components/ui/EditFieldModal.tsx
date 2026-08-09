// components/ui/EditFieldModal.tsx
// Figma "Profile Setting" (trainer & customer): bottom-sheet edit 1 field
// (label + input + Cancel/Save). Sebelumnya hidup inline di
// app/trainer/profile/edit.tsx; dipindah ke sini karena Profile Setting
// customer memakai pola yang sama persis.
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";

export type EditFieldModalProps = {
  visible: boolean;
  label: string;
  initialValue: string;
  multiline?: boolean;
  saving?: boolean;
  keyboardType?: "default" | "number-pad" | "phone-pad" | "email-address";
  /** Satuan yang ditempel di kanan input (mis. "cm", "kg"). */
  suffix?: string;
  onCancel: () => void;
  onSave: (value: string) => void;
};

export default function EditFieldModal({
  visible,
  label,
  initialValue,
  multiline,
  saving = false,
  keyboardType = "default",
  suffix,
  onCancel,
  onSave,
}: EditFieldModalProps) {
  const insets = useSafeAreaInsets();
  const [value, setValue] = useState(initialValue);

  useEffect(() => {
    if (visible) setValue(initialValue);
  }, [visible, initialValue]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onCancel}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1, justifyContent: "flex-end" }}
      >
        <View
          style={{
            backgroundColor: C.bg,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            padding: wp(6),
            paddingBottom: insets.bottom + hp(2),
          }}
        >
          <Text style={{ color: C.textPrimary, fontFamily: F.body, marginBottom: 8 }}>{label}</Text>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              backgroundColor: C.surfaceAlt,
              borderRadius: 12,
              paddingHorizontal: 14,
              marginBottom: hp(2.5),
            }}
          >
            <TextInput
              value={value}
              onChangeText={setValue}
              placeholder={label}
              placeholderTextColor={C.placeholder}
              autoFocus
              multiline={multiline}
              keyboardType={keyboardType}
              style={{
                flex: 1,
                paddingVertical: 14,
                color: C.textPrimary,
                fontFamily: F.body,
                fontSize: cw(3.8),
                minHeight: multiline ? 120 : undefined,
                textAlignVertical: multiline ? "top" : "center",
              }}
            />
            {suffix ? (
              <Text style={{ color: C.textSecondary, fontFamily: F.body, fontSize: cw(3.8), marginLeft: 8 }}>
                {suffix}
              </Text>
            ) : null}
          </View>

          <View style={{ flexDirection: "row", gap: 10 }}>
            <TouchableOpacity
              onPress={onCancel}
              style={{
                flex: 1,
                borderWidth: 1,
                borderColor: C.primary,
                borderRadius: 12,
                paddingVertical: 14,
                alignItems: "center",
              }}
            >
              <Text style={{ color: C.primary, fontFamily: F.bodySemiBold }}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => onSave(value)}
              disabled={saving}
              style={{
                flex: 1,
                backgroundColor: C.primary,
                borderRadius: 12,
                paddingVertical: 14,
                alignItems: "center",
                opacity: saving ? 0.7 : 1,
              }}
            >
              {saving ? (
                <ActivityIndicator color={C.bg} />
              ) : (
                <Text style={{ color: C.bg, fontFamily: F.bodySemiBold }}>Save</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
