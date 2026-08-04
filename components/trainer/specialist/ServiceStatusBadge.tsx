import React from "react";
import { View, Text } from "react-native";
import { C } from "@components/auth/AuthTokens";
import { CheckIcon } from "@lib/icons";
import { ClockIcon } from "react-native-heroicons/solid";
import type { ServiceStatus } from "@hooks/useSpecializationsRealtime";
import { useTranslation } from "@lib/i18n/useTranslation";

const norm = (s: any) => String(s ?? "").toLowerCase();

export default function ServiceStatusBadge({ status }: { status: ServiceStatus }) {
  const { t } = useTranslation();
  const s = norm(status);

  if (s === "verified") {
    return (
      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, backgroundColor: C.successSurface }}>
        <CheckIcon size={12} color={C.success} />
        <Text style={{ marginLeft: 4, fontSize: 10, color: C.success, fontWeight: "600" }}>{t("serviceSetting", "verified")}</Text>
      </View>
    );
  }

  if (s.includes("pending_delete") || s.includes("pending delete")) {
    return (
      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, backgroundColor: C.errorSurface }}>
        <ClockIcon size={14} color={C.error} />
        <Text style={{ marginLeft: 4, fontSize: 10, color: C.error, fontWeight: "600" }}>{t("serviceSetting", "pendingDelete")}</Text>
      </View>
    );
  }

  return (
    <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, backgroundColor: C.surfaceAlt, borderWidth: 1, borderColor: C.primary }}>
      <ClockIcon size={14} color={C.primary} />
      <Text style={{ marginLeft: 4, fontSize: 10, color: C.primary, fontWeight: "600" }}>{t("serviceSetting", "pendingVerify")}</Text>
    </View>
  );
}
