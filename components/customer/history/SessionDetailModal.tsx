import React from "react";
import { View, Text, TouchableOpacity, ScrollView, Modal, Image } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
// Ikon paket Figma; nama lama dipertahankan sebagai alias agar JSX tak berubah.
import { CrossIcon as XMarkIcon, BankIcon as CreditCardIcon, LocationIcon as MapPinIcon } from "@lib/icons";
import SignedImage from "@components/ui/SignedImage";
import { openMapsNavigation } from "@lib/openMapsNavigation";

type TrainingSessionReport = {
  booking_id: string;
  session_date: string;
  session_time: string;
  duration_minutes?: number | null;
  calories_burned?: number | null;
  trainings?: string[] | null;
  needs?: string[] | null;
  feedback?: string | null;
  photo_path?: string[] | null;
};

export type SessionItem = {
  id: string;
  booking: any;
  bookingId: string;
  coach_name: string;
  category_names: string[];
  date: string;
  times: string[];
  sessions: { date: string; time: string; status?: string }[];
  status_group: "pending_payment" | "pending_confirmation" | "completed" | "ongoing" | "upcoming" | "cancelled";
  status_raw: string;
  notes?: string | null;
};

type RescheduleDraft = {
  bookingId: string;
  trainerId: string | null;
  serviceCategoryId: string | null;
  sessions: { date: string; time: string }[];
};

type Props = {
  visible: boolean;
  item: SessionItem | null;
  selectedTime: string | null;
  onSelectTime: (t: string) => void;
  onClose: () => void;

  currentSessionStatus: string | null;

  reportsLoading: boolean;
  currentSessionReport: TrainingSessionReport | null;

  notes?: string | null;

  onGoFeedback: () => void;

  reschedDraft: RescheduleDraft | null;
  confirmingReschedule: boolean;
  onCancelDraft: () => void;
  onConfirmReschedule: () => void;

  cancellingSession: boolean;
  onCancelSession: () => void;

  onRescheduleOne: () => void;

  canManageUpcoming: boolean;

  showPayNow: boolean;
  paying: boolean;
  onPayNow: () => void;
};

const SessionDetailModal: React.FC<Props> = ({
  visible,
  item,
  selectedTime,
  onSelectTime,
  onClose,
  currentSessionStatus,
  reportsLoading,
  currentSessionReport,
  notes,
  onGoFeedback,
  reschedDraft,
  confirmingReschedule,
  onCancelDraft,
  onConfirmReschedule,
  cancellingSession,
  onCancelSession,
  onRescheduleOne,
  canManageUpcoming,
  showPayNow,
  paying,
  onPayNow,
}) => {
  const title =
    currentSessionStatus === "completed"
      ? "Training Summary"
      : currentSessionStatus === "ongoing"
        ? "Ongoing Training"
        : currentSessionStatus === "cancelled" || currentSessionStatus === "cancel_pending"
          ? "Cancelled Training"
          : currentSessionStatus === "pending_confirmation"
            ? "Menunggu Konfirmasi Trainer"
            : showPayNow
              ? "Payment Pending"
              : "Upcoming Training";

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View className="flex-1 bg-black/70 justify-center items-center px-4">
        <View className="w-full max-w-3xl bg-[#0F0F0F] rounded-3xl border border-[#E7CA66]/20 p-6 max-h-[85%]">
          <ScrollView showsVerticalScrollIndicator>
            <View className="flex-row justify-between items-start mb-3">
              <View className="flex-1 pr-6">
                <Text className="text-[#E7CA66] text-2xl font-extrabold">{title}</Text>

                {item && (
                  <View className="mt-2">
                    <Text className="text-gray-300 text-sm">
                      <Text className="text-[#C79B44] font-semibold">
                        {item.category_names?.length ? item.category_names.join(" • ") : "Personal Coaching"}
                      </Text>{" "}
                      • {item.coach_name}
                    </Text>

                    <Text className="text-gray-400 text-xs mt-1">
                      Tanggal sesi: <Text className="text-[#B8860B] font-semibold">{item.date}</Text>
                      {selectedTime ? (
                        <>
                          {"  "}• Jam: <Text className="text-[#B8860B] font-semibold">{selectedTime}</Text>
                        </>
                      ) : null}
                    </Text>
                  </View>
                )}
              </View>

              <TouchableOpacity onPress={onClose} className="p-2 bg-[#1C1B1B] rounded-full border border-[#E7CA66]/20">
                <XMarkIcon size={20} color="#E7CA66" />
              </TouchableOpacity>
            </View>

            {item && (
              <>
                {item.booking?.address?.latitude && item.booking?.address?.longitude ? (
                  <View className="mt-1 mb-3 bg-[#161616] rounded-2xl border border-[#E7CA66]/15 p-3">
                    <View className="flex-row items-start gap-2">
                      <MapPinIcon size={16} color="#E7CA66" />
                      <View className="flex-1">
                        <Text className="text-white text-xs font-semibold" numberOfLines={1}>
                          {item.booking.address.name || "Lokasi Latihan"}
                        </Text>
                        {item.booking.address.address ? (
                          <Text className="text-gray-400 text-[11px] mt-0.5" numberOfLines={2}>
                            {item.booking.address.address}
                          </Text>
                        ) : null}
                      </View>
                    </View>
                    <TouchableOpacity
                      onPress={() =>
                        openMapsNavigation(
                          item.booking.address.latitude,
                          item.booking.address.longitude,
                          item.booking.address.name
                        )
                      }
                      activeOpacity={0.85}
                      className="mt-2 self-end flex-row items-center gap-1.5 rounded-lg px-3 py-2"
                      style={{ backgroundColor: "#E7CA6620" }}
                    >
                      <MapPinIcon size={13} color="#E7CA66" />
                      <Text className="text-[#E7CA66] text-[11px] font-semibold">Buka di Maps</Text>
                    </TouchableOpacity>
                  </View>
                ) : null}

                {item.times.length > 1 && (
                  <View className="mt-1 mb-3">
                    <Text className="text-[#E7CA66] text-[13px] font-semibold mb-2">Pilih sesi (jam)</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                      {item.times.map((t) => {
                        const isActive = selectedTime === t;
                        return (
                          <TouchableOpacity
                            key={t}
                            onPress={() => onSelectTime(t)}
                            className={`px-3 py-1.5 rounded-full mr-2 border ${
                              isActive ? "bg-[#E7CA66] border-[#E7CA66]" : "bg-[#181818] border-[#E7CA66]/30"
                            }`}
                          >
                            <Text className={`text-xs ${isActive ? "text-black" : "text-gray-200"}`}>{t}</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </View>
                )}

                {selectedTime && (
                  <View className="mt-1 mb-3">
                    <Text className="text-gray-300 text-xs mb-1">Status sesi:</Text>
                    <View className="flex-row items-center">
                      <View
                        className={`px-3 py-1 rounded-full ${
                          currentSessionStatus === "completed"
                            ? "bg-[#22c55e]/15 border border-[#22c55e]/40"
                            : currentSessionStatus === "cancelled" || currentSessionStatus === "cancel_pending"
                              ? "bg-[#f87171]/15 border border-[#f87171]/40"
                              : "bg-[#E7CA66]/15 border border-[#E7CA66]/40"
                        }`}
                      >
                        <Text
                          className={`text-[11px] font-semibold ${
                            currentSessionStatus === "completed"
                              ? "text-[#22c55e]"
                              : currentSessionStatus === "cancelled" || currentSessionStatus === "cancel_pending"
                                ? "text-[#fca5a5]"
                                : "text-[#E7CA66]"
                          }`}
                        >
                          {(currentSessionStatus ?? "upcoming").toUpperCase()}
                        </Text>
                      </View>
                    </View>
                  </View>
                )}

                <View className="border-t border-neutral-800 pt-4 mb-2">
                  <Text className="text-[#E7CA66] font-semibold mb-2 text-lg">Jadwal Sesi</Text>
                  {item.sessions?.length ? (
                    item.sessions.map((s, i) => (
                      <Text key={`${s.date}-${s.time}-${i}`} className="text-gray-300 text-sm mb-1">
                        • {s.date} — {s.time.slice(0, 5)}
                      </Text>
                    ))
                  ) : (
                    <Text className="text-neutral-500 text-sm">Belum ada sesi.</Text>
                  )}
                </View>

                {/* ✅ tombol bayar ulang hanya di modal, dan dibuat lebih bagus */}
                {showPayNow && (
                  <View className="mt-4 rounded-2xl overflow-hidden border border-[#E7CA66]/20">
                    <LinearGradient
                      colors={["rgba(231,202,102,0.14)", "rgba(199,155,68,0.06)", "rgba(0,0,0,0)"]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={{ padding: 14 }}
                    >
                      <View className="flex-row items-center justify-between">
                        <View className="flex-1 pr-3">
                          <Text className="text-[#E7CA66] font-semibold text-[15px]">Pembayaran Pending</Text>
                          <Text className="text-gray-300 text-[12px] mt-1 leading-5">
                            Lanjutkan pembayaran kamu. Kalau link sebelumnya sudah tidak aktif, sistem akan buat yang baru.
                          </Text>
                        </View>

                        <View className="w-10 h-10 rounded-2xl bg-[#E7CA66]/15 border border-[#E7CA66]/25 items-center justify-center">
                          <CreditCardIcon size={20} color="#E7CA66" />
                        </View>
                      </View>

                      <TouchableOpacity
                        activeOpacity={0.9}
                        onPress={onPayNow}
                        disabled={paying}
                        className="mt-3 rounded-full overflow-hidden"
                      >
                        <LinearGradient
                          colors={paying ? ["#3f3f3f", "#262626"] : ["#E7CA66", "#C79B44", "#B8860B"]}
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 1 }}
                          style={{
                            borderRadius: 9999,
                            paddingVertical: 12,
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <Text className={`text-[13px] font-extrabold ${paying ? "text-gray-200" : "text-black"}`}>
                            {paying ? "Memproses..." : "Bayar Ulang"}
                          </Text>
                        </LinearGradient>
                      </TouchableOpacity>

                      <Text className="text-[10px] text-gray-500 mt-2">
                        Tips: jika baru saja bayar, tunggu beberapa detik lalu refresh.
                      </Text>
                    </LinearGradient>
                  </View>
                )}

                {/* laporan sesi dll tetap */}
                <View className="mt-3">
                  {reportsLoading ? (
                    <Text className="text-gray-400 text-xs">Memuat laporan sesi…</Text>
                  ) : currentSessionStatus !== "completed" ? (
                    <Text className="text-gray-400 text-xs">Sesi ini belum completed, laporan belum tersedia.</Text>
                  ) : !currentSessionReport ? (
                    <Text className="text-gray-400 text-xs">Laporan sesi belum tersedia untuk jam ini.</Text>
                  ) : (
                    <>
                      <Text className="text-[#E7CA66] font-semibold text-lg mb-2 mt-2">Laporan Sesi</Text>

                      <View className="mb-2">
                        <Text className="text-gray-300 text-xs">
                          Durasi: <Text className="text-white">{currentSessionReport.duration_minutes ?? "-"} menit</Text>
                        </Text>
                        <Text className="text-gray-300 text-xs mt-1">
                          Kalori terbakar: <Text className="text-white">{currentSessionReport.calories_burned ?? "-"} kkal</Text>
                        </Text>
                      </View>

                      {currentSessionReport.trainings?.length ? (
                        <View className="mb-2">
                          <Text className="text-gray-300 text-xs mb-1">Latihan yang dilakukan:</Text>
                          {currentSessionReport.trainings.map((t, idx) => (
                            <Text key={idx} className="text-white text-xs">
                              • {t}
                            </Text>
                          ))}
                        </View>
                      ) : null}

                      {currentSessionReport.needs?.length ? (
                        <View className="mb-2">
                          <Text className="text-gray-300 text-xs mb-1">Kebutuhan / catatan:</Text>
                          {currentSessionReport.needs.map((n, idx) => (
                            <Text key={idx} className="text-white text-xs">
                              • {n}
                            </Text>
                          ))}
                        </View>
                      ) : null}

                      {currentSessionReport.feedback && (
                        <View className="mb-2">
                          <Text className="text-gray-300 text-xs mb-1">Feedback dari trainer:</Text>
                          <Text className="text-white text-xs">{currentSessionReport.feedback}</Text>
                        </View>
                      )}

                      {currentSessionReport.photo_path?.length ? (
                        <View className="mt-3">
                          <Text className="text-gray-300 text-xs mb-2">Foto bukti sesi:</Text>
                          <View className="flex-row flex-wrap gap-2">
                            {currentSessionReport.photo_path.map((url, idx) => (
                              <View
                                key={idx}
                                className="bg-[#222222] rounded-xl overflow-hidden w-1/3"
                                style={{ aspectRatio: 3 / 4 }}
                              >
                                <SignedImage
                                  bucket="training-session-photos"
                                  path={url}
                                  className="w-full h-full"
                                  resizeMode="cover"
                                />
                              </View>
                            ))}
                          </View>
                        </View>
                      ) : null}
                    </>
                  )}
                </View>

                {notes?.trim() ? (
                  <View className="mt-4 border-t border-neutral-800 pt-4">
                    <Text className="text-[#E7CA66] font-semibold mb-2 text-lg">Catatan</Text>
                    <Text className="text-gray-300 text-sm leading-6">{notes}</Text>
                  </View>
                ) : null}

                {currentSessionStatus === "completed" && (
                  <TouchableOpacity className="w-full mt-6 rounded-full overflow-hidden" onPress={onGoFeedback}>
                    <LinearGradient
                      colors={["#E7CA66", "#C79B44", "#B8860B"]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={{
                        borderRadius: 9999,
                        paddingVertical: 14,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Text className="text-black font-semibold">Feedback</Text>
                    </LinearGradient>
                  </TouchableOpacity>
                )}

                {/* reschedule block & manage booking (tetap) */}
                {reschedDraft && item && reschedDraft.bookingId === item.bookingId && (
                  <View className="mt-5 bg-[#161616] rounded-2xl border border-[#E7CA66]/20 p-3">
                    <Text className="text-[#E7CA66] font-semibold mb-2">Confirm Reschedule</Text>
                    <Text className="text-gray-300 text-xs mb-2">{reschedDraft.sessions.length} sesi dipilih:</Text>

                    {reschedDraft.sessions.slice(0, 3).map((s, i) => (
                      <Text key={`${s.date}-${s.time}-${i}`} className="text-neutral-400 text-xs">
                        • {s.date} — {s.time}
                      </Text>
                    ))}

                    {reschedDraft.sessions.length > 3 && (
                      <Text className="text-neutral-500 text-[10px] mt-1">+{reschedDraft.sessions.length - 3} lainnya</Text>
                    )}

                    <View className="flex-row gap-2 mt-3">
                      <TouchableOpacity
                        onPress={onCancelDraft}
                        className="flex-1 py-3 rounded-full border border-[#E7CA66]/30 bg-[#141414]"
                      >
                        <Text className="text-[#E7CA66] text-center font-semibold">Batalkan Draft</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        onPress={onConfirmReschedule}
                        disabled={confirmingReschedule}
                        className="flex-1 rounded-full overflow-hidden"
                      >
                        <LinearGradient
                          colors={confirmingReschedule ? ["#3f3f3f", "#262626"] : ["#E7CA66", "#C79B44", "#B8860B"]}
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 1 }}
                          style={{
                            borderRadius: 9999,
                            paddingVertical: 12,
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <Text className={`text-[13px] font-extrabold ${confirmingReschedule ? "text-gray-200" : "text-black"}`}>
                            {confirmingReschedule ? "Memproses..." : "Confirm Reschedule"}
                          </Text>
                        </LinearGradient>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}

                {canManageUpcoming && currentSessionStatus === "upcoming" && (
                  <View className="mt-5 border-t border-neutral-800 pt-4">
                    <Text className="text-[#E7CA66] font-semibold text-lg mb-2">Manage Booking</Text>
                    <Text className="text-gray-300 text-sm mb-4">Kamu bisa reschedule atau membatalkan sesi latihan ini.</Text>

                    <View className="flex-row justify-between gap-3">
                      <TouchableOpacity
                        activeOpacity={0.9}
                        disabled={cancellingSession}
                        onPress={onCancelSession}
                        className="flex-1 py-4 rounded-full border border-[#E7CA66]/30 bg-[#141414]"
                      >
                        <Text className="text-[#E7CA66] font-semibold text-center">
                          {cancellingSession ? "Memproses..." : "Batalkan Sesi Ini"}
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity activeOpacity={0.9} onPress={onRescheduleOne} className="flex-1 rounded-full overflow-hidden">
                        <LinearGradient
                          colors={["#E7CA66", "#C79B44", "#B8860B"]}
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 1 }}
                          style={{
                            borderRadius: 9999,
                            paddingVertical: 14,
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <Text className="text-black font-semibold">Reschedule</Text>
                        </LinearGradient>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}

                <TouchableOpacity onPress={onClose} className="mt-6 py-2">
                  <Text className="text-gray-400 text-center text-sm">Close</Text>
                </TouchableOpacity>
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

export default SessionDetailModal;
