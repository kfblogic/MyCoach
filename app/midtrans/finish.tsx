// app/midtrans/finish.tsx
import { useEffect } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { View, ActivityIndicator, Text } from "react-native";

export default function MidtransFinishBridge() {
  const router = useRouter();
  const { order_id } = useLocalSearchParams<{ order_id?: string }>();

  useEffect(() => {
    // order_id berbentuk "BOOK-<booking_uuid>"
    const bookingId = (order_id || "").replace(/^BOOK-/, "");
    if (bookingId) {
      router.replace({
        pathname: "/customer/booking/result",
        params: { bookingId },
      });
    } else {
      // fallback aman
      router.replace("/customer");
    }
  }, [order_id]);

  return (
    <View style={{ flex: 1, backgroundColor: "#000", alignItems: "center", justifyContent: "center" }}>
      <ActivityIndicator color="#E7CA66" />
      <Text style={{ color: "#E7CA66", marginTop: 8, fontSize: 12 }}>
        Menyelesaikan pembayaran…
      </Text>
    </View>
  );
}
