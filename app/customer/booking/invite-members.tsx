import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Alert,
  Image,
  Animated,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import HeaderActions from "@components/ui/BackChatHeader";
import { useLocalSearchParams, router } from "expo-router";
import {
  XMarkIcon,
  UserPlusIcon,
  UserCircleIcon,
} from "react-native-heroicons/solid";

import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";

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
async function fetchUserInfo(userId: string) {
  return new Promise((resolve) =>
    setTimeout(() => {
      resolve({
        id: userId,
        name: "User " + userId,
        avatar: "https://i.pravatar.cc/150?u=" + userId,
      });
    }, 300)
  );
}

export default function InviteMembers() {
  const { coachId, mode } = useLocalSearchParams<{
    coachId: string;
    mode: "couple" | "group" | "corporate";
  }>();

  const modeInfo = BOOKING_TYPE[mode];
  const [typedId, setTypedId] = useState("");
  const [members, setMembers] = useState<
    { id: string; name: string; avatar: string }[]
  >([]);

  const totalMembers = members.length + 1; // Owner + invited

  const scaleAnim = new Animated.Value(1);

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
    if (!typedId.trim()) return;

    if (members.find((m) => m.id === typedId.trim())) {
      Alert.alert("Sudah ditambahkan");
      return;
    }

    if (totalMembers >= modeInfo.max) {
      Alert.alert(
        "Maksimal Anggota",
        `Mode ${modeInfo.title} maksimal ${modeInfo.max} orang.`
      );
      return;
    }

    playBounce();

    const info = await fetchUserInfo(typedId.trim());

    setMembers((prev) => [...prev, info as any]);
    setTypedId("");
  };

  const handleRemove = (id: string) => {
    setMembers(members.filter((m) => m.id !== id));
  };

  const handleContinue = () => {
    if (totalMembers < modeInfo.min) {
      Alert.alert(
        "Jumlah Tidak Cukup",
        `Mode ${modeInfo.title} membutuhkan minimal ${modeInfo.min} orang.`
      );
      return;
    }

    router.push({
      pathname: "/customer/booking",
      params: {
        coachId,
        mode,
        members: JSON.stringify(members.map((m) => m.id)),
      },
    });
  };

  return (
    <LinearGradient
      colors={["#000000", "#1C1B1B", "#0D0D0D"]}
      style={{ flex: 1 }}
    >
      <View style={{ flex: 1, paddingHorizontal: wp(4), paddingTop: hp(12) }}>
        <HeaderActions backTo="/customer/coach" />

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
              <Text style={{ color: "#888", fontSize: wp(3) }}>ID Otomatis</Text>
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
                <Text style={{ color: "#BBB", fontSize: wp(3) }}>ID: {m.id}</Text>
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
