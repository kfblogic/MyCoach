import React from "react";
import { View, Text, Modal, TouchableOpacity, ActivityIndicator, Image, Linking } from "react-native";
import { WebView } from "react-native-webview";
import type { PreviewType } from "@hooks/useCertificatePreview";
import { useTheme } from "@hooks/useTheme";

type Props = {
  visible: boolean;
  loading: boolean;
  url: string | null;
  type: PreviewType;
  onClose: () => void;
  title?: string;
};

export default function CertificatePreviewModal({
  visible,
  loading,
  url,
  type,
  onClose,
  title = "Pratinjau Sertifikat",
}: Props) {
  const { colors } = useTheme();

  const openExternal = async () => {
    if (!url) return;
    await Linking.openURL(url);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View
        style={{
          flex: 1,
          backgroundColor: "rgba(0,0,0,0.8)",
          justifyContent: "center",
          alignItems: "center",
          paddingHorizontal: 16,
        }}
      >
        <View
          style={{
            width: "100%",
            maxWidth: 900,
            maxHeight: "80%",
            backgroundColor: colors.surface,
            borderRadius: 20,
            padding: 10,
            borderWidth: 1,
            borderColor: colors.border,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 8,
              paddingHorizontal: 4,
            }}
          >
            <Text style={{ color: "#E7CA66", fontSize: 12, fontWeight: "600" }}>{title}</Text>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Text style={{ color: "#9ca3af", fontSize: 18 }}>✕</Text>
            </TouchableOpacity>
          </View>

          <View style={{ flexGrow: 1, alignItems: "center", justifyContent: "center" }}>
            {loading ? (
              <View style={{ alignItems: "center", justifyContent: "center", paddingVertical: 24 }}>
                <ActivityIndicator size="small" color="#E7CA66" />
                <Text style={{ color: colors.subtext, fontSize: 11, marginTop: 6 }}>Memuat sertifikat...</Text>
              </View>
            ) : !url ? (
              <Text style={{ color: colors.subtext, fontSize: 11 }}>Tidak ada file.</Text>
            ) : type === "image" ? (
              <View
                style={{
                  width: "100%",
                  height: 420,
                  borderRadius: 12,
                  overflow: "hidden",
                  backgroundColor: colors.surfaceMuted,
                }}
              >
                <Image
                  key={url}
                  source={{ uri: url }}
                  style={{ width: "100%", height: "100%" }}
                  resizeMode="contain"
                />
              </View>
            ) : type === "pdf" ? (
              <View style={{ width: "100%", height: 420, borderRadius: 12, overflow: "hidden" }}>
                <WebView source={{ uri: url }} style={{ flex: 1 }} />
              </View>
            ) : (
              <View style={{ alignItems: "center", justifyContent: "center", paddingVertical: 24 }}>
                <Text style={{ color: colors.text, fontSize: 11, textAlign: "center", marginBottom: 10 }}>
                  Pratinjau langsung tidak tersedia untuk tipe file ini.
                </Text>
                <TouchableOpacity
                  onPress={openExternal}
                  style={{ paddingHorizontal: 16, paddingVertical: 8, borderRadius: 12, backgroundColor: "#E7CA66" }}
                >
                  <Text style={{ color: "#111", fontSize: 11, fontWeight: "600" }}>Buka Sertifikat</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}
