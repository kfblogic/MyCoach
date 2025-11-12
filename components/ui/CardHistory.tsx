
import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  Alert,
  Modal,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import {
  CheckBadgeIcon,
  ClockIcon,
  CalendarDaysIcon,
  XMarkIcon,
  CalendarIcon,
} from "react-native-heroicons/solid";

type Status = "completed" | "ongoing" | "upcoming";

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
};

interface CardHistoryProps {
  item: Training;
  viewedIds: number[];
  openTraining: (t: Training) => void;
  modalVisible: boolean;
  setModalVisible: (visible: boolean) => void;
  selected: Training | null;
  cancelBooking: (id: number) => void;
  rescheduleBooking: (id: number, newDate: string) => void;
  reschedInput: string;
  setReschedInput: (v: string) => void;
}

const CardHistory: React.FC<CardHistoryProps> = ({
  item,
  viewedIds,
  openTraining,
  modalVisible,
  setModalVisible,
  selected,
  cancelBooking,
  rescheduleBooking,
  reschedInput,
  setReschedInput,
}) => {
  const isViewed = viewedIds.includes(item.id);
  const statusColor =
    item.status === "completed"
      ? "text-[#E7CA66]"
      : item.status === "ongoing"
      ? "text-[#C79B44]"
      : "text-[#B8860B]";

  const borderColor = isViewed ? "border-[#C79B44]" : "border-[#E7CA66]/20";
  const gradientFrom =
    item.status === "completed"
      ? "from-[#1A1A1A] via-[#262626] to-[#0D0D0D]"
      : item.status === "ongoing"
      ? "from-[#1A1405] via-[#2A200C] to-[#0D0D0D]"
      : "from-[#1A1500] via-[#2D2405] to-[#0D0D0D]";

  return (
    <>
      {/* CARD DISPLAY */}
      <TouchableOpacity
        onPress={() => openTraining(item)}
        activeOpacity={0.9}
        className={`mb-4 rounded-3xl overflow-hidden border ${borderColor} shadow-lg shadow-black/40`}
      >
        <View
          className={`bg-gradient-to-r ${gradientFrom} px-5 py-4 flex-row justify-between items-center`}
        >
          {/* LEFT CONTENT */}
          <View className="flex-1 pr-3">
            <Text
              className="text-[#E7CA66] font-semibold text-[17px] sm:text-[18px]"
              numberOfLines={1}
            >
              {item.category}
            </Text>

            <View className="mt-2">
              <Text
                className="text-gray-300 text-[13px] sm:text-[14px]"
                numberOfLines={1}
              >
                Coach:{" "}
                <Text className="text-[#C79B44] font-medium">{item.coach}</Text>
              </Text>
              <Text className="text-gray-300 text-[13px] sm:text-[14px] mt-[1px]">
                Sessions:{" "}
                <Text className="text-[#C79B44] font-medium">
                  {item.sessions}
                </Text>
              </Text>
              <Text className="text-gray-300 text-[13px] sm:text-[14px] mt-[1px]">
                Date:{" "}
                <Text className="text-[#B8860B] font-medium">{item.date}</Text>
              </Text>
            </View>
          </View>

          {/* RIGHT STATUS */}
          <View className="items-center justify-center w-[70px] sm:w-[80px]">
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

            <Text
              className={`mt-2 text-[11px] sm:text-[12px] font-semibold text-center tracking-wider ${statusColor}`}
            >
              {item.status.toUpperCase()}
            </Text>
          </View>
        </View>
      </TouchableOpacity>

      {/* MODAL (reused) */}
      {selected?.id === item.id && (
        <Modal visible={modalVisible} transparent animationType="fade">
          <View className="flex-1 bg-black/70 justify-center items-center px-4">
            <View
              className="w-full max-w-3xl bg-[#0F0F0F] rounded-3xl border border-[#E7CA66]/20 p-6"
              style={{
                shadowColor: "#000",
                shadowOffset: { width: 0, height: 6 },
                shadowOpacity: 0.5,
                shadowRadius: 8,
                elevation: 12,
              }}
            >
              {/* HEADER */}
              <View className="flex-row justify-between items-start mb-3">
                <View className="flex-1 pr-6">
                  <Text className="text-[#E7CA66] text-2xl font-extrabold">
                    {selected?.status === "completed"
                      ? "Training Summary"
                      : selected?.status === "ongoing"
                      ? "Ongoing Training"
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

              {/* STATUS BADGE */}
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
              </View>

              {/* DETAIL INFO */}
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
                </View>
              </View>

              {/* COMPLETED DETAILS */}
              {selected?.status === "completed" && (
                <>
                  <View className="mt-3">
                    <Text className="text-[#E7CA66] font-semibold mb-2 text-lg">
                      Coach Feedback
                    </Text>
                    <Text className="text-gray-300 text-sm leading-6">
                      {selected.feedback}
                    </Text>
                  </View>

                  <View className="mt-4">
                    <Text className="text-[#E7CA66] font-semibold mb-2 text-lg">
                      Exercises Performed
                    </Text>
                    {selected.exercisesDone?.map((ex, i) => (
                      <View key={i} className="flex-row items-center mb-2">
                        <View className="w-2 h-2 rounded-full bg-[#C79B44] mr-3" />
                        <Text className="text-gray-300 text-sm flex-1">{ex}</Text>
                      </View>
                    ))}
                  </View>

                  <View className="mt-4">
                    <Text className="text-[#E7CA66] font-semibold mb-2 text-lg">
                      Nutrition & Intake
                    </Text>
                    {selected.nutrition?.map((n, i) => (
                      <View key={i} className="flex-row items-center mb-2">
                        <View className="w-2 h-2 rounded-full bg-[#B8860B] mr-3" />
                        <Text className="text-gray-300 text-sm flex-1">{n}</Text>
                      </View>
                    ))}
                  </View>
                </>
              )}

              {/* UPCOMING MANAGEMENT */}
              {selected?.status === "upcoming" && (
                <>
                  <View className="mt-5 border-t border-neutral-800 pt-4">
                    <Text className="text-[#E7CA66] font-semibold text-lg mb-2">
                      Manage Booking
                    </Text>
                    <Text className="text-gray-300 text-sm mb-4">
                      You can reschedule or cancel this upcoming training.
                    </Text>

                    <TextInput
                      placeholder="Enter new date (YYYY-MM-DD)"
                      placeholderTextColor="#9a8b58"
                      value={reschedInput}
                      onChangeText={setReschedInput}
                      className="bg-[#1C1B1B] px-4 py-3 rounded-xl text-gray-200 mb-3 border border-[#E7CA66]/20"
                    />

                    <View className="flex-row justify-between gap-3">
                      <TouchableOpacity
                        onPress={() => {
                          if (!selected) return;
                          cancelBooking(selected.id);
                        }}
                        className="flex-1 py-4 rounded-full border border-[#E7CA66]/30 bg-[#141414]"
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
                        className="flex-1 rounded-full overflow-hidden"
                      >
                        <LinearGradient
                          colors={["#E7CA66", "#C79B44", "#B8860B"] as const}
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 1 }}
                          style={{
                            borderRadius: 9999,
                            paddingVertical: 14,
                            alignItems: "center",
                            justifyContent: "center",
                            shadowColor: "#000",
                            shadowOffset: { width: 0, height: 2 },
                            shadowOpacity: 0.25,
                            shadowRadius: 3.5,
                            elevation: 5,
                          }}
                        >
                          <Text className="text-black font-semibold">
                            Reschedule
                          </Text>
                        </LinearGradient>
                      </TouchableOpacity>
                    </View>
                  </View>
                </>
              )}

              {/* CLOSE BUTTON */}
              <TouchableOpacity
                onPress={() => setModalVisible(false)}
                className="mt-6 py-2"
              >
                <Text className="text-gray-400 text-center text-sm">Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}
    </>
  );
};

export default CardHistory;
