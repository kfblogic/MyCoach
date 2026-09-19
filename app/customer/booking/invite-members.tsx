// customer/booking/invite-member.tsx
import { resolveCustomerCode } from "@lib/customer/resolveCustomerCode";
import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Image,
  Animated,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import HeaderActions from "@components/ui/BackChatHeader";
import { useLocalSearchParams, router } from "expo-router";
import { showAppAlert } from "@components/ui/AppAlert";
// Ikon paket Figma; nama lama dipertahankan sebagai alias agar JSX tak berubah.
import {
  CrossIcon as XMarkIcon,
  SessionMembersIcon as UserPlusIcon,
  UserFigmaIcon as UserCircleIcon,
} from "@lib/icons";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "@lib/supabase";
import { C } from "@components/auth/AuthTokens";

const BOOKING_TYPE = {
  couple: { title: "Couple", min: 1, max: 2 },
  group: { title: "Group", min: 3, max: 5 },
  corporate: { title: "Corporate", min: 5, max: 10 },
};

/* 
  ──────────────────────────────────────────
  Mock Fetch User Info by ID (replace later)
  ──────────────────────────────────────────
*/

function getInitials(name: string) {
  if (!name) return "User";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

async function fetchUserByCustomerCode(customerCode: string) {
  // 1. cari di tabel customer
  const { data: customer, error } = await resolveCustomerCode(customerCode);

  if (error) {
    logErrorToServer({
      error: error,
      tag: "InviteMember:fetchUserByCustomerCode"
    })
    throw new Error("Gagal mengambil data customer");
  }

  if (!customer) {
    throw new Error("Customer tidak ditemukan");
  }

  const userId = String(customer.id);

  // 2. ambil profile berdasarkan id (uuid)
  const { data: profile, error: pErr } = await supabase
    .from("profiles_public")
    .select("full_name, avatar_url")
    .eq("id", userId)
    .maybeSingle();

  if (pErr) {
    console.error("Error fetch profile:", pErr);
    throw new Error("Gagal mengambil profil customer");
  }

  const name = profile?.full_name || `Customer ${customerCode}`;
  const initials = getInitials(name);
  const avatar =
    profile?.avatar_url ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(initials)}`;

  return {
    id: userId,            // ← ini yang nanti masuk ke bookings.members.member_ids
    customerCode,
    name,
    avatar,
  };
}

export default function InviteMembers() {
  const { coachId, mode, packageId } = useLocalSearchParams<{
    coachId: string;
    packageId?: string;
    mode: "couple" | "group" | "corporate";
  }>();

  // Dibuka tanpa parameter mode valid (deep link / back stack) tidak boleh membuat layar crash.
  const modeInfo = BOOKING_TYPE[mode] ?? BOOKING_TYPE.couple;
  const [typedId, setTypedId] = useState("");
  const [members, setMembers] = useState<
    { id: string; customerCode: string; name: string; avatar: string }[]
  >([]);
  const [ownerCode, setOwnerCode] = useState<string | null>(null);

  const totalMembers = members.length + 1; // Owner + invited

  const scaleAnim = new Animated.Value(1);

  useEffect(() => {
    const loadOwnerCode = async () => {
      try {
        const { data: { user }, error } = await supabase.auth.getUser();
        if (error || !user) return;

        const { data, error: cErr } = await supabase
          .from("customer")
          .select("customer_id")
          .eq("id", user.id)
          .maybeSingle();

        if (!cErr && data?.customer_id) {
          setOwnerCode(String(data.customer_id));
        }
      } catch (e) {
        logErrorToServer({
          error: e,
          tag: "InviteMember:loadOwnerCode(catch)"
        })
      }
    };

    loadOwnerCode();
  }, []);


  const playBounce = () => {
    Animated.sequence([
      Animated.timing(scaleAnim, {
        toValue: 1.07,
        duration: 120,
        useNativeDriver: true,
      }),
      Animated.timing(scaleAnim, {
        toValue: 1,
        duration: 120,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const handleAdd = async () => {
    const code = typedId.trim();

    if (!code) return;

    // validasi: 4 digit angka
    if (!/^\d{4}$/.test(code)) {
      showAppAlert({ type: "error", title: "Format salah", message: "ID Customer harus 4 digit angka." });
      return;
    }

    // sudah ada di list?
    if (members.find((m) => m.customerCode === code)) {
      showAppAlert({ type: "warning", title: "Sudah ditambahkan", message: "Customer dengan ID ini sudah ada di daftar." });
      return;
    }

    if (totalMembers >= modeInfo.max) {
      showAppAlert({
        type: "warning",
        title: "Maksimal Anggota",
        message: `Mode ${modeInfo.title} maksimal ${modeInfo.max} orang.`,
      });
      return;
    }

    playBounce();

    try {
      const info = await fetchUserByCustomerCode(code);

      setMembers((prev) => [...prev, info]);
      setTypedId("");
    } catch (e: any) {
      logErrorToServer({
        error: e,
        tag: "InviteMembers:handleAdd",
      })
      showAppAlert({
        type: "error",
        title: "Tidak ditemukan",
        message: e?.message || "Customer dengan ID tersebut tidak ditemukan.",
      });
    }
  };


  const handleRemove = (id: string) => {
    setMembers(members.filter((m) => m.id !== id));
  };

  const handleContinue = async () => {
    if (totalMembers < modeInfo.min) {
      showAppAlert({
        type: "warning",
        title: "Jumlah Tidak Cukup",
        message: `Mode ${modeInfo.title} membutuhkan minimal ${modeInfo.min} orang.`,
      });
      return;
    }

    // Simpan ke AsyncStorage (supaya tetap ada walau param ilang)
    const payload = {
      mode,
      memberIds: members.map((m) => m.customerCode),
    };

    try {
      await AsyncStorage.setItem("booking_members", JSON.stringify(payload));
    } catch (e) {
      console.log("Failed save booking_members", e);
    }

    router.push({
      pathname: "/customer/booking",
      params: {
        coachId,
        mode,
        ...(packageId ? { packageId: String(packageId) } : {}),
      },
    });
  };


  return (
    <LinearGradient
      colors={[C.bg, C.bg]}
      style={{ flex: 1 }}
    >
      <View style={{ flex: 1, paddingHorizontal: wp(4), paddingTop: hp(12) }}>
        <HeaderActions backTo="back" onPressChat={() => router.push("/customer/message/CustomerChatList")} />

        <Text
          style={{
            color: "white",
            fontSize: wp(6.5),
            fontWeight: "700",
            marginTop: hp(3),
          }}
        >
          Invite Members – {modeInfo.title}
        </Text>

        <Text
          style={{
            color: "#A8A8A8",
            marginBottom: hp(2),
            fontSize: wp(3.6),
          }}
        >
          Minimal {modeInfo.min} orang • Maksimal {modeInfo.max} orang
        </Text>

        {/* Input */}
        <View
          style={{
            backgroundColor: "#2A2A2A",
            borderRadius: wp(3),
            padding: wp(4),
            borderWidth: 1,
            borderColor: "#444",
          }}
        >
          <Text style={{ color: "#CCCCCC", marginBottom: hp(1) }}>
            Masukkan ID Customer
          </Text>

          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              backgroundColor: "#1C1C1C",
              borderRadius: wp(2),
              paddingHorizontal: wp(3),
            }}
          >
            <TextInput
              value={typedId}
              onChangeText={setTypedId}
              placeholder="Contoh: 12345"
              placeholderTextColor="#777"
              keyboardType="number-pad"
              style={{
                flex: 1,
                color: "white",
                paddingVertical: hp(1.8),
                fontSize: wp(4),
              }}
            />

            <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
              <TouchableOpacity
                onPress={handleAdd}
                style={{
                  padding: wp(2),
                  borderRadius: 999,
                  backgroundColor: "#E7CA66",
                }}
              >
                <UserPlusIcon size={22} color="black" />
              </TouchableOpacity>
            </Animated.View>
          </View>
        </View>

        {/* Member List */}
        <ScrollView style={{ marginTop: hp(3), flex: 1 }}>
          <Text style={{ color: "#CCCCCC", marginBottom: hp(1) }}>
            Anggota:
          </Text>

          {/* Owner */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              padding: wp(4),
              backgroundColor: "rgba(255,255,255,0.05)",
              borderRadius: wp(3),
              borderWidth: 1,
              borderColor: "rgba(255,255,255,0.15)",
              marginBottom: hp(1),
            }}
          >
            <UserCircleIcon size={40} color="#E7CA66" />
            <View style={{ marginLeft: wp(3) }}>
              <Text
                style={{ color: "white", fontWeight: "600", fontSize: wp(4) }}
              >
                Kamu (Owner)
              </Text>
              <Text style={{ color: "#888", fontSize: wp(3) }}>
                ID: {ownerCode ?? "Otomatis"}
              </Text>

            </View>
          </View>

          {/* Invited Members */}
          {members.map((m) => (
            <View
              key={m.id}
              style={{
                flexDirection: "row",
                alignItems: "center",
                padding: wp(4),
                backgroundColor: "rgba(255,255,255,0.07)",
                borderRadius: wp(3),
                borderWidth: 1,
                borderColor: "rgba(255,255,255,0.1)",
                marginBottom: hp(1.5),
              }}
            >
              <Image
                source={{ uri: m.avatar }}
                style={{
                  width: wp(12),
                  height: wp(12),
                  borderRadius: wp(12),
                }}
              />

              <View style={{ flex: 1, marginLeft: wp(3) }}>
                <Text
                  style={{ color: "white", fontWeight: "600", fontSize: wp(4) }}
                >
                  {m.name}
                </Text>
                <Text style={{ color: "#BBB", fontSize: wp(3) }}>
                  ID: {m.customerCode}
                </Text>

              </View>

              <TouchableOpacity onPress={() => handleRemove(m.id)}>
                <XMarkIcon size={24} color="#ff4c4c" />
              </TouchableOpacity>
            </View>
          ))}
        </ScrollView>

        {/* Continue */}
        <TouchableOpacity
          onPress={handleContinue}
          disabled={totalMembers < modeInfo.min}
          style={{
            backgroundColor:
              totalMembers < modeInfo.min ? "#4A4A4A" : "#E7CA66",
            paddingVertical: hp(2),
            borderRadius: wp(3),
            marginBottom: hp(4),
          }}
        >
          <Text
            style={{
              textAlign: "center",
              color: totalMembers < modeInfo.min ? "#AAA" : "black",
              fontWeight: "700",
              fontSize: wp(4.5),
            }}
          >
            Lanjut Booking ({totalMembers}/{modeInfo.max})
          </Text>
        </TouchableOpacity>
      </View>
    </LinearGradient>
  );
}
