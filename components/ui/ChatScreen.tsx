// components/ui/ChatScreen.tsx
import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  TextInput,
  Image,
  Platform,
  KeyboardAvoidingView,
  ActivityIndicator,
  Alert,
} from "react-native";
import { useIsFocused } from "@react-navigation/native";
import { LinearGradient } from "expo-linear-gradient";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import {
  PaperAirplaneIcon,
  PhotoIcon,
  MapPinIcon,
  SparklesIcon,
  StarIcon,
  CheckIcon,
} from "react-native-heroicons/solid";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { widthPercentageToDP as wp } from "react-native-responsive-screen";
import { supabase } from "@lib/supabase";
import { useLocalSearchParams } from "expo-router";

// ---------------------- Types ----------------------
export type Role = "trainer" | "customer";

type ConvMeta = {
  unread_for_trainer: number;
  unread_for_customer: number;
  last_sender_id: string | null;
};

export type Message = {
  id: string;
  role: Role;
  text?: string;
  createdAt: string; // ISO
  imageUri?: string;
  location?: { latitude: number; longitude: number; label?: string };
  templateKey?: string;
};

// helper sederhana untuk id pesan
const generateMessageId = () =>
  `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

// ---------------------- Reusable Components ----------------------

const MessageBubble: React.FC<{
  item: Message;
  meRole: Role;
  convMeta: ConvMeta | null;
  myUserId: string | null;
  trainerId: string | null;
  customerId: string | null;
}> = ({ item, meRole, convMeta, myUserId, trainerId, customerId }) => {
  const isMe = item.role === meRole;
  const bubbleColor = isMe ? "#E7CA66" : "#1C1B1B";
  const textColor = isMe ? "#000" : "#EDEDED";

  const timeStr = new Date(item.createdAt).toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });

  // status read untuk SEMUA pesan saya di chat ini
  let showStatus = false;
  let isRead = false;

  if (isMe && convMeta && myUserId && trainerId && customerId) {
    const iAmTrainer = myUserId === trainerId;

    // unread yang milik lawan bicara
    const unreadForOther = iAmTrainer
      ? convMeta.unread_for_customer ?? 0
      : convMeta.unread_for_trainer ?? 0;

    showStatus = true;
    isRead = unreadForOther === 0; // kalau 0 berarti semua pesan saya sudah dibaca lawan
  }

  return (
    <Animated.View
      entering={FadeIn.duration(180)}
      exiting={FadeOut.duration(120)}
      style={{
        marginVertical: 4,
        alignSelf: isMe ? "flex-end" : "flex-start",
        maxWidth: "86%",
      }}
    >
      <View
        style={{
          backgroundColor: bubbleColor,
          padding: 12,
          borderRadius: 16,
          borderBottomRightRadius: isMe ? 2 : 16,
          borderBottomLeftRadius: isMe ? 16 : 2,
          shadowColor: "#000",
          shadowOpacity: 0.18,
          shadowRadius: 6,
          elevation: 3,
        }}
      >
        {item.templateKey && (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              marginBottom: 6,
            }}
          >
            <SparklesIcon size={18} color={isMe ? "#000" : "#E7CA66"} />
            <Text
              style={{
                color: textColor,
                marginLeft: 8,
                fontWeight: "700",
              }}
            >
              {item.templateKey}
            </Text>
          </View>
        )}

        {item.text ? (
          <Text style={{ color: textColor, fontSize: 14, lineHeight: 20 }}>
            {item.text}
          </Text>
        ) : null}

        {item.imageUri && (
          <Image
            source={{ uri: item.imageUri }}
            style={{
              width: wp(60),
              height: wp(45),
              borderRadius: 12,
              marginTop: 8,
            }}
            resizeMode="cover"
          />
        )}

        {item.location && (
          <TouchableOpacity
            onPress={() => {
              const lat = item.location!.latitude;
              const lng = item.location!.longitude;
              const url = Platform.select({
                ios: `maps:0,0?q=${lat},${lng}`,
                android: `geo:0,0?q=${lat},${lng}`,
              });
              // TODO: buka maps kalau mau
            }}
            style={{
              marginTop: 8,
              padding: 8,
              borderRadius: 10,
              backgroundColor: isMe ? "#00000010" : "#00000022",
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <MapPinIcon size={16} color={isMe ? "#000" : "#E7CA66"} />
              <Text style={{ color: textColor, marginLeft: 8 }}>
                {item.location.label ?? "Shared location"}
              </Text>
            </View>
          </TouchableOpacity>
        )}

        {/* meta: jam + status read */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: isMe ? "flex-end" : "flex-start",
            marginTop: 8,
          }}
        >
          {isMe && showStatus && (
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              {/* Text Status */}
              {isRead && (
                <Text
                  style={{
                    color: "#4da6ff", // biru lembut ala WhatsApp
                    fontSize: 11,
                    opacity: 0.9,
                    marginRight: 4,
                  }}
                >
                  Read
                </Text>
              )}
              <View style={{ position: "relative", width: 18, height: 14, marginRight: 6 }}>
                {/* Check 1 */}
                <CheckIcon
                  size={14}
                  color={isRead ? "#4da6ff" : "#999999"}
                  style={{
                    position: "absolute",
                    left: 0,
                    top: 0,
                  }}
                />
                <CheckIcon
                  size={14}
                  color={isRead ? "#4da6ff" : "#999999"}
                  style={{
                    position: "absolute",
                    left: 4,
                    top: 0,
                  }}
                />
              </View>
            </View>
          )}


          <Text
            style={{
              color: textColor,
              fontSize: 11,
              opacity: 0.8,
            }}
          >
            {timeStr}
          </Text>
        </View>
      </View>
    </Animated.View>
  );
};



// Template picker: reusable small component
const TemplatePicker: React.FC<{ onPick: (key: string) => void }> = ({
  onPick,
}) => {
  const templates = [
    { key: "Good Morning", text: "Good morning! Ready for today's session?" },
    {
      key: "Reminder",
      text: "Reminder: don't forget to hydrate before training.",
    },
    { key: "Well Done", text: "Well done today — keep the momentum!" },
    { key: "Check-in", text: "Quick check-in: how is soreness today?" },
  ];

  return (
    <View style={{ flexDirection: "row", gap: 8, paddingVertical: 8 }}>
      <FlatList
        horizontal
        data={templates}
        showsHorizontalScrollIndicator={false}
        keyExtractor={(t) => t.key}
        renderItem={({ item }) => (
          <TouchableOpacity
            onPress={() => onPick(item.text)}
            style={{
              backgroundColor: "#0D0D0D",
              borderWidth: 1,
              borderColor: "#E7CA66",
              paddingHorizontal: 12,
              paddingVertical: 8,
              borderRadius: 999,
              marginRight: 8,
            }}
          >
            <Text style={{ color: "#E7CA66", fontSize: 13 }}>{item.key}</Text>
          </TouchableOpacity>
        )}
      />
    </View>
  );
};

// Chat input with image & location pick
const ChatInput: React.FC<{
  onSend: (msg: Partial<Message>) => Promise<void> | void;
  role: Role;
}> = ({ onSend }) => {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  const pickImage = async () => {
    const p = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!p.granted) {
      Alert.alert("Permission required", "Please allow gallery access.");
      return;
    }

    const res = await ImagePicker.launchImageLibraryAsync({
      quality: 0.8,
      allowsEditing: true,
      aspect: undefined,
      mediaTypes: ["images"],
    });

    if (!res.canceled && res.assets?.length > 0) {
      const uri = res.assets[0].uri;
      if (!uri) return;
      await onSend({ imageUri: uri });
    }
  };

  const takePhoto = async () => {
    const p = await ImagePicker.requestCameraPermissionsAsync();
    if (!p.granted) {
      Alert.alert("Permission required", "Please allow camera access.");
      return;
    }

    const res = await ImagePicker.launchCameraAsync({
      quality: 0.8,
      allowsEditing: true,
      aspect: undefined,
      mediaTypes: ["images"],
    });

    if (!res.canceled && res.assets?.length > 0) {
      const uri = res.assets[0].uri;
      if (!uri) return;
      await onSend({ imageUri: uri });
    }
  };

  const shareLocation = async () => {
    const p = await Location.requestForegroundPermissionsAsync();
    if (!p.granted)
      return Alert.alert(
        "Permission required",
        "Please allow location access."
      );
    const loc = await Location.getCurrentPositionAsync({});
    onSend({
      location: {
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
        label: "My location",
      },
    });
  };

  return (
    <View style={{ paddingVertical: 8 }}>
      <TemplatePicker onPick={(t) => setText(t)} />

      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <View style={{ flex: 1 }}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Type a message..."
            placeholderTextColor="#999"
            style={{
              backgroundColor: "#0D0D0D",
              borderRadius: 999,
              paddingHorizontal: 14,
              paddingVertical: Platform.OS === "ios" ? 12 : 8,
              color: "#fff",
              borderWidth: 1,
              borderColor: "#2a2a2a",
            }}
          />
        </View>

        <TouchableOpacity onPress={pickImage} style={{ marginHorizontal: 6 }}>
          <PhotoIcon size={22} color="#E7CA66" />
        </TouchableOpacity>

        <TouchableOpacity onPress={takePhoto} style={{ marginHorizontal: 4 }}>
          <StarIcon size={20} color="#E7CA66" />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={shareLocation}
          style={{ marginHorizontal: 6 }}
        >
          <MapPinIcon size={22} color="#E7CA66" />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => {
            if (!text.trim()) return;
            setSending(true);
            onSend({ text });
            setText("");
            setTimeout(() => setSending(false), 500);
          }}
          style={{ marginLeft: 6 }}
        >
          <View
            style={{
              backgroundColor: "#E7CA66",
              padding: 10,
              borderRadius: 999,
            }}
          >
            {sending ? (
              <ActivityIndicator color="#000" />
            ) : (
              <PaperAirplaneIcon size={18} color="#000" />
            )}
          </View>
        </TouchableOpacity>
      </View>
    </View>
  );
};

// ---------------------- Main Chat Screen ----------------------

const ChatScreen: React.FC<{ meRole?: Role; otherName?: string }> = ({
  meRole = "customer",
  otherName = "Coach",
}) => {
  const params = useLocalSearchParams<{
    conversationId?: string;
    customerId?: string;
    trainerId?: string;
    otherName?: string;
    meRole?: string;
  }>();
  const insets = useSafeAreaInsets();
  const isFocused = useIsFocused();
  const effectiveRole: Role =
    (params.meRole as Role) || meRole || "customer";

  const [messages, setMessages] = useState<Message[]>([]);
  const [convMeta, setConvMeta] = useState<ConvMeta | null>(null);
  const flatRef = useRef<FlatList<Message>>(null);
  const [loading, setLoading] = useState(true);

  const [userId, setUserId] = useState<string | null>(null);
  const [trainerId, setTrainerId] = useState<string | null>(null);
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [conversationId, setConversationId] = useState<string | null>(
    (params.conversationId as string) || null
  );

  // ---------------------- Initial load: user + conversation + messages JSON ----------------------
  useEffect(() => {
    let mounted = true;

    (async () => {
      try {
        setLoading(true);

        const { data: auth } = await supabase.auth.getUser();
        const uid = auth.user?.id ?? null;
        if (!uid) {
          if (mounted) {
            setMessages([]);
          }
          return;
        }
        if (!mounted) return;

        setUserId(uid);

        let tId = trainerId;
        let cId = customerId;

        if (effectiveRole === "trainer") {
          tId = uid;
          cId = (params.customerId as string) || null;
        } else {
          cId = uid;
          tId = (params.trainerId as string) || null;
        }

        if (!tId || !cId) {
          console.warn("Missing trainerId/customerId for chat");
          if (mounted) setMessages([]);
          return;
        }

        if (!mounted) return;
        setTrainerId(tId);
        setCustomerId(cId);

        let convId = conversationId;

        // kalau belum ada conversationId dari route → coba cari di conversations
        if (!convId) {
          const { data: conv, error: convErr } = await supabase
            .from("conversations")
            .select("id, messages, unread_for_trainer, unread_for_customer, last_sender_id")
            .eq("trainer_id", tId)
            .eq("customer_id", cId)
            .maybeSingle();

          if (!mounted) return;

          if (convErr) {
            logErrorToServer({
              error: convErr,
              tag: "ChatScreen: initial load"
            })
            setMessages([]);
            return;
          }

          if (conv) {
            convId = conv.id;
            setConversationId(convId);
            setConvMeta({
              unread_for_trainer: conv.unread_for_trainer ?? 0,
              unread_for_customer: conv.unread_for_customer ?? 0,
              last_sender_id: conv.last_sender_id ?? null,
            });

            const arr = (conv.messages as any[]) ?? [];
            const mapped: Message[] = arr.map((j: any) => {
              const senderId = j.sender_id as string;
              const role: Role = senderId === tId ? "trainer" : "customer";
              return {
                id: j.id,
                role,
                text: j.text ?? undefined,
                imageUri: j.image_url ?? undefined,
                location: j.location ?? undefined,
                templateKey: j.template_key ?? undefined,
                createdAt: j.created_at,
              };
            });
            setMessages(mapped);
          } else {
            setMessages([]);
          }
        } else {
          // sudah ada convId → ambil row-nya
          const { data: conv, error: convErr } = await supabase
            .from("conversations")
            .select("id, messages, trainer_id, customer_id, unread_for_trainer, unread_for_customer, last_sender_id")
            .eq("id", convId)
            .maybeSingle();

          if (!mounted) return;

          if (convErr) {
            logErrorToServer({
              error: convErr,
              tag: "ChatScreen: initial load by id"
            })
            setMessages([]);
            return;
          }

          if (conv) {
            setConvMeta({
              unread_for_trainer: conv.unread_for_trainer ?? 0,
              unread_for_customer: conv.unread_for_customer ?? 0,
              last_sender_id: conv.last_sender_id ?? null,
            });
            const t = conv.trainer_id ?? tId;
            const c = conv.customer_id ?? cId;
            const arr = (conv.messages as any[]) ?? [];
            const mapped: Message[] = arr.map((j: any) => {
              const senderId = j.sender_id as string;
              const role: Role = senderId === t ? "trainer" : "customer";
              return {
                id: j.id,
                role,
                text: j.text ?? undefined,
                imageUri: j.image_url ?? undefined,
                location: j.location ?? undefined,
                templateKey: j.template_key ?? undefined,
                createdAt: j.created_at,
              };
            });
            setMessages(mapped);
          } else {
            setMessages([]);
          }
        }
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveRole, params.customerId, params.trainerId]);

  // ---------------------- Realtime: UPDATE di conversations (JSON messages) ----------------------
  useEffect(() => {
    if (!conversationId || !trainerId || !customerId) return;

    const channel = supabase
      .channel(`conv-${conversationId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "conversations",
          filter: `id=eq.${conversationId}`,
        },
        (payload) => {
          const row = payload.new as any;
          const arr = (row.messages as any[]) ?? [];
          const mapped: Message[] = arr.map((j: any) => {
            const senderId = j.sender_id as string;
            const role: Role = senderId === trainerId ? "trainer" : "customer";
            return {
              id: j.id,
              role,
              text: j.text ?? undefined,
              imageUri: j.image_url ?? undefined,
              location: j.location ?? undefined,
              templateKey: j.template_key ?? undefined,
              createdAt: j.created_at,
            };
          });
          setMessages(mapped);

          setConvMeta({
            unread_for_trainer: row.unread_for_trainer ?? 0,
            unread_for_customer: row.unread_for_customer ?? 0,
            last_sender_id: row.last_sender_id ?? null,
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [conversationId, trainerId, customerId]);

  const markAsRead = useCallback(async () => {
    if (!conversationId || !userId || !trainerId || !customerId || !convMeta) {
      return;
    }

    const iAmTrainer = userId === trainerId;

    // unread yang milik SAYA (bukan lawan)
    const myUnread = iAmTrainer
      ? convMeta.unread_for_trainer ?? 0
      : convMeta.unread_for_customer ?? 0;

    // kalau sudah 0, gak usah update apa-apa
    if (myUnread === 0) return;

    try {
      if (iAmTrainer) {
        await supabase
          .from("conversations")
          .update({ unread_for_trainer: 0 })
          .eq("id", conversationId);

        setConvMeta((prev) =>
          prev ? { ...prev, unread_for_trainer: 0 } : prev
        );
      } else {
        await supabase
          .from("conversations")
          .update({ unread_for_customer: 0 })
          .eq("id", conversationId);

        setConvMeta((prev) =>
          prev ? { ...prev, unread_for_customer: 0 } : prev
        );
      }
    } catch (e) {
      logErrorToServer({
        error: e,
        tag: "ChatScreen:markAsRead"
      })
    }
  }, [conversationId, userId, trainerId, customerId, convMeta]);


  useEffect(() => {
    // hanya mark as read kalau:
    // - screen lagi fokus
    // - sudah punya conversation
    // - sudah tahu userId
    // - ada pesan (kalau belum ada, ya nggak ada yang perlu dibaca)
    if (!isFocused) return;
    if (!conversationId) return;
    if (!userId) return;
    if (!messages.length) return;

    markAsRead();
  }, [isFocused, conversationId, userId, messages.length, markAsRead]);




  // auto scroll ke bawah kalau ada pesan baru
  useEffect(() => {
    if (messages.length > 0) {
      flatRef.current?.scrollToEnd({ animated: true });
    }
  }, [messages]);

  // ---------------------- Kirim pesan: update JSON di conversations.messages ----------------------
  const handleSend = useCallback(
    async (payload: Partial<Message>) => {
      if (!userId || !trainerId || !customerId) {
        Alert.alert("Error", "User not ready for sending message.");
        return;
      }

      const nowIso = new Date().toISOString();

      const newJson = {
        id: generateMessageId(),
        sender_id: userId,
        text: payload.text ?? null,
        image_url: payload.imageUri ?? null,
        location: payload.location ?? null,
        template_key: payload.templateKey ?? null,
        created_at: nowIso,
      };

      const senderIsTrainer = userId === trainerId;
      const senderIsCustomer = userId === customerId;

      let convId = conversationId;
      let messagesJson: any[] = [];

      if (!convId) {
        const unread_for_trainer = senderIsTrainer ? 0 : 1;
        const unread_for_customer = senderIsCustomer ? 0 : 1;
        const { data: conv, error: convErr } = await supabase
          .from("conversations")
          .upsert(
            {
              trainer_id: trainerId,
              customer_id: customerId,
              messages: [newJson],
              last_message: payload.text ?? "[attachment]",
              last_message_at: nowIso,
              last_sender_id: userId,
              unread_for_trainer,
              unread_for_customer,
            },
            { onConflict: "trainer_id,customer_id" }
          )
          .select("id, messages, unread_for_trainer, unread_for_customer, last_sender_id")
          .single();

        if (convErr || !conv) {
          logErrorToServer({
            error: convErr,
            tag: "ChatScreen:handleSend(upsert)"
          })
          Alert.alert("Error", "Failed to start conversation.");
          return;
        }

        convId = conv.id;
        setConversationId(convId);
        setConvMeta({
          unread_for_trainer: conv.unread_for_trainer ?? 0,
          unread_for_customer: conv.unread_for_customer ?? 0,
          last_sender_id: conv.last_sender_id ?? userId,
        });
        messagesJson = conv.messages ?? [newJson];
      } else {
        const { data: conv, error: convErr } = await supabase
          .from("conversations")
          .select("messages, unread_for_trainer, unread_for_customer")
          .eq("id", convId)
          .maybeSingle();

        if (convErr) {
          logErrorToServer({
            error: convErr,
            tag: "ChatScreen:handleSend(load before update)"
          })
          Alert.alert("Error", "Failed to send message.");
          return;
        }

        messagesJson = (conv?.messages as any[]) ?? [];
        messagesJson = [...messagesJson, newJson];

        const prevUnreadTrainer = conv?.unread_for_trainer ?? 0;
        const prevUnreadCustomer = conv?.unread_for_customer ?? 0;

        let newUnreadTrainer = prevUnreadTrainer;
        let newUnreadCustomer = prevUnreadCustomer

        if (senderIsTrainer) {
          newUnreadTrainer = 0;
          newUnreadCustomer = prevUnreadCustomer + 1;
        } else if (senderIsCustomer) {
          newUnreadCustomer = 0;
          newUnreadTrainer = prevUnreadTrainer + 1;
        }

        const { error: updErr } = await supabase
          .from("conversations")
          .update({
            messages: messagesJson,
            last_message: payload.text ?? "[attachment]",
            last_message_at: nowIso,
            last_sender_id: userId,
            unread_for_trainer: newUnreadTrainer,
            unread_for_customer: newUnreadCustomer,
          })
          .eq("id", convId);

        if (updErr) {
          logErrorToServer({
            error: convErr,
            tag: "ChatScreen:handleSend(update conv)"
          })
          Alert.alert("Error", "Failed to send message.");
          return;
        }
        setConvMeta({
          unread_for_trainer: newUnreadTrainer,
          unread_for_customer: newUnreadCustomer,
          last_sender_id: userId,
        });
      }

      const role: Role = userId === trainerId ? "trainer" : "customer";
      const mapped: Message = {
        id: newJson.id,
        role,
        text: payload.text ?? undefined,
        imageUri: payload.imageUri ?? undefined,
        location: payload.location ?? undefined,
        templateKey: payload.templateKey ?? undefined,
        createdAt: nowIso,
      };

      setMessages((prev) => [...prev, mapped]);
    },
    [userId, trainerId, customerId, conversationId]
  );

  if (loading) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: "#000" }}>
        <View
          style={{ flex: 1, justifyContent: "center", alignItems: "center" }}
        >
          <ActivityIndicator size="large" color="#E7CA66" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: "#000" }}
      className="pt-[-42]"
    >
      <LinearGradient
        colors={["#000000", "#1C1B1B", "#0D0D0D"]}
        style={{ flex: 1 }}
      >
        {/* Messages */}
        <FlatList
          ref={flatRef}
          data={messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{
            paddingTop: 0,
            paddingBottom: 12,
          }}
          renderItem={({ item }) => (
            <MessageBubble
              item={item}
              meRole={effectiveRole}
              convMeta={convMeta}
              myUserId={userId}
              trainerId={trainerId}
              customerId={customerId}
            />
          )}
        />



        {/* Input area */}
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          keyboardVerticalOffset={
            Platform.OS === "ios" ? insets.top + 80 : 70
          }
        >
          <ChatInput onSend={handleSend} role={effectiveRole} />
        </KeyboardAvoidingView>
      </LinearGradient>
    </SafeAreaView>
  );
};

export default ChatScreen;
