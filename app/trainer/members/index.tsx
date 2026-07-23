// app/trainer/members/index.tsx
import React, { useMemo, useState } from "react";
import { View, Text, TextInput, TouchableOpacity, Image, ScrollView, ActivityIndicator, RefreshControl } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { MagnifyingGlassIcon, ChatBubbleOvalLeftIcon } from "react-native-heroicons/outline";
import { router } from "expo-router";
import HeaderActions from "@ui/BackChatHeader";
import { useTheme } from "@hooks/useTheme";
import { useTrainerBookingsRealtime } from "@hooks/trainer/useTrainerBookingsRealtime";

export default function MembersScreen() {
  const { colors } = useTheme();
  const { bookings, loading, reload } = useTrainerBookingsRealtime();
  const [search, setSearch] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  };

  const members = useMemo(() => {
    const map = new Map<string, { id: string; name: string; avatar: string | null; isActive: boolean; lastSession: string | null }>();
    bookings
      .filter((b) => ["completed", "ongoing", "upcoming"].includes(b.status_group))
      .forEach((b) => {
        const existing = map.get(b.customer_id);
        const isActive = b.status_group === "ongoing" || b.status_group === "upcoming";
        const lastDate = b.sessions.length ? b.sessions.map((s) => s.date).sort().slice(-1)[0] : null;
        if (!existing) {
          map.set(b.customer_id, { id: b.customer_id, name: b.customer_name, avatar: b.customer_avatar_url, isActive, lastSession: lastDate });
        } else {
          if (isActive) existing.isActive = true;
          if (lastDate && (!existing.lastSession || lastDate > existing.lastSession)) existing.lastSession = lastDate;
        }
      });
    return Array.from(map.values())
      .filter((m) => m.name.toLowerCase().includes(search.toLowerCase()))
      .sort((a, b) => (a.name > b.name ? 1 : -1));
  }, [bookings, search]);

  return (
    <LinearGradient colors={colors.gradient} style={{ flex: 1, paddingTop: 50, paddingHorizontal: 16 }}>
      <HeaderActions backTo="/trainer" title="Members" hideChat />
      <View style={{ height: 56 }} />

      <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: colors.surface, borderRadius: 12, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14, marginBottom: 16 }}>
        <TextInput
          placeholder="Search Members"
          placeholderTextColor={colors.placeholder}
          value={search}
          onChangeText={setSearch}
          style={{ flex: 1, color: colors.text, paddingVertical: 12 }}
        />
        <MagnifyingGlassIcon size={18} color="#E7CA66" />
      </View>

      {loading ? (
        <ActivityIndicator color="#E7CA66" style={{ marginTop: 20 }} />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#E7CA66" colors={["#E7CA66"]} />}
        >
          {members.length === 0 ? (
            <Text style={{ color: colors.subtext, textAlign: "center", marginTop: 20 }}>Belum ada member.</Text>
          ) : (
            members.map((m) => (
              <TouchableOpacity
                key={m.id}
                onPress={() => router.push(`/trainer/members/${m.id}?name=${encodeURIComponent(m.name)}&avatar=${encodeURIComponent(m.avatar ?? "")}`)}
                style={{ flexDirection: "row", alignItems: "center", backgroundColor: colors.surface, borderRadius: 14, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: colors.border }}
              >
                <Image
                  source={{ uri: m.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(m.name)}&background=2b2b2b&color=facc15` }}
                  style={{ width: 44, height: 44, borderRadius: 22, marginRight: 12 }}
                />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.text, fontWeight: "700" }}>{m.name}</Text>
                  {m.isActive ? (
                    <Text style={{ color: "#2AC659", fontSize: 12, marginTop: 2 }}>Active</Text>
                  ) : (
                    <Text style={{ color: colors.subtext, fontSize: 12, marginTop: 2 }}>
                      {m.lastSession ? `Last Session ${new Date(m.lastSession).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "2-digit" })}` : "-"}
                    </Text>
                  )}
                </View>
                <ChatBubbleOvalLeftIcon size={20} color="#E7CA66" />
              </TouchableOpacity>
            ))
          )}
        </ScrollView>
      )}
    </LinearGradient>
  );
}
