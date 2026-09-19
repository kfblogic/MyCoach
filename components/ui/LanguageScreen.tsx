// components/ui/LanguageScreen.tsx
// Pemilih bahasa (shared customer + trainer). Terjemahan 100% lokal
// (lib/i18n) — tidak ada layanan terjemahan berbayar/otomatis yang dipakai,
// jadi tidak ada kunci API atau kuota yang perlu diurus.
import React from "react";
import { View, Text, TouchableOpacity, ScrollView } from "react-native";
import { CheckCircleIcon } from "@lib/icons";
import GradientPage from "@ui/GradientPage";
// import BackHeader from "@ui/BackHeader";
import { useTheme } from "@hooks/useTheme";
import { useTranslation } from "@lib/i18n/useTranslation";
import { cw } from "@lib/responsive";
import { heightPercentageToDP as hp } from "react-native-responsive-screen";
import HeaderActions, { useHeaderContentTop } from "./BackChatHeader";
import { C } from "../auth/AuthTokens";

const OPTIONS = [
  { code: "en" as const, label: "English", native: "English" },
  { code: "id" as const, label: "Indonesian", native: "Bahasa Indonesia" },
];

export default function LanguageScreen() {
  const { colors } = useTheme();
  const headerTop = useHeaderContentTop(8);
  const { t, language, setLanguage } = useTranslation();

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <HeaderActions backTo="back" title="Language" hideChat forceDark />
      <ScrollView
        contentContainerStyle={{ padding: cw(5), paddingBottom: hp("6%"), paddingTop: headerTop }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={{ color: colors.subtext, fontSize: cw(3.4), marginBottom: cw(4), lineHeight: cw(5) }}>
          {t("akun", "languageHint")}
        </Text>

        {OPTIONS.map((opt) => {
          const active = language === opt.code;
          return (
            <TouchableOpacity
              key={opt.code}
              activeOpacity={0.85}
              onPress={() => setLanguage(opt.code)}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
              accessibilityLabel={opt.native}
              style={{
                minHeight: 56,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                paddingHorizontal: cw(4.5),
                paddingVertical: cw(3.5),
                borderRadius: 14,
                marginBottom: cw(3),
                backgroundColor: colors.surface,
                borderWidth: 1,
                borderColor: active ? "#E7CA66" : colors.border,
              }}
            >
              <View style={{ flex: 1, paddingRight: cw(3) }}>
                <Text
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.5}
                  style={{ color: colors.text, fontWeight: "700", fontSize: cw(4) }}
                >
                  {opt.native}
                </Text>
                <Text
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.5}
                  style={{ color: colors.subtext, fontSize: cw(3.2), marginTop: 2 }}
                >
                  {opt.label}
                </Text>
              </View>
              {active && <CheckCircleIcon size={cw(6)} color="#E7CA66" />}
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}
