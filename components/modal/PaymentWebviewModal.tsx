import React, { useEffect, useRef, useState } from "react";
import { Modal, View, ActivityIndicator, TouchableOpacity, Text, Linking } from "react-native";
import { WebView } from "react-native-webview";
import { XMarkIcon } from "react-native-heroicons/solid";
import { showAppAlert } from "@components/ui/AppAlert";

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

  const finishOnce = () => {
    if (handledFinishRef.current) return;
    handledFinishRef.current = true;
    onFinish(bookingId);
  };

  const maybeHandleFinishUrl = (url: string) => {
    // ✅ jangan full bergantung ke ini, hanya bonus trigger
    if (!url) return false;

    const u = String(url);

    // selain prefix, kadang midtrans pakai callback/finish dengan query
    if (u.startsWith(DEEP_LINK_PREFIX) || u.startsWith(WEB_FINISH_PREFIX)) {
      finishOnce();
      return true;
    }

    // BONUS: kalau kamu punya endpoint finish lain, bisa tambah pattern:
    // if (u.includes("transaction_status=") || u.includes("/finish")) { ... }

    return false;
  };

  const handleClose = () => {
    // ✅ saat user menutup modal, kita tetap verifikasi status pembayaran
    finishOnce();
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      presentationStyle="overFullScreen"
      statusBarTranslucent
      hardwareAccelerated
      onRequestClose={handleClose}
    >
      <View className="flex-1 bg-black/80 justify-center items-center px-3">
        <View
          className="bg-[#050505] rounded-2xl overflow-hidden border border-[#E7CA66]/40"
          style={{ width: "100%", maxWidth: 420, height: "75%" }}
        >
          <View className="flex-row items-center justify-between px-4 py-3 border-b border-[#222]">
            <Text className="text-[#E7CA66] font-semibold text-sm">{title}</Text>

            <TouchableOpacity
              onPress={handleClose}
              className="p-1.5 rounded-full bg-[#E7CA66]/10 border border-[#E7CA66]/40"
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <XMarkIcon color="#E7CA66" size={18} />
            </TouchableOpacity>
          </View>

          <View className="flex-1">
            <WebView
              source={{ uri: redirectUrl }}
              originWhitelist={["http://*", "https://*"]}
              javaScriptEnabled
              domStorageEnabled
              setSupportMultipleWindows={false}
              onLoadStart={({ nativeEvent }) => {
                if (maybeHandleFinishUrl(nativeEvent.url)) return;
              }}
              onNavigationStateChange={(navState) => {
                if (maybeHandleFinishUrl(navState.url)) return;
              }}
              onShouldStartLoadWithRequest={(req) => {
                if (maybeHandleFinishUrl(req.url)) return false;

                if (!req.url.startsWith("http://") && !req.url.startsWith("https://")) {
                  Linking.openURL(req.url).catch(() => {});
                  return false;
                }
                return true;
              }}
              onLoadEnd={() => setLoading(false)}
              onHttpError={() => {
                setLoading(false);
                showAppAlert({ type: "error", title: "Gagal memuat", message: "Halaman pembayaran error. Coba lagi atau gunakan metode lain." });
              }}
              onError={(e) => {
                setLoading(false);
                console.log("PAY_WEBVIEW_ERROR", e.nativeEvent);
                showAppAlert({ type: "error", title: "Tidak bisa membuka pembayaran", message: "WebView gagal memuat halaman pembayaran. Coba lagi." });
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
