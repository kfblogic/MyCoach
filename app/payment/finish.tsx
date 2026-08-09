// app/midtrans/finish.tsx
import { useEffect } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { View, ActivityIndicator, Text } from "react-native";

export default function MidtransFinishBridge() {
  const router = useRouter();
  const { order_id } = useLocalSearchParams<{ order_id?: string }>();

  useEffect(() => {
    const raw = order_id || "";
    if (!raw) {
      router.replace("/customer");
      return;
    }

    if (raw.startsWith("BOOK-")) {
      const bookingId = raw.replace(/^BOOK-/, "");
      router.replace({
        pathname: "/customer/booking/result",
        params: { bookingId },
      });
      return;
    }

    if (raw.startsWith("PACK-")) {
      const packageOrderId = raw.replace(/^PACK-/, "");
      router.replace({
        pathname: "/customer/package/result",
        params: { packageOrderId },
      });
      return;
    }

    if (raw.startsWith("TOPUP-")) {
      router.replace({
        pathname: "/customer/point/topup/result",
        params: { orderId: raw },
      });
      return;
    }

    // fallback aman
    router.replace("/customer");
  }, [order_id]);

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: "#000",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <ActivityIndicator color="#E7CA66" />
      <Text style={{ color: "#E7CA66", marginTop: 8, fontSize: 12 }}>
        Menyelesaikan pembayaran…
      </Text>
    </View>
  );
}
