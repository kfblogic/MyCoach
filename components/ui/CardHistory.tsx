import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  Modal,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Image,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import {
  VerifiedIcon as CheckBadgeIcon,
  ClockIcon,
  CalendarIcon as CalendarDaysIcon,
  CrossIcon as XMarkIcon,
  PlayIconFigma as PlayCircleIcon,
  CheckCircleIcon,
  WarningIcon as ExclamationCircleIcon,
  EditIcon as PencilSquareIcon,
} from "@lib/icons";
import { showAppAlert } from "@components/ui/AppAlert";

export type Status =
  | "completed"
  | "ongoing"
  | "upcoming"
  | "pending_payment"
  | "cancelled";

export type TrainingFlow =
  | "waiting_trainer_start"
  | "training_in_progress"
  | "waiting_trainer_done"
  | "waiting_customer_confirm"
  | "completed"
  | "cancelled";

export type Training = {
  id: number;
  coach: string;
  category: string;
  sessions: string;
  price: string;
  status: Status;
  date: string;
  feedback?: string;
  suggestion?: string;
  exercisesDone?: string[];
  nutrition?: string[];
  notes?: string;
  location?: string;
  progress?: number;
  thumbnail?: string;
  flow?: TrainingFlow;
  trainerStartedAt?: string | null;
  trainerDoneAt?: string | null;
  customerConfirmedAt?: string | null;
};

type ActorRole = "customer" | "trainer";

interface CardHistoryProps {
  item: Training;
  viewedIds: number[];
  openTraining: (t: Training) => void;

  modalVisible: boolean;
  setModalVisible: (visible: boolean) => void;
  selected: Training | null;

  actorRole?: ActorRole;

  startTraining?: (id: number) => void;
  doneTraining?: (id: number) => void;
  customerConfirmDone?: (id: number) => void;

  cancelBooking: (id: number) => void;
  rescheduleBooking: (id: number, newDate: string) => void;
  reschedInput: string;
  setReschedInput: (v: string) => void;

  payNow?: (id: number) => void;
}

const CardHistory: React.FC<CardHistoryProps> = ({
  item,
  viewedIds,
  openTraining,
  modalVisible,
  setModalVisible,
  selected,
  actorRole = "customer",
  startTraining,
  doneTraining,
  customerConfirmDone,
  cancelBooking,
  rescheduleBooking,
  reschedInput,
  setReschedInput,
  payNow,
}) => {
  const isViewed = viewedIds.includes(item.id);

  const statusColor =
    item.status === "completed"
      ? "text-[#E7CA66]"
      : item.status === "ongoing"
      ? "text-[#C79B44]"
      : item.status === "pending_payment"
      ? "text-[#FBBF24]"
      : item.status === "cancelled"
      ? "text-[#f87171]"
      : "text-[#B8860B]";

  const borderColor = isViewed ? "border-[#C79B44]" : "border-[#E7CA66]/20";

  const gradientFrom =
    item.status === "completed"
      ? "from-[#1A1A1A] via-[#262626] to-[#0D0D0D]"
      : item.status === "ongoing"
      ? "from-[#1A1405] via-[#2A200C] to-[#0D0D0D]"
      : item.status === "pending_payment"
      ? "from-[#1D1605] via-[#2A200C] to-[#0D0D0D]"
      : item.status === "cancelled"
      ? "from-[#1A0F0F] via-[#2B1717] to-[#0D0D0D]"
      : "from-[#1A1500] via-[#2D2405] to-[#0D0D0D]";

  const flowLabel =
    item.status === "ongoing" && item.flow === "waiting_customer_confirm"
      ? "Trainer sudah selesai, customer tinggal konfirmasi"
      : item.status === "ongoing" && item.flow === "training_in_progress"
      ? "Training sedang berlangsung"
      : item.status === "pending_payment"
      ? "Menunggu pembayaran"
      : item.status === "upcoming"
      ? "Menunggu trainer memulai"
      : item.status === "completed"
      ? "Training selesai"
      : "Training dibatalkan";

  const canCustomerConfirm =
    actorRole === "customer" &&
    item.status === "ongoing" &&
    item.flow === "waiting_customer_confirm";

  const canTrainerControl =
    actorRole === "trainer" &&
    item.status === "ongoing" &&
    (item.flow === "training_in_progress" ||
      item.flow === "waiting_trainer_start" ||
      item.flow === "waiting_trainer_done");

  return (
    <>
      <TouchableOpacity
        onPress={() => openTraining(item)}
        activeOpacity={0.9}
        className={`mb-4 rounded-3xl overflow-hidden border ${borderColor} shadow-lg shadow-black/40`}
      >
        <View
          className={`bg-gradient-to-r ${gradientFrom} px-5 py-4 flex-row justify-between items-center`}
        >
          <View className="flex-1 pr-3">
            <Text
              className="text-[#E7CA66] font-semibold text-[17px]"
              numberOfLines={1}
            >
              {item.category}
            </Text>

            <View className="mt-2">
              <Text className="text-gray-300 text-[13px]" numberOfLines={1}>
                Coach:{" "}
                <Text className="text-[#C79B44] font-medium">{item.coach}</Text>
              </Text>
              <Text className="text-gray-300 text-[13px] mt-[1px]">
                Sessions:{" "}
                <Text className="text-[#C79B44] font-medium">
                  {item.sessions}
                </Text>
              </Text>
              <Text className="text-gray-300 text-[13px] mt-[1px]">
                Date:{" "}
                <Text className="text-[#B8860B] font-medium">{item.date}</Text>
              </Text>
            </View>
          </View>

          <View className="items-center justify-center w-[72px]">
            {item.status === "completed" && (
              <View className="bg-[#E7CA66]/10 p-2.5 rounded-2xl">
                <CheckBadgeIcon color="#E7CA66" size={32} />
              </View>
            )}
            {item.status === "ongoing" && (
              <View className="bg-[#C79B44]/10 p-2.5 rounded-2xl">
                <ClockIcon color="#C79B44" size={32} />
              </View>
            )}
            {item.status === "upcoming" && (
              <View className="bg-[#B8860B]/10 p-2.5 rounded-2xl">
                <CalendarDaysIcon color="#B8860B" size={32} />
              </View>
            )}
            {item.status === "pending_payment" && (
              <View className="bg-[#FBBF24]/10 p-2.5 rounded-2xl">
                <ExclamationCircleIcon color="#FBBF24" size={32} />
              </View>
            )}
            {item.status === "cancelled" && (
              <View className="bg-[#f87171]/10 p-2.5 rounded-2xl">
                <XMarkIcon color="#f87171" size={32} />
              </View>
            )}

            <Text
              className={`mt-2 text-[11px] font-semibold text-center tracking-wider ${statusColor}`}
            >
              {item.status.toUpperCase()}
            </Text>
          </View>
        </View>
      </TouchableOpacity>

      {selected?.id === item.id && modalVisible && (
        <Modal visible={modalVisible} transparent animationType="fade" onRequestClose={() => setModalVisible(false)}>
          <View className="flex-1 bg-black/75 justify-center items-center px-4">
            <KeyboardAvoidingView
              behavior={Platform.OS === "ios" ? "padding" : "height"}
              className="w-full"
            >
              <View
                className="w-full max-w-3xl bg-[#0F0F0F] rounded-3xl border border-[#E7CA66]/20 p-5 max-h-[90%]"
                style={{
                  shadowColor: "#000",
                  shadowOffset: { width: 0, height: 6 },
                  shadowOpacity: 0.5,
                  shadowRadius: 8,
                  elevation: 12,
                }}
              >
                <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                  <View className="flex-row justify-between items-start mb-3">
                    <View className="flex-1 pr-4">
                      <Text className="text-[#E7CA66] text-2xl font-extrabold">
                        {selected?.status === "completed"
                          ? "Training Summary"
                          : selected?.status === "ongoing"
                          ? "Ongoing Training"
                          : selected?.status === "pending_payment"
                          ? "Payment Pending"
                          : selected?.status === "cancelled"
                          ? "Cancelled Training"
                          : "Upcoming Training"}
                      </Text>

                      <View className="mt-2">
                        <Text className="text-gray-300 text-sm">
                          <Text className="text-[#C79B44] font-semibold">
                            {selected?.category}
                          </Text>{" "}
                          • {selected?.coach}
                        </Text>
                        <Text className="text-gray-400 text-xs mt-1">
                          Date:{" "}
                          <Text className="text-[#B8860B] font-semibold">
                            {selected?.date}
                          </Text>
                        </Text>
                      </View>
                    </View>

                    <TouchableOpacity
                      onPress={() => setModalVisible(false)}
                      className="p-2 bg-[#1C1B1B] rounded-full border border-[#E7CA66]/20"
                    >
                      <XMarkIcon size={20} color="#E7CA66" />
                    </TouchableOpacity>
                  </View>

                  <View className="flex-row items-center justify-center mb-4">
                    {selected?.status === "completed" && (
                      <View className="flex-row items-center bg-[#E7CA66]/15 px-4 py-2 rounded-full border border-[#E7CA66]/30">
                        <CheckBadgeIcon color="#E7CA66" size={20} />
                        <Text className="text-[#E7CA66] ml-2 font-semibold">
                          Completed
                        </Text>
                      </View>
                    )}
                    {selected?.status === "ongoing" && (
                      <View className="flex-row items-center bg-[#C79B44]/15 px-4 py-2 rounded-full border border-[#C79B44]/30">
                        <ClockIcon color="#C79B44" size={20} />
                        <Text className="text-[#C79B44] ml-2 font-semibold">
                          Ongoing
                        </Text>
                      </View>
                    )}
                    {selected?.status === "upcoming" && (
                      <View className="flex-row items-center bg-[#B8860B]/15 px-4 py-2 rounded-full border border-[#B8860B]/30">
                        <CalendarDaysIcon color="#B8860B" size={20} />
                        <Text className="text-[#B8860B] ml-2 font-semibold">
                          Upcoming
                        </Text>
                      </View>
                    )}
                    {selected?.status === "pending_payment" && (
                      <View className="flex-row items-center bg-[#FBBF24]/15 px-4 py-2 rounded-full border border-[#FBBF24]/30">
                        <ExclamationCircleIcon color="#FBBF24" size={20} />
                        <Text className="text-[#FBBF24] ml-2 font-semibold">
                          Pending Payment
                        </Text>
                      </View>
                    )}
                    {selected?.status === "cancelled" && (
                      <View className="flex-row items-center bg-[#f87171]/15 px-4 py-2 rounded-full border border-[#f87171]/30">
                        <XMarkIcon color="#f87171" size={20} />
                        <Text className="text-[#f87171] ml-2 font-semibold">
                          Cancelled
                        </Text>
                      </View>
                    )}
                  </View>

                  <View className="border-t border-neutral-800 pt-4 mb-2">
                    <Text className="text-[#E7CA66] font-semibold mb-2 text-lg">
                      Training Details
                    </Text>
                    <View className="space-y-2">
                      <Text className="text-gray-300 text-sm">
                        <Text className="text-[#C79B44] font-semibold">
                          Sessions:
                        </Text>{" "}
                        {selected?.sessions}
                      </Text>
                      <Text className="text-gray-300 text-sm">
                        <Text className="text-[#C79B44] font-semibold">
                          Price:
                        </Text>{" "}
                        {selected?.price}
                      </Text>
                      {selected?.location ? (
                        <Text className="text-gray-300 text-sm">
                          <Text className="text-[#C79B44] font-semibold">
                            Location:
                          </Text>{" "}
                          {selected.location}
                        </Text>
                      ) : null}
                    </View>
                  </View>

                  {selected?.status === "ongoing" && (
                    <View className="mt-4 rounded-2xl border border-[#E7CA66]/20 bg-white/5 p-4">
                      <Text className="text-[#E7CA66] font-semibold text-lg">
                        Training Flow
                      </Text>
                      <Text className="text-gray-300 text-sm mt-2 leading-6">
                        {flowLabel}
                      </Text>

                      <View className="mt-4 rounded-2xl border border-white/10 bg-black/20 p-3">
                        <Text className="text-[12px] font-semibold text-white/45">
                          Trainer Start
                        </Text>
                        <Text className="mt-1 text-[13px] text-white/75">
                          {selected?.trainerStartedAt
                            ? new Date(selected.trainerStartedAt).toLocaleString("id-ID")
                            : "Belum dimulai oleh trainer"}
                        </Text>
                      </View>

                      <View className="mt-3 rounded-2xl border border-white/10 bg-black/20 p-3">
                        <Text className="text-[12px] font-semibold text-white/45">
                          Trainer Done
                        </Text>
                        <Text className="mt-1 text-[13px] text-white/75">
                          {selected?.trainerDoneAt
                            ? new Date(selected.trainerDoneAt).toLocaleString("id-ID")
                            : "Belum selesai oleh trainer"}
                        </Text>
                      </View>

                      <View className="mt-3 rounded-2xl border border-white/10 bg-black/20 p-3">
                        <Text className="text-[12px] font-semibold text-white/45">
                          Customer Confirm
                        </Text>
                        <Text className="mt-1 text-[13px] text-white/75">
                          {selected?.customerConfirmedAt
                            ? new Date(selected.customerConfirmedAt).toLocaleString("id-ID")
                            : "Belum dikonfirmasi customer"}
                        </Text>
                      </View>
                    </View>
                  )}

                  {selected?.status === "completed" && (
                    <>
                      <View className="mt-4">
                        <Text className="text-[#E7CA66] font-semibold mb-2 text-lg">
                          Coach Feedback
                        </Text>
                        <Text className="text-gray-300 text-sm leading-6">
                          {selected.feedback || "Belum ada feedback."}
                        </Text>
                      </View>

                      <View className="mt-4">
                        <Text className="text-[#E7CA66] font-semibold mb-2 text-lg">
                          Exercises Performed
                        </Text>
                        {(selected.exercisesDone ?? []).length ? (
                          selected.exercisesDone!.map((ex, i) => (
                            <View key={i} className="flex-row items-center mb-2">
                              <View className="w-2 h-2 rounded-full bg-[#C79B44] mr-3" />
                              <Text className="text-gray-300 text-sm flex-1">
                                {ex}
                              </Text>
                            </View>
                          ))
                        ) : (
                          <Text className="text-gray-400 text-sm">
                            Belum ada data exercise.
                          </Text>
                        )}
                      </View>

                      <View className="mt-4">
                        <Text className="text-[#E7CA66] font-semibold mb-2 text-lg">
                          Nutrition & Intake
                        </Text>
                        {(selected.nutrition ?? []).length ? (
                          selected.nutrition!.map((n, i) => (
                            <View key={i} className="flex-row items-center mb-2">
                              <View className="w-2 h-2 rounded-full bg-[#B8860B] mr-3" />
                              <Text className="text-gray-300 text-sm flex-1">
                                {n}
                              </Text>
                            </View>
                          ))
                        ) : (
                          <Text className="text-gray-400 text-sm">
                            Belum ada data nutrition.
                          </Text>
                        )}
                      </View>
                    </>
                  )}

                  {selected?.status === "ongoing" && actorRole === "trainer" && (
                    <View className="mt-5 rounded-2xl border border-emerald-400/20 bg-emerald-400/8 p-4">
                      <Text className="text-[14px] font-extrabold text-emerald-300">
                        Trainer Control
                      </Text>
                      <Text className="mt-1 text-[12px] leading-5 text-white/60">
                        Hanya trainer yang dapat memulai dan menyelesaikan sesi.
                      </Text>

                      <View className="mt-4">
                        <TouchableOpacity
                          activeOpacity={0.9}
                          onPress={() => {
                            if (!selected) return;
                            startTraining?.(selected.id);
                          }}
                          className="overflow-hidden rounded-full"
                        >
                          <LinearGradient
                            colors={["#F5D36D", "#D8AA3B", "#B8860B"]}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                            style={{
                              paddingVertical: 14,
                              borderRadius: 9999,
                              alignItems: "center",
                            }}
                          >
                            <Text className="text-black font-extrabold">
                              Start
                            </Text>
                          </LinearGradient>
                        </TouchableOpacity>

                        <TouchableOpacity
                          activeOpacity={0.9}
                          onPress={() => {
                            if (!selected) return;
                            doneTraining?.(selected.id);
                          }}
                          className="mt-3 rounded-full border border-emerald-400/30 bg-emerald-400/10 py-4 items-center"
                        >
                          <Text className="font-extrabold text-emerald-300">
                            Done
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  )}

                  {selected?.status === "ongoing" && actorRole === "customer" && (
                    <View className="mt-5 rounded-2xl border border-white/10 bg-white/5 p-4">
                      <Text className="text-[14px] font-extrabold text-white">
                        Customer Confirmation
                      </Text>
                      <Text className="mt-1 text-[12px] leading-5 text-white/60">
                        Customer hanya bisa konfirmasi selesai setelah trainer
                        menandai sesi selesai.
                      </Text>

                      <TouchableOpacity
                        activeOpacity={0.9}
                        disabled={!canCustomerConfirm}
                        onPress={() => {
                          if (!selected) return;
                          if (!canCustomerConfirm) {
                            showAppAlert({
                              type: "warning",
                              title: "Belum bisa",
                              message: "Tunggu trainer menyelesaikan sesi terlebih dahulu.",
                            });
                            return;
                          }
                          customerConfirmDone?.(selected.id);
                        }}
                        className="mt-4 overflow-hidden rounded-full"
                      >
                        <LinearGradient
                          colors={
                            canCustomerConfirm
                              ? ["#F5D36D", "#D8AA3B", "#B8860B"]
                              : ["#2f2f2f", "#262626", "#1a1a1a"]
                          }
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 1 }}
                          style={{
                            paddingVertical: 14,
                            borderRadius: 9999,
                            alignItems: "center",
                          }}
                        >
                          <Text
                            className={`font-extrabold ${
                              canCustomerConfirm ? "text-black" : "text-white/50"
                            }`}
                          >
                            Confirm Training Done
                          </Text>
                        </LinearGradient>
                      </TouchableOpacity>
                    </View>
                  )}

                  {selected?.status === "pending_payment" && (
                    <TouchableOpacity
                      activeOpacity={0.9}
                      onPress={() => {
                        if (!selected) return;
                        payNow?.(selected.id);
                      }}
                      className="mt-5 overflow-hidden rounded-full"
                    >
                      <LinearGradient
                        colors={["#F5D36D", "#D8AA3B", "#B8860B"]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={{
                          paddingVertical: 14,
                          borderRadius: 9999,
                          alignItems: "center",
                        }}
                      >
                        <Text className="text-black font-extrabold">
                          Pay Now
                        </Text>
                      </LinearGradient>
                    </TouchableOpacity>
                  )}

                  {selected?.status === "upcoming" && (
                    <View className="mt-5 border-t border-neutral-800 pt-4">
                      <Text className="text-[#E7CA66] font-semibold text-lg mb-2">
                        Manage Booking
                      </Text>
                      <Text className="text-gray-300 text-sm mb-4">
                        Kamu bisa reschedule atau cancel booking ini.
                      </Text>

                      <TextInput
                        placeholder="Enter new date (YYYY-MM-DD)"
                        placeholderTextColor="#9a8b58"
                        value={reschedInput}
                        onChangeText={setReschedInput}
                        className="bg-[#1C1B1B] px-4 py-3 rounded-xl text-gray-200 mb-3 border border-[#E7CA66]/20"
                      />

                      <View className="flex-row">
                        <TouchableOpacity
                          onPress={() => {
                            if (!selected) return;
                            cancelBooking(selected.id);
                          }}
                          className="flex-1 py-4 rounded-full border border-[#E7CA66]/30 bg-[#141414] mr-2"
                        >
                          <Text className="text-[#E7CA66] font-semibold text-center">
                            Cancel Booking
                          </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          onPress={() => {
                            if (!selected) return;
                            rescheduleBooking(selected.id, reschedInput);
                          }}
                          className="flex-1 rounded-full overflow-hidden ml-2"
                        >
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
                            <Text className="text-black font-semibold">
                              Reschedule
                            </Text>
                          </LinearGradient>
                        </TouchableOpacity>
                      </View>
                    </View>
                  )}

                  {selected?.status === "cancelled" && (
                    <View className="mt-5 rounded-2xl border border-rose-400/20 bg-rose-400/10 p-4">
                      <Text className="text-[14px] font-bold text-rose-300">
                        Booking cancelled
                      </Text>
                      <Text className="mt-1 text-[12px] leading-5 text-white/65">
                        Booking ini sudah dibatalkan dan tersimpan di history.
                      </Text>
                    </View>
                  )}

                  <TouchableOpacity
                    onPress={() => setModalVisible(false)}
                    className="mt-6 py-2"
                  >
                    <Text className="text-gray-400 text-center text-sm">
                      Close
                    </Text>
                  </TouchableOpacity>
                </ScrollView>
              </View>
            </KeyboardAvoidingView>
          </View>
        </Modal>
      )}
    </>
  );
};

export default CardHistory;