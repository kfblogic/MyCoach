// components/trainer/StatusTag.tsx
// Pill informasi status trainer: "Sedang Izin · ..." (block time / pause / vacation)
// dan "Libur" (hari ini tidak ada jadwal). Dipakai di Akun, Coach Profile, dan Home.
import React from "react";
import { Text, TouchableOpacity, View, type ViewStyle } from "react-native";
import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import { useMyScheduleStatus, type ActiveBlock } from "@hooks/trainer/useMyScheduleStatus";
import { endActiveScheduleBlocks } from "@lib/trainer/scheduleBlockActions";
import { showAppAlert } from "@components/ui/AppAlert";
import { logErrorToServer } from "@lib/errorLogger";

const pad2 = (n: number) => String(n).padStart(2, "0");
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

function untilLabel(end: Date): string {
  const today = new Date();
  const sameDay = end.toDateString() === today.toDateString();
  const clock = `${pad2(end.getHours())}.${pad2(end.getMinutes())}`;
  return sameDay ? clock : `${end.getDate()} ${MONTHS[end.getMonth()]} ${clock}`;
}

export function blockLabel(b: ActiveBlock): string {
  if (b.kind === "vacation") return `Sedang Izin · Cuti s/d ${untilLabel(b.endAt)}`;
  if (b.kind === "pause_bookings") return `Sedang Izin · Booking dijeda s/d ${untilLabel(b.endAt)}`;
  return `Sedang Izin · Blok waktu s/d ${untilLabel(b.endAt)}`;
}

function Pill({ text, tone, onPress }: { text: string; tone: "izin" | "libur"; onPress?: () => void }) {
  const izin = tone === "izin";
  const Wrapper: any = onPress ? TouchableOpacity : View;
  return (
    <Wrapper
      {...(onPress ? { onPress, activeOpacity: 0.8 } : {})}
      style={{
        alignSelf: "flex-start",
        backgroundColor: izin ? "#2F2821" : C.surfaceAlt,
        borderWidth: 1,
        borderColor: izin ? "#E0974D" : C.border,
        borderRadius: 999,
        paddingHorizontal: cw(2.8),
        paddingVertical: cw(1),
      }}
    >
      <Text
        numberOfLines={1}
        style={{ fontFamily: F.bodySemiBold, fontSize: cw(2.9), color: izin ? "#E0974D" : C.textSecondary }}
      >
        {text}
      </Text>
    </Wrapper>
  );
}

/**
 * Tag status untuk trainer yang sedang login. `showLibur` mematikan tag Libur di
 * layar yang memang cuma butuh tag Izin (mis. Akun / Coach Profile).
 */
export default function StatusTag({
  trainerId,
  showLibur = true,
  style,
}: {
  trainerId?: string | null;
  showLibur?: boolean;
  /** Margin/posisi dari layar pemakai — hanya diterapkan saat tag benar-benar tampil. */
  style?: ViewStyle;
}) {
  const { activeBlock, libur } = useMyScheduleStatus(trainerId);
  if (!activeBlock && !(showLibur && libur)) return null;
  return (
    <View style={[{ gap: cw(1.4) }, style]}>
      {activeBlock ? (
        <Pill
          tone="izin"
          text={`${blockLabel(activeBlock)} · Ketuk untuk akhiri`}
          onPress={() =>
            showAppAlert({
              type: "warning",
              title: "Akhiri Izin?",
              message: "Kamu akan kembali tampil di pencarian customer dan bisa menerima booking baru.",
              actions: [
                { label: "Batal", style: "cancel" },
                {
                  label: "Akhiri",
                  onPress: () => {
                    if (!trainerId) return;
                    endActiveScheduleBlocks(trainerId).catch((error) => {
                      logErrorToServer({ error, tag: "StatusTag:endBlock" });
                      showAppAlert({ type: "error", title: "Gagal", message: "Tidak dapat mengakhiri izin. Coba lagi." });
                    });
                  },
                },
              ],
            })
          }
        />
      ) : null}
      {showLibur && libur ? <Pill tone="libur" text="Libur" /> : null}
    </View>
  );
}
