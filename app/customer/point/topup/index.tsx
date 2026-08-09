// app/customer/point/topup/index.tsx — Figma_Customer/Home/Top Up Points.png
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import HeaderActions, { useHeaderContentTop } from "@ui/BackChatHeader";
import { supabase } from "@lib/supabase";
import { useProfile } from "@hooks/useProfile";
import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import { heightPercentageToDP as hp } from "react-native-responsive-screen";
import { svgIcon } from "@lib/icons";
import CoinsSvg from "@icons/coins.svg";

const CoinsIcon = svgIcon(CoinsSvg);

const H_PAD = cw(4.3);
const PRESETS = [50, 100, 250, 500, 1000];
const MAX_POINTS = 10000;

export default function TopUpPoints() {
  const { user } = useProfile();
  const headerTop = useHeaderContentTop();
  const insets = useSafeAreaInsets();
  // Input nominal memakai keyboard numerik bawaan perangkat (bukan keypad
  // gambar) — keypad di mockup Figma memang keyboard sistem.
  const inputRef = useRef<TextInput>(null);

  const [amount, setAmount] = useState("");
  const [custom, setCustom] = useState(false);
  const [available, setAvailable] = useState(0);

  useEffect(() => {
    if (!user?.id) return;
    supabase
      .from("customer")
      .select("points")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => setAvailable(Number(data?.points ?? 0)));
  }, [user?.id]);

  const points = useMemo(() => Number(amount || 0), [amount]);
  const canContinue = points >= 1 && points <= MAX_POINTS;

  const selectPreset = (value: number) => {
    setCustom(false);
    setAmount(String(value));
    inputRef.current?.blur();
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <HeaderActions backTo="back" title="Top Up Points" forceDark hideChat />

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: H_PAD, paddingTop: headerTop, paddingBottom: hp("4%") }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={{ fontFamily: F.body, fontSize: cw(3.5), color: C.textSecondary }}>Input Amount</Text>

          <View style={{ backgroundColor: C.surface, borderRadius: cw(3.2), padding: cw(3.2), marginTop: cw(2.6) }}>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: cw(2.4) }}>
              {PRESETS.map((value) => {
                const active = !custom && points === value;
                return (
                  <TouchableOpacity
                    key={value}
                    activeOpacity={0.85}
                    onPress={() => selectPreset(value)}
                    style={{
                      width: `${(100 - 2 * 3.6) / 3}%`,
                      backgroundColor: C.bg,
                      borderWidth: 1,
                      borderColor: active ? C.primary : C.bg,
                      borderRadius: cw(2.2),
                      paddingVertical: cw(3),
                      alignItems: "center",
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: F.bodyMedium,
                        fontSize: cw(3.5),
                        color: active ? C.primary : C.textPrimary,
                      }}
                    >
                      {value} Points
                    </Text>
                  </TouchableOpacity>
                );
              })}

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
                  setCustom(true);
                  setAmount("");
                  inputRef.current?.focus();
                }}
                style={{
                  width: `${(100 - 2 * 3.6) / 3}%`,
                  backgroundColor: C.bg,
                  borderWidth: 1,
                  borderColor: custom ? C.primary : C.bg,
                  borderRadius: cw(2.2),
                  paddingVertical: cw(3),
                  alignItems: "center",
                }}
              >
                <Text
                  style={{ fontFamily: F.bodyMedium, fontSize: cw(3.5), color: custom ? C.primary : C.textPrimary }}
                >
                  Custom
                </Text>
              </TouchableOpacity>
            </View>

            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                marginTop: cw(4),
              }}
            >
              <TextInput
                ref={inputRef}
                value={amount}
                onChangeText={(text) => {
                  setCustom(true);
                  setAmount(text.replace(/[^0-9]/g, "").replace(/^0+(?=\d)/, "").slice(0, 5));
                }}
                keyboardType="number-pad"
                inputMode="numeric"
                placeholder="0"
                placeholderTextColor={C.textMuted}
                style={{
                  flex: 1,
                  fontFamily: F.bodySemiBold,
                  fontSize: cw(5),
                  color: C.textPrimary,
                  padding: 0,
                }}
              />
              <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(4.4), color: C.textPrimary }}>Points</Text>
            </View>
          </View>

          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              backgroundColor: C.surface,
              borderRadius: cw(3.2),
              paddingVertical: cw(3.2),
              paddingHorizontal: cw(3.6),
              marginTop: cw(3.2),
            }}
          >
            <Text style={{ fontFamily: F.body, fontSize: cw(3.5), color: C.textSecondary }}>Available Points</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: cw(2) }}>
              <CoinsIcon size={cw(4.6)} color={C.primary} />
              <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.8), color: C.textPrimary }}>
                {available} Points
              </Text>
            </View>
          </View>
        </ScrollView>

        <View
          style={{
            paddingHorizontal: H_PAD,
            paddingTop: cw(3),
            paddingBottom: insets.bottom + cw(3),
            backgroundColor: C.bg,
          }}
        >
          <TouchableOpacity
            activeOpacity={0.85}
            disabled={!canContinue}
            onPress={() =>
              router.push({ pathname: "/customer/point/topup/details", params: { points: String(points) } })
            }
            style={{
              backgroundColor: canContinue ? C.primary : C.surfaceAlt,
              borderRadius: cw(3.2),
              paddingVertical: cw(4),
              alignItems: "center",
            }}
          >
            <Text
              style={{ fontFamily: F.bodySemiBold, fontSize: cw(4.2), color: canContinue ? C.bg : C.textMuted }}
            >
              Continue
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}
