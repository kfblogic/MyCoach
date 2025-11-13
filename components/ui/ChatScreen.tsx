import React, { useEffect, useRef, useState } from "react";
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
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  PaperAirplaneIcon,
  PhotoIcon,
  MapPinIcon,
  SparklesIcon,
  TrashIcon,
  StarIcon,
} from "react-native-heroicons/solid";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { widthPercentageToDP as wp } from "react-native-responsive-screen";

// ---------------------- Types ----------------------
export type Role = "trainer" | "customer";

export type Message = {
  id: string;
  role: Role;
  text?: string;
  createdAt: string; // ISO
  imageUri?: string;
  location?: { latitude: number; longitude: number; label?: string };
  templateKey?: string; // for template messages
};

// ---------------------- Storage Keys ----------------------
const STORAGE_KEY = "@chat_messages_v1";

// ---------------------- Reusable Components ----------------------

const StatusBadge: React.FC<{ role: Role }> = ({ role }) => {
  const color = role === "trainer" ? "#C79B44" : "#E7CA66";
  return (
    <View
      style={{
        backgroundColor: `${color}22`,
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: `${color}40`,
      }}
    >
      <Text style={{ color, fontWeight: "600", fontSize: 12 }}>{role}</Text>
    </View>
  );
};

const MessageBubble: React.FC<{ item: Message; meRole: Role }> = ({ item, meRole }) => {
  const isMe = item.role === meRole;
  const bubbleColor = isMe ? "#E7CA66" : "#1C1B1B";
  const textColor = isMe ? "#000" : "#EDEDED";

  return (
    <Animated.View
      entering={FadeIn.duration(180)}
      exiting={FadeOut.duration(120)}
      style={{
        marginVertical: 6,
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
          <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 6 }}>
            <SparklesIcon size={18} color={isMe ? "#000" : "#E7CA66"} />
            <Text style={{ color: textColor, marginLeft: 8, fontWeight: "700" }}>{item.templateKey}</Text>
          </View>
        )}

        {item.text ? (
          <Text style={{ color: textColor, fontSize: 14, lineHeight: 20 }}>{item.text}</Text>
        ) : null}

        {item.imageUri && (
          <Image
            source={{ uri: item.imageUri }}
            style={{ width: wp(60), height: wp(45), borderRadius: 12, marginTop: 8 }}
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
              // Open maps if desired (omitted here)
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
              <Text style={{ color: textColor, marginLeft: 8 }}>{item.location.label ?? "Shared location"}</Text>
            </View>
          </TouchableOpacity>
        )}

        {/* meta */}
        <Text style={{ color: textColor, marginTop: 8, fontSize: 11, opacity: 0.8 }}>{new Date(item.createdAt).toLocaleString()}</Text>
      </View>
    </Animated.View>
  );
};

// Template picker: reusable small component
const TemplatePicker: React.FC<{ onPick: (key: string) => void }> = ({ onPick }) => {
  const templates = [
    { key: "Good Morning", text: "Good morning! Ready for today's session?" },
    { key: "Reminder", text: "Reminder: don't forget to hydrate before training." },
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
  onSend: (msg: Partial<Message>) => void;
  role: Role;
}> = ({ onSend, role }) => {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  const pickImage = async () => {
    const p = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!p.granted)
      return Alert.alert("Permission required", "Please allow gallery access.");
    const res = await ImagePicker.launchImageLibraryAsync({
      quality: 0.7,
      allowsEditing: true,
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
    });
  
    if (!res.canceled && res.assets?.length > 0) {
      onSend({ imageUri: res.assets[0].uri });
    }
  };

  const takePhoto = async () => {
    const p = await ImagePicker.requestCameraPermissionsAsync();
    if (!p.granted)
      return Alert.alert("Permission required", "Please allow camera access.");
    const res = await ImagePicker.launchCameraAsync({
      quality: 0.7,
      allowsEditing: true,
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
    });
  
    if (!res.canceled && res.assets?.length > 0) {
      onSend({ imageUri: res.assets[0].uri });
    }
  };
  const shareLocation = async () => {
    const p = await Location.requestForegroundPermissionsAsync();
    if (!p.granted) return Alert.alert("Permission required", "Please allow location access.");
    const loc = await Location.getCurrentPositionAsync({});
    onSend({ location: { latitude: loc.coords.latitude, longitude: loc.coords.longitude, label: "My location" } });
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

        <TouchableOpacity onPress={shareLocation} style={{ marginHorizontal: 6 }}>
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
          <View style={{ backgroundColor: "#E7CA66", padding: 10, borderRadius: 999 }}>
            {sending ? <ActivityIndicator color="#000" /> : <PaperAirplaneIcon size={18} color="#000" />}
          </View>
        </TouchableOpacity>
      </View>
    </View>
  );
};

// ---------------------- Main Chat Screen ----------------------

const ChatScreen: React.FC<{ meRole?: Role; otherName?: string }> = ({ meRole = "customer", otherName = "Coach" }) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const flatRef = useRef<FlatList<Message>>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) setMessages(JSON.parse(raw));
      } catch (e) {
        // ignore
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(messages)).catch(() => {});
  }, [messages]);

  useEffect(() => {
    if (messages.length > 0) {
      flatRef.current?.scrollToEnd({ animated: true });
    }
  }, [messages]);

  const sendMessage = (payload: Partial<Message>) => {
    const msg: Message = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
      role: meRole,
      text: payload.text,
      imageUri: payload.imageUri,
      location: payload.location,
      createdAt: new Date().toISOString(),
      templateKey: payload.templateKey,
    };
    setMessages((p) => [...p, msg]);
  };

  const receiveMockReply = (replyText: string) => {
    setTimeout(() => {
      const reply: Message = {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
        role: meRole === "customer" ? "trainer" : "customer",
        text: replyText,
        createdAt: new Date().toISOString(),
      };
      setMessages((p) => [...p, reply]);
    }, 800 + Math.random() * 800);
  };

  // Example quick actions
  const quickSendTemplate = (text: string) => {
    sendMessage({ text });
    receiveMockReply("Thanks! I'll check on that.");
  };

  if (loading) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: "#000" }}>
        <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
          <ActivityIndicator size="large" color="#E7CA66" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#000" }}>
      <LinearGradient colors={["#000000", "#1C1B1B", "#0D0D0D"]} style={{ flex: 1, padding: 12 }}>
        {/* Header */}

        {/* Messages */}
        <FlatList
          ref={flatRef}
          data={messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ paddingVertical: 8 }}
          renderItem={({ item }) => <MessageBubble item={item} meRole={meRole} />}
        />

        {/* Input area */}
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} keyboardVerticalOffset={90}>
          <ChatInput onSend={(p) => { sendMessage(p); if (p.text) receiveMockReply("Got it — thanks!"); }} role={meRole} />
        </KeyboardAvoidingView>
      </LinearGradient>
    </SafeAreaView>
  );
};

export default ChatScreen;
