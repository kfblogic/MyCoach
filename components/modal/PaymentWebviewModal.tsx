import React, { useEffect, useRef, useState } from "react";
import { Modal, View, ActivityIndicator, TouchableOpacity, Text, Alert, Linking } from "react-native";
import { WebView } from "react-native-webview";
import { XMarkIcon } from "react-native-heroicons/solid";

const DEEP_LINK_PREFIX = "my-coach://payment/finish";
const WEB_FINISH_PREFIX = "https://your-domain.tld/payment/finish";

export const PaymentWebviewModal = ({
  visible,
  redirectUrl,
  bookingId,
  onFinish,
  onClose,
  title = "Pembayaran Online",
}: {
  visible: boolean;
  redirectUrl: string | null;
  bookingId: string;
  onFinish: (bookingId: string) => void;
  onClose: () => void;
  title?: string;
}) => {
  const [loading, setLoading] = useState(true);
  const handledFinishRef = useRef(false);

  useEffect(() => {
    if (visible) {
      handledFinishRef.current = false;
      setLoading(true);
    }
  }, [visible, redirectUrl]);

  if (!visible || !redirectUrl) return null;

  const maybeHandleFinish = (url: string) => {
    if (handledFinishRef.current) return false;

    if (url.startsWith(DEEP_LINK_PREFIX) || url.startsWith(WEB_FINISH_PREFIX)) {
      handledFinishRef.current = true;
      onFinish(bookingId);
      return true;
    }
    return false;
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      presentationStyle="overFullScreen"   // iOS
      statusBarTranslucent                // Android
      hardwareAccelerated                 // Android
      onRequestClose={onClose}
    >
      <View className="flex-1 bg-black/80 justify-center items-center px-3">
        <View
          className="bg-[#050505] rounded-2xl overflow-hidden border border-[#E7CA66]/40"
          style={{ width: "100%", maxWidth: 420, height: "75%" }}
        >
          <View className="flex-row items-center justify-between px-4 py-3 border-b border-[#222]">
            <Text className="text-[#E7CA66] font-semibold text-sm">{title}</Text>

            <TouchableOpacity
              onPress={onClose}
              className="p-1.5 rounded-full bg-[#E7CA66]/10 border border-[#E7CA66]/40"
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <XMarkIcon color="#E7CA66" size={18} />
            </TouchableOpacity>
          </View>

          <View className="flex-1">
            <WebView
              source={{ uri: redirectUrl }}
              originWhitelist={["http://*", "https://*"]} // ✅ jangan allow *
              javaScriptEnabled
              domStorageEnabled
              setSupportMultipleWindows={false}
              onLoadStart={({ nativeEvent }) => {
                // console.log("PAY_WEBVIEW_LOAD_START", nativeEvent.url);
                if (maybeHandleFinish(nativeEvent.url)) return;
              }}
              onNavigationStateChange={(navState) => {
                // console.log("PAY_WEBVIEW_NAV", navState.url);
                if (maybeHandleFinish(navState.url)) return;
              }}
              onShouldStartLoadWithRequest={(req) => {
                // console.log("PAY_WEBVIEW_REQ", req.url);

                // ✅ jika finish url, stop & finish
                if (maybeHandleFinish(req.url)) return false;

                // ✅ kalau non-http(s), jangan bikin modal ketutup.
                // Buka eksternal aja.
                if (!req.url.startsWith("http://") && !req.url.startsWith("https://")) {
                  Linking.openURL(req.url).catch(() => { });
                  return false;
                }

                return true;
              }}
              onLoadEnd={() => setLoading(false)}
              onHttpError={() => {
                setLoading(false);
                Alert.alert("Gagal memuat", "Halaman pembayaran error. Coba lagi atau gunakan metode lain.");
              }}
              onError={(e) => {
                // ❌ PENTING: JANGAN panggil onFinish di sini!
                setLoading(false);
                console.log("PAY_WEBVIEW_ERROR", e.nativeEvent);
                Alert.alert(
                  "Tidak bisa membuka pembayaran",
                  "WebView gagal memuat halaman pembayaran. Coba lagi.",
                );
              }}
            />

            {loading && (
              <View className="absolute inset-0 items-center justify-center bg-black/20">
                <ActivityIndicator color="#E7CA66" />
                <Text className="text-[#E7CA66] text-xs mt-2">Memuat halaman pembayaran...</Text>
              </View>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
};
