// components/ui/FAQScreen.tsx
// Figma_Customer/Profile/Help & Support/{FAQ,Contact Us}.png (desain trainer sama).
// Layar sengaja minimal: pill tab FAQ/Contact Us, search, lalu daftar accordion.
// Hero card gold, chip kategori, carousel "Trending FAQs", dan kotak feedback
// versi lama DIHAPUS — tidak ada di Figma dan tombol feedback-nya pun tidak
// mengirim ke mana pun (memanggil `alert()` lalu mengosongkan field).
import React, { useMemo, useState } from "react";
import {
  KeyboardAvoidingView,
  Linking,
  Platform,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { heightPercentageToDP as hp } from "react-native-responsive-screen";

import HeaderActions, { useHeaderContentTop } from "@ui/BackChatHeader";
import { useFaqRealtime } from "@hooks/useFaqRealtime";
import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import { svgIcon, MailIcon, WhatsappIcon, InstagramIcon } from "@lib/icons";
import SearchSvg from "@icons/search.svg";
import ChatSvg from "@icons/chat.svg";
import ChevronDownSvg from "@icons/chevron-down.svg";
import ChevronUpSvg from "@icons/chevron-up.svg";
import ChevronRightSvg from "@icons/chevron-right.svg";

const SearchIcon = svgIcon(SearchSvg);
const ChatIcon = svgIcon(ChatSvg);
const ChevronDownIcon = svgIcon(ChevronDownSvg);
const ChevronUpIcon = svgIcon(ChevronUpSvg);
const ChevronRightIcon = svgIcon(ChevronRightSvg);

const H_PAD = cw(4.3);

interface FAQReusableProps {
  role: "trainer" | "customer";
}

// TODO(kontak): nomor & handle masih placeholder, ganti dengan milik MyCoach.
const CONTACT_ROWS = [
  {
    key: "email",
    label: "Email",
    value: "support@mycoachid.com",
    Icon: MailIcon,
    url: "mailto:support@mycoachid.com",
  },
  {
    key: "whatsapp",
    label: "WhatsApp",
    value: "+62 21 8129 7213",
    Icon: WhatsappIcon,
    url: "https://wa.me/622181297213",
  },
  {
    key: "instagram",
    label: "Instagram",
    value: "@mycoachid",
    Icon: InstagramIcon,
    url: "https://instagram.com/mycoachid",
  },
];

const FAQReusable: React.FC<FAQReusableProps> = ({ role }) => {
  const router = useRouter();
  const headerTop = useHeaderContentTop();
  const { faqs, loading, error, reload } = useFaqRealtime(role);

  const [expanded, setExpanded] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<"faq" | "contact">("faq");
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await reload();
    } finally {
      setRefreshing(false);
    }
  };

  const visibleFAQ = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = faqs ?? [];
    if (!q) return list;
    return list.filter(
      (item) =>
        item.question.toLowerCase().includes(q) || item.answer.toLowerCase().includes(q)
    );
  }, [faqs, search]);

  const csRoute = role === "trainer" ? "/trainer/FAQ/customerservice" : "/customer/FAQ/customerservice";

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <HeaderActions backTo="back" title="Help & Support" hideChat forceDark />

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: H_PAD, paddingTop: headerTop, paddingBottom: hp("8%") }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={C.primary} colors={[C.primary]} />
          }
        >
          {/* Pill tabs */}
          <View style={{ flexDirection: "row", gap: cw(2.6) }}>
            {(["faq", "contact"] as const).map((t) => {
              const active = activeTab === t;
              return (
                <TouchableOpacity
                  key={t}
                  activeOpacity={0.9}
                  onPress={() => setActiveTab(t)}
                  style={{
                    backgroundColor: active ? C.primarySurface : C.surface,
                    borderRadius: cw(2.2),
                    paddingHorizontal: cw(4.6),
                    paddingVertical: cw(2.4),
                  }}
                >
                  <Text
                    style={{
                      fontFamily: active ? F.bodySemiBold : F.body,
                      fontSize: cw(3.5),
                      color: active ? C.primary : C.textMuted,
                    }}
                  >
                    {t === "faq" ? "FAQ" : "Contact Us"}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {activeTab === "faq" ? (
            <>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  backgroundColor: C.surface,
                  borderRadius: cw(2.6),
                  paddingHorizontal: cw(4),
                  marginTop: hp("2%"),
                }}
              >
                <TextInput
                  value={search}
                  onChangeText={setSearch}
                  placeholder="Search question"
                  placeholderTextColor={C.placeholder}
                  style={{
                    flex: 1,
                    paddingVertical: cw(3.4),
                    fontFamily: F.body,
                    fontSize: cw(3.6),
                    color: C.textPrimary,
                  }}
                />
                <SearchIcon size={cw(4.8)} color={C.primary} />
              </View>

              {loading && visibleFAQ.length === 0 ? (
                <Text style={{ fontFamily: F.body, fontSize: cw(3.4), color: C.textSecondary, marginTop: hp("4%") }}>
                  Memuat FAQ…
                </Text>
              ) : null}
              {error ? (
                <Text style={{ fontFamily: F.body, fontSize: cw(3.4), color: C.error, marginTop: hp("2%") }}>
                  Gagal memuat FAQ: {error}
                </Text>
              ) : null}
              {!loading && visibleFAQ.length === 0 && !error ? (
                <Text
                  style={{
                    fontFamily: F.body,
                    fontSize: cw(3.4),
                    color: C.textSecondary,
                    textAlign: "center",
                    marginTop: hp("8%"),
                  }}
                >
                  Tidak ada pertanyaan yang cocok.
                </Text>
              ) : null}

              {visibleFAQ.map((item, index) => {
                const open = expanded === index;
                return (
                  <TouchableOpacity
                    key={`${item.question}-${index}`}
                    activeOpacity={0.9}
                    onPress={() => setExpanded(open ? null : index)}
                    style={{
                      backgroundColor: C.surface,
                      borderRadius: cw(3.2),
                      padding: cw(4),
                      marginTop: hp("1.6%"),
                    }}
                  >
                    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: cw(3) }}>
                      <Text
                        style={{
                          flex: 1,
                          fontFamily: F.body,
                          fontSize: cw(3.6),
                          color: C.textPrimary,
                          lineHeight: cw(5.4),
                        }}
                      >
                        {item.question}
                      </Text>
                      {open ? (
                        <ChevronUpIcon size={cw(4.2)} color={C.textSecondary} />
                      ) : (
                        <ChevronDownIcon size={cw(4.2)} color={C.textSecondary} />
                      )}
                    </View>

                    {open ? (
                      <Text
                        style={{
                          fontFamily: F.body,
                          fontSize: cw(3.4),
                          color: C.textSecondary,
                          lineHeight: cw(5.4),
                          marginTop: cw(3),
                        }}
                      >
                        {item.answer}
                      </Text>
                    ) : null}
                  </TouchableOpacity>
                );
              })}
            </>
          ) : (
            <View style={{ marginTop: hp("2%") }}>
              {CONTACT_ROWS.map((row) => (
                <TouchableOpacity
                  key={row.key}
                  activeOpacity={0.85}
                  onPress={() => Linking.openURL(row.url)}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: cw(3),
                    backgroundColor: C.surface,
                    borderRadius: cw(3.2),
                    padding: cw(4),
                    marginBottom: hp("1.6%"),
                  }}
                >
                  <row.Icon size={cw(5.4)} color={C.primary} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: F.bodyMedium, fontSize: cw(3.8), color: C.textPrimary }}>
                      {row.label}
                    </Text>
                    <Text style={{ fontFamily: F.body, fontSize: cw(3.3), color: C.textSecondary, marginTop: cw(0.6) }}>
                      {row.value}
                    </Text>
                  </View>
                  <ChevronRightIcon size={cw(4.2)} color={C.textSecondary} />
                </TouchableOpacity>
              ))}

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => router.push(csRoute)}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: cw(3),
                  backgroundColor: C.surface,
                  borderRadius: cw(3.2),
                  padding: cw(4),
                }}
              >
                <ChatIcon size={cw(5.4)} color={C.primary} />
                <Text style={{ flex: 1, fontFamily: F.bodyMedium, fontSize: cw(3.8), color: C.textPrimary }}>
                  Chat with Customer Service
                </Text>
                <ChevronRightIcon size={cw(4.2)} color={C.textSecondary} />
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

export default FAQReusable;
