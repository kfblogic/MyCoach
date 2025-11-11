// components/modal/MidtransWebviewModal.tsx
import React, { useState } from "react";
import {
  Modal,
  View,
  ActivityIndicator,
  TouchableOpacity,
  Text,
} from "react-native";
import { WebView } from "react-native-webview";
import { XMarkIcon } from "react-native-heroicons/solid";

type Props = {
  visible: boolean;
  redirectUrl: string | null;
  bookingId: string;                  // <=== tambahin ini
  onFinish: (bookingId: string) => void;
  onClose: () => void;                // dipanggil kalau user cancel
};

export const MidtransWebviewModal: React.FC<Props> = ({
  visible,
  redirectUrl,
  bookingId,
  onFinish,
  onClose,
}) => {
  const [loading, setLoading] = useState(true);

  if (!redirectUrl) return null;

  const handleDone = () => {
    // setelah user selesai / close → kita bawa ke result screen
    onFinish(bookingId);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={handleDone} // back Android = selesai flow
    >
      <View className="flex-1 bg-black/80 justify-center items-center px-3">
        <View
          className="bg-[#050505] rounded-2xl overflow-hidden border border-[#E7CA66]/40"
          style={{
            width: "100%",
            maxWidth: 420,
            height: "75%",
          }}
        >
          {/* Header */}
          <View className="flex-row items-center justify-between px-4 py-3 border-b border-[#222]">
            <Text className="text-[#E7CA66] font-semibold text-sm">
              Pembayaran dengan Midtrans
            </Text>
            <TouchableOpacity
              // kalau X diklik → anggap selesai & cek status di result
              onPress={handleDone}
              className="p-1.5 rounded-full bg-[#E7CA66]/10 border border-[#E7CA66]/40"
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <XMarkIcon color="#E7CA66" size={18} />
            </TouchableOpacity>
          </View>

          {/* WebView */}
          <View className="flex-1">
            <WebView
              source={{ uri: redirectUrl }}
              onLoadEnd={() => setLoading(false)}
              onShouldStartLoadWithRequest={(req) => {
                const url = req.url;
                console.log("MIDTRANS URL:", url);

                // Kalau suatu saat Midtrans bener2 nge-call deep link kita:
                if (url.startsWith("my-coach://midtrans/finish")) {
                  // Di sini sebenernya kita sudah tau bookingId dari props
                  handleDone();
                  return false;
                }

                return true;
              }}
            />

            {loading && (
              <View className="absolute inset-0 items-center justify-center bg-black/20">
                <ActivityIndicator color="#E7CA66" />
                <Text className="text-[#E7CA66] text-xs mt-2">
                  Memuat halaman pembayaran...
                </Text>
              </View>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
};
