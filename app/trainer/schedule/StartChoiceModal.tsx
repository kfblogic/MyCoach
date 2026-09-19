// StartChoiceModal.tsx
// Modal pilihan sebelum memulai sesi: langsung mulai latihan atau isi health
// assessment dulu. Ditampilkan sebelum CustomerHealthModal (lihat schedule/index.tsx).

import React from "react";
import { View, Text, TouchableOpacity, Modal } from "react-native";
import {
  CrossIcon as XMarkIcon,
  HeartIcon,
  BookingsCompleteIcon as ClipboardDocumentCheckIcon,
} from "@lib/icons";
import { widthPercentageToDP as wp } from "react-native-responsive-screen";

const GOLD = "#C79B44";
const GOLD_LIGHT = "#E7CA66";
const CARD = "#1A1812";
const CARD2 = "#1F1E1A";
const TEXT = "#F3E8C9";
const TEXT_SUB = "#A89060";
const BORDER = "#2E2A1E";

export interface StartChoiceModalProps {
  visible: boolean;
  onClose: () => void;
  onStartNow: () => void;
  onCompleteAssessment: () => void;
}

function OptionRow({
  icon, title, desc, onPress,
}: { icon: React.ReactNode; title: string; desc: string; onPress: () => void }) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.85}
      style={{
        flexDirection: "row", alignItems: "center", gap: 14,
        backgroundColor: CARD2, borderWidth: 1, borderColor: BORDER,
        borderRadius: 16, padding: 14, marginTop: 12,
      }}
    >
      <View style={{
        width: 48, height: 48, borderRadius: 12, backgroundColor: "#2A2110",
        alignItems: "center", justifyContent: "center",
      }}>
        {icon}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: TEXT, fontWeight: "bold", fontSize: 16, letterSpacing: 0.3 }}>
          {title}
        </Text>
        <Text style={{ color: TEXT_SUB, fontSize: 12, marginTop: 3, lineHeight: 17 }}>
          {desc}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

export default function StartChoiceModal({
  visible, onClose, onStartNow, onCompleteAssessment,
}: StartChoiceModalProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "center", padding: wp("6%") }}>
        <View style={{ backgroundColor: CARD, borderRadius: 20, borderWidth: 1, borderColor: BORDER, padding: 18 }}>
          <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between" }}>
            <Text style={{ color: TEXT, fontWeight: "bold", fontSize: 18, flex: 1, paddingRight: 12 }}>
              Start Your First Session
            </Text>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <XMarkIcon size={20} color={TEXT_SUB} />
            </TouchableOpacity>
          </View>

          <Text style={{ color: TEXT_SUB, fontSize: 13, lineHeight: 19, marginTop: 8 }}>
            Please choose whether to conduct the health assessment first or proceed directly to
            the training session, based on your agreement with the member.
          </Text>

          <OptionRow
            icon={<HeartIcon size={22} color={GOLD_LIGHT} />}
            title="Start Training"
            desc="Skip the assessment for now and begin the training session immediately"
            onPress={onStartNow}
          />
          <OptionRow
            icon={<ClipboardDocumentCheckIcon size={22} color={GOLD_LIGHT} />}
            title="Complete Assessment"
            desc="Evaluate the member's health and fitness before beginning today's training"
            onPress={onCompleteAssessment}
          />
        </View>
      </View>
    </Modal>
  );
}
