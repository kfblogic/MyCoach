// ShareNotesModal.tsx — Figma Bookings/Share a Notes Single.png & Share a
// Notes Couple/Group.png. Ditampilkan setelah trainer submit Finish Session.
// Single customer: 1 textarea. Couple/group: accordion per-participant,
// masing-masing dapat catatan individual (tabel session_notes).

import React, { useState } from "react";
import {
  View, Text, TouchableOpacity, Modal, TextInput, ScrollView, Image, ActivityIndicator,
} from "react-native";
import { CrossIcon as XMarkIcon, BookingsCompleteIcon as ClipboardDocumentCheckIcon, ChevronDownIcon, ChevronUpIcon } from "@lib/icons";
import { LinearGradient } from "expo-linear-gradient";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { shareSessionNotes } from "@lib/trainer/sessionNotesActions";
import { showAppAlert } from "@components/ui/AppAlert";

const GOLD_LIGHT = "#E7CA66";
const CARD = "#1A1812";
const CARD2 = "#1F1E1A";
const TEXT = "#F3E8C9";
const TEXT_SUB = "#A89060";
const BORDER = "#2E2A1E";

export type NoteParticipant = { id: string; name: string; avatar: string };

export interface ShareNotesModalProps {
  visible: boolean;
  bookingId: string;
  sessionDate: string;
  sessionTime: string;
  trainerId: string;
  participants: NoteParticipant[];
  onClose: () => void;
}

export default function ShareNotesModal({
  visible, bookingId, sessionDate, sessionTime, trainerId, participants, onClose,
}: ShareNotesModalProps) {
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [expandedId, setExpandedId] = useState<string | null>(participants[0]?.id ?? null);
  const [submitting, setSubmitting] = useState(false);
  // Tanpa inset ini tombol Submit tertimpa navigation bar Android.
  const insets = useSafeAreaInsets();
  const isGroup = participants.length > 1;

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      await shareSessionNotes(
        bookingId, sessionDate, sessionTime, trainerId,
        participants.map((p) => ({ customerId: p.id, noteText: notes[p.id] || "" }))
      );
      onClose();
    } catch (e: any) {
      showAppAlert({ type: "error", title: "Gagal Membagikan", message: e?.message || "Tidak bisa membagikan catatan." });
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
            flexDirection: "row", alignItems: "center", justifyContent: "space-between",
            paddingHorizontal: wp("5%"),
          }}>
            <Text style={{ color: TEXT, fontWeight: "bold", fontSize: 17 }}>Share a Notes</Text>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <XMarkIcon size={20} color={TEXT_SUB} />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={{ padding: wp("5%") }} keyboardShouldPersistTaps="handled">
            <View style={{ alignItems: "center", marginBottom: 18 }}>
              <View style={{
                width: 56, height: 56, borderRadius: 14, backgroundColor: GOLD_LIGHT,
                alignItems: "center", justifyContent: "center", marginBottom: 10,
              }}>
                <ClipboardDocumentCheckIcon size={28} color="#000" />
              </View>
              <Text style={{ color: TEXT, fontWeight: "bold", fontSize: 18, letterSpacing: 0.5 }}>
                SESSION COMPLETED
              </Text>
            </View>

            {!isGroup ? (
              <TextInput
                value={notes[participants[0]?.id] || ""}
                onChangeText={(t) => setNotes((prev) => ({ ...prev, [participants[0].id]: t }))}
                placeholder="Share Notes to Members..."
                placeholderTextColor="#5A4E30"
                multiline
                style={{
                  backgroundColor: CARD2, borderWidth: 1, borderColor: BORDER, borderRadius: 12,
                  padding: 12, color: TEXT, fontSize: 13, minHeight: 90, textAlignVertical: "top",
                }}
              />
            ) : (
              participants.map((p) => {
                const expanded = expandedId === p.id;
                return (
                  <View key={p.id} style={{
                    backgroundColor: CARD2, borderRadius: 12, borderWidth: 1, borderColor: BORDER,
                    marginBottom: 10, overflow: "hidden",
                  }}>
                    <TouchableOpacity
                      onPress={() => setExpandedId(expanded ? null : p.id)}
                      style={{ flexDirection: "row", alignItems: "center", padding: 12, gap: 10 }}
                    >
                      <Image source={{ uri: p.avatar }} style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: CARD }} />
                      <Text style={{ color: TEXT, fontSize: 13, fontWeight: "600", flex: 1 }}>{p.name}</Text>
                      {expanded ? <ChevronUpIcon size={16} color={TEXT_SUB} /> : <ChevronDownIcon size={16} color={TEXT_SUB} />}
                    </TouchableOpacity>
                    {expanded && (
                      <TextInput
                        value={notes[p.id] || ""}
                        onChangeText={(t) => setNotes((prev) => ({ ...prev, [p.id]: t }))}
                        placeholder="Share Notes to Members..."
                        placeholderTextColor="#5A4E30"
                        multiline
                        style={{
                          margin: 12, marginTop: 0, backgroundColor: "#141210", borderWidth: 1, borderColor: BORDER,
                          borderRadius: 10, padding: 10, color: TEXT, fontSize: 13, minHeight: 70, textAlignVertical: "top",
                        }}
                      />
                    )}
                  </View>
                );
              })
            )}
          </ScrollView>

          <View style={{ padding: wp("5%"), paddingTop: 8, paddingBottom: wp("5%") + insets.bottom, borderTopWidth: 1, borderTopColor: BORDER }}>
            <TouchableOpacity onPress={handleSubmit} disabled={submitting}>
              <LinearGradient
                colors={submitting ? ["#3A3324", "#2E2820"] : ["#E7CA66", "#C79B44", "#B8860B"]}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                style={{ paddingVertical: 14, borderRadius: 30, alignItems: "center", opacity: submitting ? 0.7 : 1 }}
              >
                <Text style={{ color: "#000", fontWeight: "bold", fontSize: 15 }}>
                  {submitting ? "Membagikan..." : "Submit"}
                </Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}
