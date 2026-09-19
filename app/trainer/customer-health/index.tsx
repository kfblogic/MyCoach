// app/trainer/customer-health/index.tsx
import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import {
  UserFigmaIcon as UserCircleIcon,
  BookingsCompleteIcon as ClipboardDocumentCheckIcon,
  WarningIcon as ExclamationCircleIcon,
} from "@lib/icons";
import { widthPercentageToDP as wp } from "react-native-responsive-screen";
import { supabase } from "@lib/supabase";
import { useTheme } from "@hooks/useTheme";
import { useProfile } from "@hooks/useProfile";
import BackHeader from "@ui/BackHeader";
import { logErrorToServer } from "@lib/errorLogger";
import { C } from "@components/auth/AuthTokens";

type CustomerRow = {
  customerId: string;
  fullName: string | null;
  avatarUrl: string | null;
  hasHealth: boolean;
  lastBookingDate: string | null;
};

const formatDate = (d: string | null) => {
  if (!d) return "-";
  try {
    return new Date(d).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
  } catch {
    return d;
  }
};

export default function TrainerCustomerHealthList() {
  const router = useRouter();
  const { colors, theme } = useTheme();
  const { profile } = useProfile();
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [loading, setLoading] = useState(true);

  const isLight = theme === "light";
  const cardBg = isLight ? "#F9FAFB" : "#1A1A1A";
  const cardBorder = isLight ? "#E5E7EB" : "#2A2A2A";
  const textPrimary = isLight ? "#0a0a0a" : "#FFFFFF";
  const textSub = isLight ? "#6B7280" : "#888";

  useEffect(() => {
    if (!profile?.id) return;
    (async () => {
      setLoading(true);
      try {
        const { data: bookingRows, error: bookErr } = await supabase
          .from("bookings")
          .select("customer_id, created_at")
          .eq("trainer_id", profile.id)
          .order("created_at", { ascending: false });

        if (bookErr) {
          logErrorToServer({ error: bookErr, tag: "TrainerCustomerHealthList:fetchBookings" });
          setLoading(false);
          return;
        }

        // unique customer_id, keep latest booking date
        const customerMap = new Map<string, string>();
        for (const row of bookingRows ?? []) {
          if (!customerMap.has(row.customer_id)) {
            customerMap.set(row.customer_id, row.created_at);
          }
        }

        if (customerMap.size === 0) {
          setCustomers([]);
          setLoading(false);
          return;
        }

        const customerIds = Array.from(customerMap.keys());

        const [profilesRes, healthRes] = await Promise.all([
          supabase
            .from("profiles_public")
            .select("id, full_name, avatar_url")
            .in("id", customerIds),
          supabase
            .from("customer_health_profiles")
            .select("customer_id")
            .in("customer_id", customerIds),
        ]);

        const healthSet = new Set((healthRes.data ?? []).map((h: any) => h.customer_id));

        const rows: CustomerRow[] = (profilesRes.data ?? []).map((p: any) => ({
          customerId: p.id,
          fullName: p.full_name,
          avatarUrl: p.avatar_url,
          hasHealth: healthSet.has(p.id),
          lastBookingDate: customerMap.get(p.id) ?? null,
        }));

        // sort: has health first, then by latest booking
        rows.sort((a, b) => {
          if (a.hasHealth !== b.hasHealth) return a.hasHealth ? -1 : 1;
          return (b.lastBookingDate ?? "").localeCompare(a.lastBookingDate ?? "");
        });

        setCustomers(rows);
      } catch (error: any) {
        logErrorToServer({ error, tag: "TrainerCustomerHealthList:load" });
      } finally {
        setLoading(false);
      }
    })();
  }, [profile?.id]);

  return (
    <LinearGradient colors={[C.bg, C.bg]} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }} edges={["bottom", "left", "right"]}>
        <BackHeader title="Kesehatan Customer" backTo="/trainer" />

        <ScrollView
          contentContainerStyle={{ paddingHorizontal: wp(4), paddingBottom: 40, paddingTop: 8 }}
          showsVerticalScrollIndicator={false}
        >
          <Text style={{ color: textSub, fontSize: 13, marginBottom: 16, lineHeight: 18 }}>
            Semua customer yang pernah booking dengan Anda. Tap untuk lihat data kesehatan dan riwayat latihan.
          </Text>

          {loading ? (
            <View style={{ alignItems: "center", paddingTop: 60 }}>
              <ActivityIndicator color="#E7CA66" size="large" />
            </View>
          ) : customers.length === 0 ? (
            <View
              style={{
                alignItems: "center",
                paddingVertical: 48,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: cardBorder,
                backgroundColor: cardBg,
              }}
            >
              <UserCircleIcon color="#E7CA66" size={40} />
              <Text style={{ color: textPrimary, fontWeight: "700", fontSize: 16, marginTop: 12 }}>
                Belum ada customer
              </Text>
              <Text style={{ color: textSub, fontSize: 13, marginTop: 6, textAlign: "center" }}>
                Data customer akan muncul setelah ada booking masuk.
              </Text>
            </View>
          ) : (
            customers.map((c) => (
              <TouchableOpacity
                key={c.customerId}
                activeOpacity={0.85}
                onPress={() =>
                  router.push({
                    pathname: "/trainer/customer-health/[customerId]",
                    params: { customerId: c.customerId },
                  })
                }
                style={{
                  backgroundColor: cardBg,
                  borderColor: cardBorder,
                  borderWidth: 1,
                  borderRadius: 16,
                  padding: 16,
                  marginBottom: 12,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 14,
                }}
              >
                {/* Avatar */}
                <View
                  style={{
                    width: 46,
                    height: 46,
                    borderRadius: 23,
                    backgroundColor: "#E7CA66",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Text style={{ color: "#0a0a0a", fontWeight: "800", fontSize: 18 }}>
                    {(c.fullName ?? "?").charAt(0).toUpperCase()}
                  </Text>
                </View>

                {/* Info */}
                <View style={{ flex: 1 }}>
                  <Text style={{ color: textPrimary, fontWeight: "700", fontSize: 15 }}>
                    {c.fullName ?? "Customer"}
                  </Text>
                  <Text style={{ color: textSub, fontSize: 12, marginTop: 2 }}>
                    Booking terakhir: {formatDate(c.lastBookingDate)}
                  </Text>
                </View>

                {/* Badge */}
                <View
                  style={{
                    backgroundColor: c.hasHealth ? "#22c55e22" : "#6B728022",
                    borderRadius: 8,
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 4,
                  }}
                >
                  {c.hasHealth ? (
                    <ClipboardDocumentCheckIcon color="#22c55e" size={14} />
                  ) : (
                    <ExclamationCircleIcon color="#9CA3AF" size={14} />
                  )}
                  <Text
                    style={{
                      color: c.hasHealth ? "#22c55e" : "#9CA3AF",
                      fontSize: 11,
                      fontWeight: "700",
                    }}
                  >
                    {c.hasHealth ? "Ada Data" : "Belum Ada"}
                  </Text>
                </View>
              </TouchableOpacity>
            ))
          )}
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}
