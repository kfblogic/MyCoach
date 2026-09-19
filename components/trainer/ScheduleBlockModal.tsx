// components/trainer/ScheduleBlockModal.tsx
import React, { useEffect, useState } from "react";
import { View, Text, TextInput, TouchableOpacity, Modal, Platform } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { CrossIcon as XMarkIcon, ClockIcon, CalendarIcon as CalendarDaysIcon } from "@lib/icons";
import { insertScheduleBlock, type ScheduleBlockKind } from "@lib/trainer/scheduleBlockActions";
import { showAppAlert } from "@components/ui/AppAlert";
import { C, F } from "@components/auth/AuthTokens";
import { useAppLockActivity } from "@components/security/AppLockGate";

type Props = {
  visible: boolean;
  kind: ScheduleBlockKind;
  trainerId: string;
  onClose: () => void;
  onSaved: () => void;
};

const REASONS: Record<ScheduleBlockKind, string[]> = {
  block_time: ["Break", "Travel", "Personal"],
  vacation: ["Vacation", "Sick", "Personal"],
  pause_bookings: [],
};

const TITLES: Record<ScheduleBlockKind, string> = {
  block_time: "Block Time",
  vacation: "Vacation Mode",
  pause_bookings: "Pause New Bookings",
};

const PAUSE_OPTIONS = [
  { label: "1 Hour", value: "1h" },
  { label: "Today", value: "today" },
  { label: "Until Tomorrow", value: "tomorrow" },
  { label: "Custom", value: "custom" },
] as const;

function endOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
}
function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export default function ScheduleBlockModal({ visible, kind, trainerId, onClose, onSaved }: Props) {
  const touchLock = useAppLockActivity();
  const [reason, setReason] = useState<string>("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  // block_time: time-of-day pickers (applies to today)
  const [startTime, setStartTime] = useState(new Date());
  const [endTime, setEndTime] = useState(new Date(Date.now() + 30 * 60 * 1000));
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);

  // vacation: date-range pickers
  const [startDate, setStartDate] = useState(new Date());
  const [endDate, setEndDate] = useState(new Date(Date.now() + 3 * 24 * 60 * 60 * 1000));
  const [showStartDatePicker, setShowStartDatePicker] = useState(false);
  const [showEndDatePicker, setShowEndDatePicker] = useState(false);

  // pause_bookings
  const [pauseOption, setPauseOption] = useState<(typeof PAUSE_OPTIONS)[number]["value"]>("1h");
  const [customEnd, setCustomEnd] = useState(new Date(Date.now() + 2 * 60 * 60 * 1000));
  const [showCustomPicker, setShowCustomPicker] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setReason("");
    setNotes("");
    setSaving(false);
  }, [visible, kind]);

  const fmtTime = (d: Date) => d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const fmtDate = (d: Date) => d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "2-digit" });

  const handleConfirm = async () => {
    try {
      setSaving(true);
      let startAt: Date;
      let endAt: Date;

      if (kind === "block_time") {
        const today = new Date();
        startAt = new Date(today.getFullYear(), today.getMonth(), today.getDate(), startTime.getHours(), startTime.getMinutes());
        endAt = new Date(today.getFullYear(), today.getMonth(), today.getDate(), endTime.getHours(), endTime.getMinutes());
      } else if (kind === "vacation") {
        startAt = startOfDay(startDate);
        endAt = endOfDay(endDate);
      } else {
        startAt = new Date();
        if (pauseOption === "1h") endAt = new Date(startAt.getTime() + 60 * 60 * 1000);
        else if (pauseOption === "today") endAt = endOfDay(startAt);
        else if (pauseOption === "tomorrow") endAt = endOfDay(new Date(startAt.getTime() + 24 * 60 * 60 * 1000));
        else endAt = customEnd;
      }

      if (endAt <= startAt) {
        showAppAlert({ type: "error", title: "Waktu Tidak Valid", message: "Waktu selesai harus setelah waktu mulai." });
        setSaving(false);
        return;
      }

      await insertScheduleBlock({ trainerId, kind, startAt, endAt, reason, notes });
      onSaved();
      onClose();
    } catch (e: any) {
      logErrorToServer({ error: e, tag: `ScheduleBlockModal:${kind}` });
      showAppAlert({ type: "error", title: "Error", message: "Gagal menyimpan. Coba lagi." });
    } finally {
      setSaving(false);
    }
  };

  const reasons = REASONS[kind];
  const FIELD_BG = C.surfaceAlt;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View onTouchStart={touchLock} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "center", paddingHorizontal: 20 }}>
        <View style={{ backgroundColor: C.surface, borderRadius: 24, padding: 20 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
            <Text style={{ color: C.textPrimary, fontSize: 18, fontFamily: F.heading }}>{TITLES[kind]}</Text>
            <TouchableOpacity onPress={onClose}>
              <XMarkIcon size={22} color={C.textSecondary} />
            </TouchableOpacity>
          </View>

          {kind === "block_time" && (
            <View style={{ marginBottom: 16 }}>
              {/* Figma: dua label terpisah (Start Time / End Time), bukan satu label untuk dua field */}
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6 }}>
                <Text style={{ flex: 1, color: C.textSecondary, fontSize: 12, fontFamily: F.body }}>Start Time</Text>
                <Text style={{ flex: 1, color: C.textSecondary, fontSize: 12, fontFamily: F.body }}>End Time</Text>
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <TouchableOpacity onPress={() => setShowStartPicker(true)} style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: FIELD_BG, borderRadius: 12, padding: 12 }}>
                  <ClockIcon size={16} color={C.textSecondary} />
                  <Text style={{ color: C.textPrimary }}>{fmtTime(startTime)}</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setShowEndPicker(true)} style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: FIELD_BG, borderRadius: 12, padding: 12 }}>
                  <ClockIcon size={16} color={C.textSecondary} />
                  <Text style={{ color: C.textPrimary }}>{fmtTime(endTime)}</Text>
                </TouchableOpacity>
              </View>
              {showStartPicker && (
                <DateTimePicker value={startTime} mode="time" display={Platform.OS === "ios" ? "spinner" : "default"}
                  onChange={(_, d) => { setShowStartPicker(Platform.OS === "ios"); if (d) setStartTime(d); }} />
              )}
              {showEndPicker && (
                <DateTimePicker value={endTime} mode="time" display={Platform.OS === "ios" ? "spinner" : "default"}
                  onChange={(_, d) => { setShowEndPicker(Platform.OS === "ios"); if (d) setEndTime(d); }} />
              )}
            </View>
          )}

          {kind === "vacation" && (
            <View style={{ marginBottom: 16 }}>
              <Text style={{ color: C.textSecondary, fontSize: 12, marginBottom: 6, fontFamily: F.body }}>Duration</Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <TouchableOpacity onPress={() => setShowStartDatePicker(true)} style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: FIELD_BG, borderRadius: 12, padding: 12 }}>
                  <CalendarDaysIcon size={16} color={C.textSecondary} />
                  <Text style={{ color: C.textPrimary }}>{fmtDate(startDate)}</Text>
                </TouchableOpacity>
                <Text style={{ color: C.textSecondary }}>-</Text>
                <TouchableOpacity onPress={() => setShowEndDatePicker(true)} style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: FIELD_BG, borderRadius: 12, padding: 12 }}>
                  <CalendarDaysIcon size={16} color={C.textSecondary} />
                  <Text style={{ color: C.textPrimary }}>{fmtDate(endDate)}</Text>
                </TouchableOpacity>
              </View>
              {showStartDatePicker && (
                <DateTimePicker value={startDate} mode="date" display={Platform.OS === "ios" ? "spinner" : "default"}
                  onChange={(_, d) => { setShowStartDatePicker(Platform.OS === "ios"); if (d) setStartDate(d); }} />
              )}
              {showEndDatePicker && (
                <DateTimePicker value={endDate} mode="date" display={Platform.OS === "ios" ? "spinner" : "default"}
                  onChange={(_, d) => { setShowEndDatePicker(Platform.OS === "ios"); if (d) setEndDate(d); }} />
              )}
            </View>
          )}

          {kind === "pause_bookings" && (
            <View style={{ marginBottom: 16 }}>
              <Text style={{ color: C.textSecondary, fontSize: 12, marginBottom: 8, fontFamily: F.body }}>Duration</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {PAUSE_OPTIONS.map((opt) => {
                  const active = pauseOption === opt.value;
                  return (
                    <TouchableOpacity
                      key={opt.value}
                      onPress={() => setPauseOption(opt.value)}
                      style={{ width: "47%", paddingVertical: 12, borderRadius: 12, alignItems: "center", borderWidth: 1, borderColor: active ? C.primary : "transparent", backgroundColor: active ? C.primarySurface : FIELD_BG }}
                    >
                      <Text style={{ color: active ? C.primary : C.textPrimary, fontWeight: active ? "700" : "500" }}>{opt.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              {pauseOption === "custom" && (
                <TouchableOpacity onPress={() => setShowCustomPicker(true)} style={{ marginTop: 10, flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: FIELD_BG, borderRadius: 12, padding: 12 }}>
                  <ClockIcon size={16} color={C.textSecondary} />
                  <Text style={{ color: C.textPrimary }}>{customEnd.toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</Text>
                </TouchableOpacity>
              )}
              {showCustomPicker && (
                <DateTimePicker value={customEnd} mode="datetime" display={Platform.OS === "ios" ? "spinner" : "default"}
                  onChange={(_, d) => { setShowCustomPicker(Platform.OS === "ios"); if (d) setCustomEnd(d); }} />
              )}
            </View>
          )}

          {reasons.length > 0 && (
            <View style={{ marginBottom: 16 }}>
              <Text style={{ color: C.textSecondary, fontSize: 12, marginBottom: 8, fontFamily: F.body }}>Reason</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {reasons.map((r) => {
                  const active = reason === r;
                  return (
                    <TouchableOpacity
                      key={r}
                      onPress={() => setReason(r)}
                      style={{ paddingVertical: 10, paddingHorizontal: 14, borderRadius: 10, borderWidth: 1, borderColor: active ? C.primary : "transparent", backgroundColor: active ? C.primarySurface : FIELD_BG }}
                    >
                      <Text style={{ color: active ? C.primary : C.textPrimary }}>{r}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}

          <TextInput
            placeholder="Notes"
            placeholderTextColor={C.placeholder}
            value={notes}
            onChangeText={setNotes}
            multiline
            style={{ backgroundColor: FIELD_BG, borderRadius: 12, padding: 12, minHeight: 70, textAlignVertical: "top", color: C.textPrimary, marginBottom: 18, fontFamily: F.body }}
          />

          <View style={{ flexDirection: "row", gap: 10 }}>
            <TouchableOpacity onPress={onClose} style={{ flex: 1, borderWidth: 1, borderColor: C.primary, borderRadius: 12, paddingVertical: 14, alignItems: "center" }}>
              <Text style={{ color: C.primary, fontWeight: "700" }}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleConfirm} disabled={saving} style={{ flex: 1, backgroundColor: C.primary, borderRadius: 12, paddingVertical: 14, alignItems: "center", opacity: saving ? 0.7 : 1 }}>
              <Text style={{ color: "#1C1C1C", fontWeight: "700" }}>{saving ? "..." : "Confirm"}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}
