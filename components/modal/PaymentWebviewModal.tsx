import React, { useRef, useState } from "react";
import { Modal, View, ActivityIndicator, TouchableOpacity, Text } from "react-native";
import { WebView } from "react-native-webview";
import { XMarkIcon } from "react-native-heroicons/solid";

type Props = {
  visible: boolean;
  redirectUrl: string | null;
  bookingId: string;
  onFinish: (bookingId: string) => void;
  onClose: () => void;
  title?: string;
};

const DEEP_LINK_PREFIX = "my-coach://payment/finish";
const WEB_FINISH_PREFIX = "https://your-domain.tld/payment/finish";

export const PaymentWebviewModal: React.FC<Props> = ({
  visible,
  redirectUrl,
  bookingId,
  onFinish,
  onClose,
  title = "Pembayaran Online",
}) => {
  const [loading, setLoading] = useState(true);
  const handledRef = useRef(false);

  if (!redirectUrl) return null;

  const handleExtractOrderId = (url: string) => {
    try {
      const q = url.split("?")[1] || "";
      const params = new URLSearchParams(q);
      return params.get("order_id") || "";
    } catch {
      const m = url.match(/order_id=([^&]+)/);
      return m?.[1] ?? "";
    }
  };

  const maybeHandleFinish = (url: string) => {
    if (handledRef.current) return false;

    if (url.startsWith(DEEP_LINK_PREFIX)) {
      handledRef.current = true;
      handleExtractOrderId(url);
      onFinish(bookingId);
      return true;
    }

    if (url.startsWith(WEB_FINISH_PREFIX)) {
      handledRef.current = true;
      onFinish(bookingId);
      return true;
    }

    return false;
  };

  const handleDone = () => {
    if (!handledRef.current) handledRef.current = true;
    onFinish(bookingId);
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={handleDone}>
      <View className="flex-1 bg-black/80 justify-center items-center px-3">
        <View
          className="bg-[#050505] rounded-2xl overflow-hidden border border-[#E7CA66]/40"
          style={{ width: "100%", maxWidth: 420, height: "75%" }}
        >
          <View className="flex-row items-center justify-between px-4 py-3 border-b border-[#222]">
            <Text className="text-[#E7CA66] font-semibold text-sm">{title}</Text>
            <TouchableOpacity
              onPress={() => {
                onClose();
                handleDone();
              }}
              className="p-1.5 rounded-full bg-[#E7CA66]/10 border border-[#E7CA66]/40"
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <XMarkIcon color="#E7CA66" size={18} />
            </TouchableOpacity>
          </View>

          <View className="flex-1">
            <WebView
              source={{ uri: redirectUrl }}
              onLoadStart={({ nativeEvent }) => {
                if (maybeHandleFinish(nativeEvent.url)) return;
              }}
              onNavigationStateChange={(navState) => {
                if (maybeHandleFinish(navState.url)) return;
              }}
              onShouldStartLoadWithRequest={(req) => {
                if (maybeHandleFinish(req.url)) return false;
                if (req.url.startsWith("http://") || req.url.startsWith("https://")) return true;
                return false;
              }}
              originWhitelist={["*"]}
              onLoadEnd={() => setLoading(false)}
              onError={(e) => {
                if (`${e.nativeEvent.description}`.includes("ERR_UNKNOWN_URL_SCHEME")) {
                  if (!handledRef.current) handleDone();
                }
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
