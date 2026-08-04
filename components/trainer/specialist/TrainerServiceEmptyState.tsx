import React from "react";
import { View, Text } from "react-native";
import Animated, { FadeInUp } from "react-native-reanimated";
import { widthPercentageToDP as wp } from "react-native-responsive-screen";
import { C } from "@components/auth/AuthTokens";
import { useTranslation } from "@lib/i18n/useTranslation";

export default function TrainerServiceEmptyState() {
  const { t } = useTranslation();

  return (
    <Animated.View entering={FadeInUp.duration(600)} style={{ alignItems: "center", marginTop: 56 }}>
      <View
        style={{
          padding: wp(5),
          borderRadius: 25,
          borderWidth: 1,
          borderColor: C.border,
          backgroundColor: C.surface,
        }}
      >
        <Text style={{ fontSize: 14, textAlign: "center", lineHeight: 22, color: C.textSecondary }}>
          {t("serviceSetting", "emptyLine1")}{"\n"}
          <Text style={{ color: C.primary, fontWeight: "600" }}>{t("serviceSetting", "emptyLine2")}</Text>{" "}
          {t("serviceSetting", "emptyLine3")}
        </Text>
      </View>
    </Animated.View>
  );
}
