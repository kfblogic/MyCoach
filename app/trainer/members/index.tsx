// app/trainer/members/index.tsx
import React, { useMemo, useState } from "react";
import { View, Text, TextInput, TouchableOpacity, Image, ScrollView, ActivityIndicator, RefreshControl } from "react-native";
import { MagnifyingGlassIcon } from "react-native-heroicons/outline";
import { router } from "expo-router";
import HeaderActions from "@ui/BackChatHeader";
import { useTrainerBookingsRealtime } from "@hooks/trainer/useTrainerBookingsRealtime";
import { useTrainerChatList } from "@hooks/trainer/useTrainerChatList";
import { C, F } from "@components/auth/AuthTokens";
import { ChatIcon, AddIcon } from "@lib/icons";

export default function MembersScreen() {
  const { bookings, loading, reload } = useTrainerBookingsRealtime();
  const { chats } = useTrainerChatList();
  const chatByCustomer = useMemo(() => new Map(chats.map((c) => [c.customerId, c])), [chats]);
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
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: 50, paddingHorizontal: 16 }}>
      <HeaderActions backTo="/trainer" title="Members" hideChat forceDark />
      <View style={{ height: 56 }} />

      <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: C.surface, borderRadius: 12, paddingHorizontal: 14, marginBottom: 16 }}>
        <TextInput
          placeholder="Search Members"
          placeholderTextColor={C.placeholder}
          value={search}
          onChangeText={setSearch}
          style={{ flex: 1, color: C.textPrimary, paddingVertical: 12, fontFamily: F.body }}
        />
        <MagnifyingGlassIcon size={18} color={C.primary} />
      </View>

      {loading ? (
        <ActivityIndicator color={C.primary} style={{ marginTop: 20 }} />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} colors={[C.primary]} />}
        >
          {members.length === 0 ? (
            <Text style={{ color: C.textSecondary, textAlign: "center", marginTop: 20 }}>No members yet.</Text>
          ) : (
            members.map((m) => {
              // Beda ikon: sudah ada percakapan (chat.svg, gold) vs belum pernah chat (add.svg, abu-abu, "mulai chat").
              const hasChat = !!chatByCustomer.get(m.id) && !chatByCustomer.get(m.id)!.isNew;
              return (
                <TouchableOpacity
                  key={m.id}
                  onPress={() => router.push(`/trainer/members/${m.id}?name=${encodeURIComponent(m.name)}&avatar=${encodeURIComponent(m.avatar ?? "")}`)}
                  style={{ flexDirection: "row", alignItems: "center", backgroundColor: C.surface, borderRadius: 14, padding: 12, marginBottom: 10 }}
                >
                  <Image
                    source={{ uri: m.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(m.name)}&background=2b2b2b&color=facc15` }}
                    style={{ width: 44, height: 44, borderRadius: 22, marginRight: 12 }}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: C.textPrimary, fontWeight: "700" }}>{m.name}</Text>
                    {m.isActive ? (
                      <Text style={{ color: C.success, fontSize: 12, marginTop: 2 }}>Active</Text>
                    ) : (
                      <Text style={{ color: C.textSecondary, fontSize: 12, marginTop: 2 }}>
                        {m.lastSession ? `Last Session ${new Date(m.lastSession).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "2-digit" })}` : "-"}
                      </Text>
                    )}
                  </View>
                  {hasChat ? <ChatIcon size={20} color={C.primary} /> : <AddIcon size={18} color={C.textMuted} />}
                </TouchableOpacity>
              );
            })
          )}
        </ScrollView>
      )}
    </View>
  );
}
