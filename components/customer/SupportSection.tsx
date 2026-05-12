import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Linking,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { FadeInDown } from "react-native-reanimated";
import {
  GlobeAltIcon,
  ChatBubbleLeftRightIcon,
  ShieldCheckIcon,
  CurrencyDollarIcon,
  DocumentTextIcon,
} from "react-native-heroicons/solid";

const WEBSITE_URL = "https://mycoachid.com";
const INSTAGRAM_URL = "https://www.instagram.com/mycoach.id";

interface Props {
  onOpenTNC?: (type: "training" | "payment") => void;
}

const SupportSection = ({ onOpenTNC }: Props) => {
  const openLink = (url: string) => {
    Linking.openURL(url).catch((err) =>
      console.error("Failed to open URL:", err)
    );
  };

  return (
    <Animated.View
      entering={FadeInDown.delay(360).duration(650)}
      style={{ marginTop: 32 }}
    >
      {/* Section Title */}
      <Text
        style={{
          color: "#fff",
          fontSize: 20,
          fontWeight: "600",
          marginBottom: 16,
        }}
      >
        Support & Connect 💬
      </Text>

      {/* Support Cards Container */}
      <View style={{ gap: 12 }}>
        {/* Website Card */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => openLink(WEBSITE_URL)}
        >
          <LinearGradient
            colors={["rgba(231,202,102,0.12)", "rgba(231,202,102,0.04)"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              borderRadius: 18,
              padding: 18,
              borderWidth: 1,
              borderColor: "rgba(231,202,102,0.15)",
              flexDirection: "row",
              alignItems: "center",
            }}
          >
            <View
              style={{
                width: 48,
                height: 48,
                borderRadius: 14,
                backgroundColor: "rgba(231,202,102,0.15)",
                alignItems: "center",
                justifyContent: "center",
                marginRight: 14,
              }}
            >
              <GlobeAltIcon size={24} color="#E7CA66" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: "#fff", fontSize: 15, fontWeight: "700" }}>
                Visit MyCoach
              </Text>
              <Text
                style={{ color: "rgba(255,255,255,0.55)", fontSize: 12, marginTop: 3 }}
              >
                Explore our website for more info & support
              </Text>
            </View>
            <View
              style={{
                width: 32, height: 32, borderRadius: 10,
                backgroundColor: "rgba(255,255,255,0.06)",
                alignItems: "center", justifyContent: "center",
              }}
            >
              <Text style={{ color: "#E7CA66", fontSize: 16 }}>→</Text>
            </View>
          </LinearGradient>
        </TouchableOpacity>

        {/* Instagram Card */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => openLink(INSTAGRAM_URL)}
        >
          <LinearGradient
            colors={["rgba(225,48,108,0.12)", "rgba(131,58,180,0.08)"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              borderRadius: 18,
              padding: 18,
              borderWidth: 1,
              borderColor: "rgba(225,48,108,0.15)",
              flexDirection: "row",
              alignItems: "center",
            }}
          >
            <View style={{ width: 48, height: 48, borderRadius: 14, marginRight: 14 }}>
              <LinearGradient
                colors={["#833AB4", "#E1306C", "#F77737"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{
                  width: 48, height: 48, borderRadius: 14,
                  alignItems: "center", justifyContent: "center",
                }}
              >
                <ChatBubbleLeftRightIcon size={22} color="#fff" />
              </LinearGradient>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: "#fff", fontSize: 15, fontWeight: "700" }}>
                Follow @mycoach.id
              </Text>
              <Text
                style={{ color: "rgba(255,255,255,0.55)", fontSize: 12, marginTop: 3 }}
              >
                Tips, promo & community updates on Instagram
              </Text>
            </View>
            <View
              style={{
                width: 32, height: 32, borderRadius: 10,
                backgroundColor: "rgba(255,255,255,0.06)",
                alignItems: "center", justifyContent: "center",
              }}
            >
              <Text style={{ color: "#E1306C", fontSize: 16 }}>→</Text>
            </View>
          </LinearGradient>
        </TouchableOpacity>
      </View>

      {/* TNC Section */}
      <Text
        style={{
          color: "#fff",
          fontSize: 20,
          fontWeight: "600",
          marginTop: 28,
          marginBottom: 16,
        }}
      >
        Terms & Conditions 📋
      </Text>

      <View style={{ gap: 12 }}>
        {/* TNC Pelatihan */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => onOpenTNC?.("training")}
        >
          <View
            style={{
              borderRadius: 18,
              padding: 18,
              borderWidth: 1,
              borderColor: "rgba(231,202,102,0.12)",
              backgroundColor: "rgba(255,255,255,0.03)",
              flexDirection: "row",
              alignItems: "center",
            }}
          >
            <View
              style={{
                width: 48, height: 48, borderRadius: 14,
                backgroundColor: "rgba(231,202,102,0.1)",
                alignItems: "center", justifyContent: "center", marginRight: 14,
              }}
            >
              <ShieldCheckIcon size={22} color="#E7CA66" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: "#fff", fontSize: 14, fontWeight: "700" }}>
                S&K Pelatihan
              </Text>
              <Text
                style={{ color: "rgba(255,255,255,0.45)", fontSize: 11, marginTop: 3, lineHeight: 16 }}
              >
                Booking, pelaksanaan, pembatalan, reschedule, dan rating
              </Text>
            </View>
            <View
              style={{
                width: 32, height: 32, borderRadius: 10,
                backgroundColor: "rgba(231,202,102,0.08)",
                alignItems: "center", justifyContent: "center",
              }}
            >
              <DocumentTextIcon size={16} color="#E7CA66" />
            </View>
          </View>
        </TouchableOpacity>

        {/* TNC Pembayaran */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => onOpenTNC?.("payment")}
        >
          <View
            style={{
              borderRadius: 18,
              padding: 18,
              borderWidth: 1,
              borderColor: "rgba(96,165,250,0.12)",
              backgroundColor: "rgba(255,255,255,0.03)",
              flexDirection: "row",
              alignItems: "center",
            }}
          >
            <View
              style={{
                width: 48, height: 48, borderRadius: 14,
                backgroundColor: "rgba(96,165,250,0.1)",
                alignItems: "center", justifyContent: "center", marginRight: 14,
              }}
            >
              <CurrencyDollarIcon size={22} color="#60A5FA" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: "#fff", fontSize: 14, fontWeight: "700" }}>
                S&K Pembayaran & Refund
              </Text>
              <Text
                style={{ color: "rgba(255,255,255,0.45)", fontSize: 11, marginTop: 3, lineHeight: 16 }}
              >
                Metode pembayaran, harga, pengembalian dana, dan dispute
              </Text>
            </View>
            <View
              style={{
                width: 32, height: 32, borderRadius: 10,
                backgroundColor: "rgba(96,165,250,0.08)",
                alignItems: "center", justifyContent: "center",
              }}
            >
              <DocumentTextIcon size={16} color="#60A5FA" />
            </View>
          </View>
        </TouchableOpacity>
      </View>

      {/* Footer */}
      <View style={{ marginTop: 24, alignItems: "center", paddingBottom: 8 }}>
        <View
          style={{
            width: 40, height: 2, backgroundColor: "rgba(255,255,255,0.08)",
            borderRadius: 1, marginBottom: 12,
          }}
        />
        <Text
          style={{
            color: "rgba(255,255,255,0.25)", fontSize: 11,
            fontWeight: "500", letterSpacing: 1,
          }}
        >
          MYCOACH © 2025
        </Text>
      </View>
    </Animated.View>
  );
};

export default SupportSection;
