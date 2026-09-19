// components/ui/AppAlert.tsx
// Popup notifikasi tema gelap+gold konsisten (dark card + accent icon), pengganti
// Alert.alert() OS-native yang tampilannya beda per-platform & tidak sesuai desain app.
// Panggil showAppAlert({...}) dari mana saja (mirip Alert.alert) — host-nya (<AppAlertHost/>)
// dipasang sekali di root layout.
import React from "react";
import {
  View, Text, TouchableOpacity, Modal, ScrollView, Pressable,
  useWindowDimensions, Platform, StyleSheet,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { create } from "zustand";
import {
  CheckCircleIcon,
  XCircleIcon,
  WarningIcon as ExclamationTriangleIcon,
  InfoIcon as InformationCircleIcon,
} from "@lib/icons";
import { useTheme } from "@hooks/useTheme";
import { cw } from "@lib/responsive";
import { useModalOpen } from "@lib/modalStack";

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

/** Tinggi sentuh minimum yang direkomendasikan WCAG/HIG. */
const MIN_TOUCH = 48;

// iOS hanya bisa menampilkan SATU <Modal> native sekaligus: alert yang muncul saat modal lain
// terbuka tidak tampil sama sekali. Di iOS, saat ada modal terbuka, alert dirender inline di
// dalam modal teratas (lihat lib/ScaledModal.tsx) — Android mendukung modal bertumpuk.
const INLINE_ALERT_WHEN_MODAL_OPEN = Platform.OS === "ios";
const RawModal = Modal as any;

function AlertContent({ inline }: { inline?: boolean }) {
  const { visible, options, hide } = useAlertStore();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  if (!options || (inline && !visible)) return null;

  const { type = "info", title, message, actions } = options;
  const { Icon, color } = ICON_BY_TYPE[type];
  const finalActions: AppAlertAction[] = actions?.length ? actions : [{ label: "OK", style: "default" }];

  // Tombol ditumpuk vertikal begitu jumlahnya banyak atau labelnya panjang —
  // sebaris paksa membuat label seperti "Google Maps" terpotong di layar sempit.
  const longestLabel = finalActions.reduce((n, a) => Math.max(n, a.label.length), 0);
  const stacked = finalActions.length > 2 || longestLabel > 12;

  const cancelAction = finalActions.find((a) => a.style === "cancel");
  const cardWidth = Math.min(width - cw(12), 420);

  const runAction = (a: AppAlertAction) => {
    hide();
    a.onPress?.();
  };

  const body = (
      <Pressable
        accessibilityRole={Platform.OS === "ios" ? undefined : "none"}
        onPress={() => cancelAction && runAction(cancelAction)}
        style={{
          flex: 1,
          backgroundColor: "rgba(0,0,0,0.65)",
          justifyContent: "center",
          alignItems: "center",
          paddingHorizontal: cw(6),
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
        }}
      >
        {/* Pressable dalam menelan tap supaya klik di kartu tidak menutup dialog. */}
        <Pressable
          onPress={() => {}}
          accessible
          accessibilityViewIsModal
          accessibilityRole="alert"
          accessibilityLabel={message ? `${title}. ${message}` : title}
          style={{
            width: cardWidth,
            maxHeight: height - insets.top - insets.bottom - cw(10),
            backgroundColor: colors.surface,
            borderRadius: 20,
            borderWidth: 1,
            borderColor: colors.border,
            padding: cw(5.5),
          }}
        >
          <View style={{ alignItems: "center", marginBottom: cw(3.5) }}>
            <View
              style={{
                width: cw(13), height: cw(13), borderRadius: cw(6.5),
                backgroundColor: color + "20", alignItems: "center", justifyContent: "center",
              }}
            >
              <Icon size={cw(7)} color={color} />
            </View>
          </View>

          <Text
            maxFontSizeMultiplier={1.6}
            style={{
              color: colors.text, fontWeight: "800", fontSize: cw(4.4),
              textAlign: "center", marginBottom: message ? cw(2) : 0,
            }}
          >
            {title}
          </Text>

          {!!message && (
            // Pesan panjang (mis. detail error) tetap bisa dibaca penuh tanpa
            // kartunya melewati tinggi layar.
            <ScrollView
              style={{ flexGrow: 0 }}
              contentContainerStyle={{ paddingVertical: 2 }}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <Text
                maxFontSizeMultiplier={1.6}
                style={{ color: colors.subtext, fontSize: cw(3.5), textAlign: "left", lineHeight: cw(5) }}
              >
                {message}
              </Text>
            </ScrollView>
          )}

          <View
            style={{
              flexDirection: stacked ? "column" : "row",
              gap: cw(2.5),
              marginTop: cw(5),
            }}
          >
            {finalActions.map((a, i) => (
              <TouchableOpacity
                key={`${a.label}-${i}`}
                activeOpacity={0.85}
                onPress={() => runAction(a)}
                accessibilityRole="button"
                accessibilityLabel={a.label}
                style={{
                  flex: stacked ? undefined : 1,
                  minHeight: MIN_TOUCH,
                  borderRadius: 999,
                  paddingVertical: cw(3),
                  paddingHorizontal: cw(4),
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor:
                    a.style === "destructive" ? "#E56D6120" : a.style === "cancel" ? "transparent" : "#E7CA66",
                  borderWidth: a.style === "cancel" ? 1 : 0,
                  borderColor: colors.border,
                }}
              >
                <Text
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.4}
                  style={{
                    fontWeight: "700",
                    fontSize: cw(3.7),
                    color: a.style === "destructive" ? "#E56D61" : a.style === "cancel" ? colors.subtext : "#111",
                  }}
                >
                  {a.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </Pressable>
      </Pressable>
  );

  if (inline) {
    return (
      <View style={[StyleSheet.absoluteFill, { zIndex: 9999, elevation: 9999 }]} pointerEvents="box-none">
        {body}
      </View>
    );
  }

  return (
    <RawModal
      noTrack
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      // Tombol back Android & Esc menutup dialog hanya kalau memang ada jalan
      // keluar yang tidak merusak alur (aksi cancel / dialog satu tombol).
      onRequestClose={() => {
        if (cancelAction) runAction(cancelAction);
        else if (finalActions.length === 1) runAction(finalActions[0]);
      }}
    >
      {body}
    </RawModal>
  );
}

export default function AppAlertHost() {
  const modalOpen = useModalOpen();
  if (INLINE_ALERT_WHEN_MODAL_OPEN && modalOpen) return null;
  return <AlertContent />;
}

/** Dirender oleh modal teratas (lib/ScaledModal.tsx) agar alert tetap terlihat di iOS. */
export function InlineAppAlert() {
  if (!INLINE_ALERT_WHEN_MODAL_OPEN) return null;
  return <AlertContent inline />;
}
