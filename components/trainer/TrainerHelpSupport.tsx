// app/trainer/FAQ/TrainerHelpSupport.tsx
// Figma "Help & Support" — FAQ (search + accordion) / Contact Us (Email/WhatsApp/Instagram).
// Trainer-only rebuild (customer tetap pakai @ui/FAQScreen lama, tidak disentuh).
import React, { useMemo, useState } from "react";
import { View, Text, TouchableOpacity, ScrollView, TextInput, Linking, RefreshControl } from "react-native";
import { router } from "expo-router";
import { ArrowLeftIcon, ChevronDownIcon, ChevronUpIcon, ChevronRightIcon } from "react-native-heroicons/solid";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { C } from "@components/auth/AuthTokens";
import { SearchIcon, MailIcon, WhatsappIcon, InstagramIcon } from "@lib/icons";
import { useFaqRealtime } from "@hooks/useFaqRealtime";

const CONTACT_ROWS = [
  { key: "email", label: "Email", value: "support@mycoachid.com", Icon: MailIcon, onPress: () => Linking.openURL("mailto:support@mycoachid.com") },
  { key: "whatsapp", label: "WhatsApp", value: "+62 21 8129 7213", Icon: WhatsappIcon, onPress: () => Linking.openURL("https://wa.me/622181297213") },
  { key: "instagram", label: "Instagram", value: "@mycoachid", Icon: InstagramIcon, onPress: () => Linking.openURL("https://instagram.com/mycoachid") },
];

export default function TrainerHelpSupport() {
  const insets = useSafeAreaInsets();
  const { faqs, loading, error, reload } = useFaqRealtime("trainer");
  const [tab, setTab] = useState<"faq" | "contact">("faq");
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  };

  const visibleFaqs = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return faqs;
    return faqs.filter((f) => f.question.toLowerCase().includes(q));
  }, [faqs, search]);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: wp(6), paddingTop: insets.top + 12 }}>
        <TouchableOpacity activeOpacity={0.8} onPress={() => router.back()} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <ArrowLeftIcon size={wp(5)} color={C.textPrimary} />
        </TouchableOpacity>
        <Text style={{ color: C.textPrimary, fontSize: wp(4.6), marginLeft: wp(3) }}>Help & Support</Text>
      </View>

      <View style={{ flexDirection: "row", gap: 10, paddingHorizontal: wp(6), marginTop: hp(2.5), marginBottom: hp(2) }}>
        {(["faq", "contact"] as const).map((t) => {
          const active = tab === t;
          return (
            <TouchableOpacity
              key={t}
              onPress={() => setTab(t)}
              activeOpacity={0.85}
              style={{ paddingHorizontal: 18, paddingVertical: 9, borderRadius: 999, backgroundColor: active ? C.primary : C.surfaceAlt }}
            >
              <Text style={{ color: active ? C.bg : C.primary, fontWeight: "700", fontSize: wp(3.4) }}>{t === "faq" ? "FAQ" : "Contact Us"}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {tab === "contact" ? (
        <ScrollView contentContainerStyle={{ paddingHorizontal: wp(6), paddingBottom: hp(4) }} showsVerticalScrollIndicator={false}>
          {CONTACT_ROWS.map((row) => (
            <TouchableOpacity
              key={row.key}
              onPress={row.onPress}
              activeOpacity={0.85}
              style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: C.surface, borderRadius: 16, padding: 14, marginBottom: 12 }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <row.Icon size={22} color={C.primary} />
                <View>
                  <Text style={{ color: C.textPrimary, fontWeight: "600", fontSize: wp(3.7) }}>{row.label}</Text>
                  <Text style={{ color: C.textSecondary, fontSize: wp(3.2), marginTop: 2 }}>{row.value}</Text>
                </View>
              </View>
              <ChevronRightIcon size={16} color={C.textMuted} />
            </TouchableOpacity>
          ))}
        </ScrollView>
      ) : (
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: wp(6), paddingBottom: hp(4) }}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} colors={[C.primary]} />}
        >
          <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: C.surfaceAlt, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12, marginBottom: hp(2) }}>
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search question"
              placeholderTextColor={C.placeholder}
              style={{ flex: 1, color: C.textPrimary, fontSize: wp(3.6) }}
            />
            <SearchIcon size={18} color={C.primary} />
          </View>

          {loading && <Text style={{ color: C.textMuted, textAlign: "center", marginTop: hp(2) }}>Memuat FAQ...</Text>}
          {!!error && !loading && <Text style={{ color: C.error, textAlign: "center", marginTop: hp(2) }}>{error}</Text>}
          {!loading && !error && visibleFaqs.length === 0 && (
            <Text style={{ color: C.textMuted, textAlign: "center", marginTop: hp(2) }}>Tidak ada pertanyaan ditemukan.</Text>
          )}

          {visibleFaqs.map((item) => {
            const isOpen = expanded === item.id;
            return (
              <TouchableOpacity
                key={item.id}
                activeOpacity={0.9}
                onPress={() => setExpanded(isOpen ? null : item.id)}
                style={{ backgroundColor: C.surface, borderRadius: 16, padding: 16, marginBottom: 14 }}
              >
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <Text style={{ color: C.textPrimary, fontWeight: "600", fontSize: wp(3.8), flex: 1, paddingRight: 10, lineHeight: wp(5.2) }}>{item.question}</Text>
                  {isOpen ? <ChevronUpIcon size={18} color={C.textSecondary} /> : <ChevronDownIcon size={18} color={C.textSecondary} />}
                </View>
                {isOpen && (
                  <Text style={{ color: C.textSecondary, fontSize: wp(3.4), lineHeight: wp(4.8), marginTop: 10 }}>{item.answer}</Text>
                )}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}
