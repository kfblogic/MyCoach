// components/ui/DisplaySettingsScreen.tsx
// "Tampilan & Ukuran" (shared customer + trainer): user mengatur Ukuran Layar, Teks, dan Ikon
// dalam persen, seperti pengaturan HP. Pilihan disimpan sebagai draft + pratinjau langsung,
// baru diterapkan saat "Terapkan" (menerapkan me-remount seluruh app, jadi tidak per ketukan).
import React, { useState } from "react";
import { View, Text, TouchableOpacity, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LightingIcon, CalendarIcon, ChatIcon } from "@lib/icons";
import HeaderActions, { useHeaderContentTop } from "./BackChatHeader";
import { C } from "../auth/AuthTokens";
import { cw } from "@lib/responsive";
import {
  DISPLAY_PREF_META,
  DEFAULT_DISPLAY_PREFS,
  getDisplayPrefs,
  setDisplayPrefs,
  type DisplayPrefKey,
  type DisplayPrefs,
} from "@lib/displayScale";

const KEYS: DisplayPrefKey[] = ["layout", "text", "icon"];

export default function DisplaySettingsScreen() {
  const insets = useSafeAreaInsets();
  const headerTop = useHeaderContentTop(8);
  const applied = getDisplayPrefs();
  const [draft, setDraft] = useState<DisplayPrefs>({ ...applied });
  const dirty = KEYS.some((k) => draft[k] !== applied[k]);

  // Pratinjau: cw()/Text/svgIcon sudah memakai pengaturan AKTIF, jadi ukuran dasar dikalikan
  // rasio draft/aktif supaya hasilnya persis seperti setelah diterapkan.
  const lay = draft.layout / applied.layout;
  const fs = (base: number) => base * lay * (draft.text / applied.text);
  const ic = (base: number) => base * lay * (draft.icon / applied.icon);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <HeaderActions backTo="back" title="Tampilan & Ukuran" hideChat forceDark />
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: cw(4.3), paddingTop: headerTop, paddingBottom: 24, maxWidth: 560, width: "100%", alignSelf: "center" }}
        showsVerticalScrollIndicator={false}
      >
        {/* Pratinjau */}
        <View style={{ backgroundColor: C.surface, borderRadius: 16, padding: 16 * lay, marginBottom: 20, borderWidth: 1, borderColor: C.border }}>
          <Text style={{ color: C.textMuted, fontSize: fs(11), marginBottom: 8 }}>PRATINJAU</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 * lay }}>
            <View style={{ backgroundColor: C.primarySurface, borderRadius: 12 * lay, padding: 10 * lay }}>
              <LightingIcon size={ic(22)} color={C.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: C.textPrimary, fontSize: fs(16), fontWeight: "700" }}>Sesi Latihan Besok</Text>
              <Text style={{ color: C.textSecondary, fontSize: fs(13) }}>Pukul 07.00 · Fitness · 60 menit</Text>
            </View>
          </View>
          <View style={{ flexDirection: "row", gap: 16 * lay, marginTop: 12 * lay }}>
            <CalendarIcon size={ic(20)} color={C.textSecondary} />
            <ChatIcon size={ic(20)} color={C.textSecondary} />
          </View>
        </View>

        {KEYS.map((k) => {
          const meta = DISPLAY_PREF_META[k];
          return (
            <View key={k} style={{ marginBottom: 22 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
                <Text style={{ color: C.textPrimary, fontSize: cw(4), fontWeight: "700" }}>{meta.label}</Text>
                <Text style={{ color: C.primary, fontSize: cw(4), fontWeight: "700" }}>{draft[k]}%</Text>
              </View>
              <Text style={{ color: C.textMuted, fontSize: cw(3.2), marginTop: 2, marginBottom: 10 }}>{meta.hint}</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {meta.steps.map((v) => {
                  const on = draft[k] === v;
                  return (
                    <TouchableOpacity
                      key={v}
                      onPress={() => setDraft((d) => ({ ...d, [k]: v }))}
                      accessibilityRole="button"
                      accessibilityLabel={`${meta.label} ${v} persen`}
                      accessibilityState={{ selected: on }}
                      style={{
                        minWidth: 56,
                        minHeight: 44,
                        alignItems: "center",
                        justifyContent: "center",
                        paddingHorizontal: 12,
                        borderRadius: 12,
                        borderWidth: 1,
                        borderColor: on ? C.primary : C.border,
                        backgroundColor: on ? C.primarySurface : C.surface,
                      }}
                    >
                      <Text style={{ color: on ? C.primary : C.textSecondary, fontWeight: "600", fontSize: 13 }}>{v}%</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          );
        })}
      </ScrollView>

      <View style={{ flexDirection: "row", gap: 10, paddingHorizontal: cw(4.3), paddingBottom: insets.bottom + 12, paddingTop: 8, maxWidth: 560, width: "100%", alignSelf: "center" }}>
        <TouchableOpacity
          onPress={() => setDraft({ ...DEFAULT_DISPLAY_PREFS })}
          style={{ flex: 1, minHeight: 48, borderWidth: 1, borderColor: C.primary, borderRadius: 12, alignItems: "center", justifyContent: "center" }}
        >
          <Text style={{ color: C.primary, fontWeight: "700" }}>Atur Ulang</Text>
        </TouchableOpacity>
        <TouchableOpacity
          disabled={!dirty}
          onPress={() => setDisplayPrefs(draft)}
          style={{ flex: 1, minHeight: 48, backgroundColor: C.primary, borderRadius: 12, alignItems: "center", justifyContent: "center", opacity: dirty ? 1 : 0.5 }}
        >
          <Text style={{ color: C.bg, fontWeight: "700" }}>Terapkan</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
