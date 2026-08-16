import React from "react";
import {
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { C, F } from "@components/auth/AuthTokens";
import { CrossIcon, AttachmentIcon } from "@lib/icons";
import { cw } from "@lib/responsive";
import { useAppEvent } from "@hooks/useAppEvent";
import { useAppLocked } from "@components/security/AppLockGate";

/**
 * Pop-up event dari admin, tampil sekali saat aplikasi dibuka.
 *
 * Dipasang di layout customer & trainer; kalau tidak ada event yang perlu
 * ditampilkan komponen ini tidak me-render apa pun.
 */
export default function EventPopup({ role }: { role: "customer" | "trainer" }) {
  const { event, dismiss } = useAppEvent(role);
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // <Modal> render di window native tersendiri, jadi dia akan menembus overlay
  // kunci PIN kalau tidak ditahan di sini.
  const locked = useAppLocked();

  if (!event || locked) return null;

  const openForm = async () => {
    if (!event.form_url) return;
    // Buka dulu, tutup belakangan — kalau tautannya tidak bisa dibuka pengguna
    // masih melihat pop-up-nya dan tahu kenapa tidak terjadi apa-apa.
    const ok = await Linking.canOpenURL(event.form_url).catch(() => false);
    if (!ok) return;
    await Linking.openURL(event.form_url);
    dismiss();
  };

  return (
    <Modal transparent animationType="fade" visible onRequestClose={dismiss}>
      <View
        style={{
          flex: 1,
          backgroundColor: "rgba(0,0,0,0.75)",
          justifyContent: "center",
          alignItems: "center",
          paddingHorizontal: cw(5),
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
        }}
      >
        <View
          style={{
            width: "100%",
            maxWidth: 420,
            maxHeight: height * 0.85,
            borderRadius: cw(4),
            backgroundColor: C.surface,
            borderWidth: 1,
            borderColor: C.border,
            overflow: "hidden",
          }}
        >
          <ScrollView bounces={false}>
            {event.image_url && (
              <Image
                source={{ uri: event.image_url }}
                style={{ width: "100%", aspectRatio: 4 / 3 }}
                resizeMode="cover"
              />
            )}

            <View style={{ padding: cw(4.5), gap: cw(2) }}>
              <Text
                maxFontSizeMultiplier={1.3}
                style={{
                  fontFamily: F.heading,
                  fontSize: cw(6),
                  color: C.textPrimary,
                  lineHeight: cw(7.2),
                }}
              >
                {event.title}
              </Text>

              {!!event.description && (
                <Text
                  maxFontSizeMultiplier={1.3}
                  style={{
                    fontFamily: F.body,
                    fontSize: cw(3.6),
                    lineHeight: cw(5.4),
                    color: C.textSecondary,
                  }}
                >
                  {event.description}
                </Text>
              )}
            </View>
          </ScrollView>

          <View style={{ padding: cw(4.5), paddingTop: 0, gap: cw(2.5) }}>
            {!!event.form_url && (
              <TouchableOpacity
                onPress={openForm}
                accessibilityRole="button"
                style={{
                  minHeight: 48,
                  borderRadius: cw(3),
                  backgroundColor: C.primary,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: cw(2),
                }}
              >
                <AttachmentIcon size={cw(4.4)} color={C.bg} />
                <Text
                  maxFontSizeMultiplier={1.2}
                  style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.8), color: C.bg }}
                >
                  Isi Formulir
                </Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              onPress={dismiss}
              accessibilityRole="button"
              style={{
                minHeight: 48,
                borderRadius: cw(3),
                borderWidth: 1,
                borderColor: C.border,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text
                maxFontSizeMultiplier={1.2}
                style={{ fontFamily: F.bodyMedium, fontSize: cw(3.8), color: C.textSecondary }}
              >
                Nanti Saja
              </Text>
            </TouchableOpacity>
          </View>

          <Pressable
            onPress={dismiss}
            accessibilityLabel="Tutup"
            hitSlop={12}
            style={{
              position: "absolute",
              top: cw(3),
              right: cw(3),
              width: cw(9),
              height: cw(9),
              borderRadius: cw(4.5),
              backgroundColor: "rgba(10,10,10,0.65)",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <CrossIcon size={cw(4.4)} color={C.textPrimary} />
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
