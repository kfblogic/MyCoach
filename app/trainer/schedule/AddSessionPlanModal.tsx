// AddSessionPlanModal.tsx — Figma Bookings/Add Session Plan.png
// Satu catatan rencana teks bebas per sesi booking (bukan exercises
// terstruktur). Disimpan ke tabel session_plans (lib/trainer/sessionPlanActions.ts).

import React, { useEffect, useState } from "react";
import {
  View, Text, TouchableOpacity, Modal, TextInput, ScrollView, ActivityIndicator,
} from "react-native";
import { XMarkIcon } from "react-native-heroicons/solid";
import { LinearGradient } from "expo-linear-gradient";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { loadSessionPlans, upsertSessionPlans, type SessionPlanEntry } from "@lib/trainer/sessionPlanActions";
import { showAppAlert } from "@components/ui/AppAlert";

const GOLD = "#C79B44";
const GOLD_LIGHT = "#E7CA66";
const CARD = "#1A1812";
const CARD2 = "#1F1E1A";
const TEXT = "#F3E8C9";
const TEXT_SUB = "#A89060";
const BORDER = "#2E2A1E";

const formatLabel = (date: string, time: string) => {
  const [y, m, d] = date.split("-").map(Number);
  if (!y || !m || !d) return `${date} ${time}`;
  const dt = new Date(y, m - 1, d);
  const dateLabel = dt.toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric" });
  return `${dateLabel} ${time.slice(0, 5).replace(":", ".")}`;
};

export interface AddSessionPlanModalProps {
  visible: boolean;
  bookingId: string;
  trainerId: string;
  sessions: { date: string; time: string }[];
  onClose: () => void;
  onSaved?: () => void;
}

export default function AddSessionPlanModal({
  visible, bookingId, trainerId, sessions, onClose, onSaved,
}: AddSessionPlanModalProps) {
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [plans, setPlans] = useState<Record<string, string>>({});

  const keyOf = (date: string, time: string) => `${date}|${time.slice(0, 5)}`;

  useEffect(() => {
    if (!visible) return;
    (async () => {
      setLoading(true);
      try {
        const existing = await loadSessionPlans(bookingId);
        const map: Record<string, string> = {};
        existing.forEach((e: SessionPlanEntry) => { map[keyOf(e.session_date, e.session_time)] = e.plan_text; });
        setPlans(map);
      } catch {
        setPlans({});
      } finally {
        setLoading(false);
      }
    })();
  }, [visible, bookingId]);

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      const entries: SessionPlanEntry[] = sessions.map((s) => ({
        session_date: s.date,
        session_time: s.time,
        plan_text: plans[keyOf(s.date, s.time)] || "",
      }));
      await upsertSessionPlans(bookingId, trainerId, entries);
      onSaved?.();
      onClose();
    } catch (e: any) {
      showAppAlert({ type: "error", title: "Gagal Menyimpan", message: e?.message || "Tidak bisa menyimpan rencana sesi." });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" }}>
        <View style={{
          backgroundColor: CARD, borderTopLeftRadius: 24, borderTopRightRadius: 24,
          maxHeight: hp("85%"), paddingTop: 18,
        }}>
          <View style={{
            flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between",
            paddingHorizontal: wp("5%"),
          }}>
            <Text style={{ color: TEXT, fontWeight: "bold", fontSize: 18 }}>Add Session Plan</Text>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <XMarkIcon size={20} color={TEXT_SUB} />
            </TouchableOpacity>
          </View>
          <Text style={{ color: TEXT_SUB, fontSize: 13, lineHeight: 19, paddingHorizontal: wp("5%"), marginTop: 8 }}>
            A session plan is required before starting the training session. Please complete it to continue.
          </Text>

          {loading ? (
            <View style={{ padding: 32, alignItems: "center" }}>
              <ActivityIndicator color={GOLD_LIGHT} />
            </View>
          ) : (
            <ScrollView contentContainerStyle={{ padding: wp("5%") }} keyboardShouldPersistTaps="handled">
              {sessions.map((s, i) => {
                const k = keyOf(s.date, s.time);
                return (
                  <View key={i} style={{
                    backgroundColor: CARD2, borderRadius: 14, borderWidth: 1, borderColor: BORDER,
                    padding: 12, marginBottom: 12,
                  }}>
                    <Text style={{ color: TEXT, fontWeight: "600", fontSize: 13, marginBottom: 8 }}>
                      {formatLabel(s.date, s.time)}
                    </Text>
                    <TextInput
                      value={plans[k] || ""}
                      onChangeText={(t) => setPlans((prev) => ({ ...prev, [k]: t }))}
                      placeholder="Write session plan"
                      placeholderTextColor="#5A4E30"
                      multiline
                      style={{
                        backgroundColor: "#141210", borderWidth: 1, borderColor: BORDER, borderRadius: 10,
                        padding: 10, color: TEXT, fontSize: 13, minHeight: 48, textAlignVertical: "top",
                      }}
                    />
                  </View>
                );
              })}
            </ScrollView>
          )}

          <View style={{
            flexDirection: "row", gap: 12, padding: wp("5%"), paddingTop: 8,
            borderTopWidth: 1, borderTopColor: BORDER,
          }}>
            <TouchableOpacity
              onPress={onClose}
              style={{
                flex: 1, borderWidth: 1.5, borderColor: GOLD_LIGHT, borderRadius: 30,
                alignItems: "center", paddingVertical: 13,
              }}
            >
              <Text style={{ color: GOLD_LIGHT, fontWeight: "bold", fontSize: 14 }}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleSubmit} disabled={submitting} style={{ flex: 1 }}>
              <LinearGradient
                colors={submitting ? ["#3A3324", "#2E2820"] : ["#E7CA66", "#C79B44", "#B8860B"]}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                style={{ paddingVertical: 13, borderRadius: 30, alignItems: "center", opacity: submitting ? 0.7 : 1 }}
              >
                <Text style={{ color: "#000", fontWeight: "bold", fontSize: 14 }}>
                  {submitting ? "Menyimpan..." : "Submit"}
                </Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}
