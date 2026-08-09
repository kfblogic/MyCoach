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
      // Pembelian paket lewat Pakasir menulis ke tabel `payments`
      // (package_session_id), sedangkan layar /customer/package/result masih
      // membaca tabel lama `package_payments` milik alur Midtrans — jadi
      // hasilnya dilihat langsung di daftar paket.
      router.replace("/customer/package-sessions");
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
