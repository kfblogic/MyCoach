// components/ui/AppAlert.tsx
// Popup notifikasi tema gelap+gold konsisten (dark card + accent icon), pengganti
// Alert.alert() OS-native yang tampilannya beda per-platform & tidak sesuai desain app.
// Panggil showAppAlert({...}) dari mana saja (mirip Alert.alert) — host-nya (<AppAlertHost/>)
// dipasang sekali di root layout.
import React from "react";
import { View, Text, TouchableOpacity, Modal } from "react-native";
import { create } from "zustand";
import {
  CheckCircleIcon,
  XCircleIcon,
  ExclamationTriangleIcon,
  InformationCircleIcon,
} from "react-native-heroicons/solid";
import { useTheme } from "@hooks/useTheme";

export type AppAlertType = "success" | "error" | "warning" | "info";
export type AppAlertAction = {
  label: string;
  onPress?: () => void;
  style?: "default" | "cancel" | "destructive";
};
export type AppAlertOptions = {
  type?: AppAlertType;
  title: string;
  message?: string;
  actions?: AppAlertAction[];
};

type AlertStoreState = {
  visible: boolean;
  options: AppAlertOptions | null;
  show: (options: AppAlertOptions) => void;
  hide: () => void;
};

const useAlertStore = create<AlertStoreState>((set) => ({
  visible: false,
  options: null,
  show: (options) => set({ visible: true, options }),
  hide: () => set({ visible: false }),
}));

export function showAppAlert(options: AppAlertOptions) {
  useAlertStore.getState().show(options);
}

const ICON_BY_TYPE: Record<AppAlertType, { Icon: typeof CheckCircleIcon; color: string }> = {
  success: { Icon: CheckCircleIcon, color: "#2AC659" },
  error: { Icon: XCircleIcon, color: "#E56D61" },
  warning: { Icon: ExclamationTriangleIcon, color: "#E7CA66" },
  info: { Icon: InformationCircleIcon, color: "#499FE8" },
};

export default function AppAlertHost() {
  const { visible, options, hide } = useAlertStore();
  const { theme, colors } = useTheme();
  if (!options) return null;

  const { type = "info", title, message, actions } = options;
  const { Icon, color } = ICON_BY_TYPE[type];
  const finalActions: AppAlertAction[] = actions?.length ? actions : [{ label: "OK", style: "default" }];
  const isLight = theme === "light";

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={hide}>
      <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.65)", justifyContent: "center", padding: 28 }}>
        <View style={{ backgroundColor: colors.surface, borderRadius: 20, borderWidth: 1, borderColor: colors.border, padding: 22 }}>
          <View style={{ alignItems: "center", marginBottom: 14 }}>
            <View
              style={{
                width: 52, height: 52, borderRadius: 26,
                backgroundColor: color + "20", alignItems: "center", justifyContent: "center",
              }}
            >
              <Icon size={28} color={color} />
            </View>
          </View>
          <Text style={{ color: colors.text, fontWeight: "800", fontSize: 17, textAlign: "center", marginBottom: message ? 8 : 0 }}>
            {title}
          </Text>
          {!!message && (
            <Text style={{ color: colors.subtext, fontSize: 13.5, textAlign: "left", lineHeight: 19 }}>{message}</Text>
          )}
          <View style={{ flexDirection: "row", gap: 10, marginTop: 20 }}>
            {finalActions.map((a, i) => (
              <TouchableOpacity
                key={i}
                activeOpacity={0.85}
                onPress={() => {
                  hide();
                  a.onPress?.();
                }}
                style={{
                  flex: 1, borderRadius: 999, paddingVertical: 12, alignItems: "center",
                  backgroundColor:
                    a.style === "destructive" ? "#E56D6120" : a.style === "cancel" ? "transparent" : "#E7CA66",
                  borderWidth: a.style === "cancel" ? 1 : 0,
                  borderColor: colors.border,
                }}
              >
                <Text
                  style={{
                    fontWeight: "700",
                    color: a.style === "destructive" ? "#E56D61" : a.style === "cancel" ? colors.subtext : "#111",
                  }}
                >
                  {a.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}
