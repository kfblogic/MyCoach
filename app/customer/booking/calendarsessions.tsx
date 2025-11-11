import React, { useState, useEffect, useRef } from "react";
import {
    View,
    Text,
    TouchableOpacity,
    ScrollView,
    Alert,
    Animated,
    Platform,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Calendar } from "react-native-calendars";
import DateTimePicker from "@react-native-community/datetimepicker";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import {
    PencilIcon,
    TrashIcon,
    PlusCircleIcon,
    CalendarDaysIcon,
    ClockIcon,
    CheckCircleIcon,
    ChevronDownIcon,
} from "react-native-heroicons/solid";

type Session = {
    date: string;
    time: string;
};

export default function CalendarSessionScreen() {
    const router = useRouter();
    const [markedDates, setMarkedDates] = useState<Record<string, any>>({});
    const [selectedDate, setSelectedDate] = useState<string>("");
    const [selectedTime, setSelectedTime] = useState<Date>(new Date());
    const [showTimePicker, setShowTimePicker] = useState<boolean>(false);
    const [sessions, setSessions] = useState<Session[]>([]);
    const [editingIndex, setEditingIndex] = useState<number | null>(null);
    const fadeAnim = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        Animated.timing(fadeAnim, {
            toValue: 1,
            duration: 700,
            useNativeDriver: true,
        }).start();

        loadSessions();
    }, []);

    const loadSessions = async () => {
        const data = await AsyncStorage.getItem("booking_sessions");
        if (data) {
            const parsed = JSON.parse(data);
            setSessions(parsed);
            markDatesFromSessions(parsed);
        }
    };

    const markDatesFromSessions = (list: Session[]) => {
        const marks: Record<string, any> = {};
        list.forEach((s) => {
            marks[s.date] = {
                marked: true,
                dotColor: "#E7CA66",
                customStyles: {
                    container: { backgroundColor: "#1B1B1B" },
                    text: { color: "#E7CA66", fontWeight: "600" },
                },
            };
        });
        setMarkedDates(marks);
    };

    const handleDayPress = (day: any) => {
        setSelectedDate(day.dateString);
    };

    const addOrEditSession = () => {
        if (!selectedDate) {
            Alert.alert("Peringatan", "Pilih tanggal terlebih dahulu!");
            return;
        }

        const newSession: Session = {
            date: selectedDate,
            time: selectedTime.toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
            }),
        };

        let updated: Session[];
        if (editingIndex !== null) {
            updated = [...sessions];
            updated[editingIndex] = newSession;
            setEditingIndex(null);
        } else {
            updated = [...sessions, newSession];
        }

        setSessions(updated);
        markDatesFromSessions(updated);
        setSelectedDate("");

        Alert.alert("Sesi Disimpan", "Sesi latihan telah ditambahkan!");
    };

    const editSession = (index: number) => {
        const s = sessions[index];
        let formattedDate = s.date;
        const parsedDate = new Date(s.date);
        if (!isNaN(parsedDate.getTime())) {
          formattedDate = parsedDate.toISOString().split("T")[0]; 
        }
      
        setSelectedDate(formattedDate);
      
        // Parsing waktu dengan aman
        let parsedTime = new Date();
        if (typeof s.time === "string" && s.time.includes(":")) {
          const [hour, minute] = s.time.split(":").map((n) => parseInt(n, 10));
          parsedTime.setHours(hour || 0, minute || 0);
        }
      
        setSelectedTime(parsedTime);
        setEditingIndex(index);
      };
      

    const deleteSession = (index: number) => {
        Alert.alert("Hapus Sesi", "Apakah kamu yakin ingin menghapus sesi ini?", [
            { text: "Batal", style: "cancel" },
            {
                text: "Hapus",
                style: "destructive",
                onPress: () => {
                    const updated = sessions.filter((_, i) => i !== index);
                    setSessions(updated);
                    markDatesFromSessions(updated);
                },
            },
        ]);
    };

    const saveSessions = async () => {
        if (sessions.length === 0) {
            Alert.alert("Peringatan", "Tambahkan minimal satu sesi latihan!");
            return;
        }
        try {
            await AsyncStorage.setItem("booking_sessions", JSON.stringify(sessions));
            Alert.alert(" Berhasil", "Semua sesi berhasil disimpan!", [
                { text: "OK", onPress: () => router.push("/customer/booking") },
            ]);
        } catch (error) {
            console.error(error);
        }
    };

    return (
        <LinearGradient colors={["#000000", "#121212", "#0A0A0A"]} style={{ flex: 1 }}>
            <ScrollView className="flex-1 p-5">
                <Animated.View style={{ opacity: fadeAnim }}>
                    {/* Header */}
                    <View className="items-center mb-6 mt-8">
                        <CalendarDaysIcon color="#E7CA66" size={38} />
                        <Text className="text-[#E7CA66] text-2xl font-bold mt-2">
                            Atur Jadwal Latihan
                        </Text>
                        <Text className="text-neutral-400 text-sm mt-1">
                            Pilih tanggal dan jam latihan sesuai keinginanmu
                        </Text>
                    </View>

                    {/* Kalender */}
                    <View className="rounded-2xl overflow-hidden border border-[#E7CA66]/40 mb-6">
                        <Calendar
                            onDayPress={handleDayPress}
                            markingType="custom"
                            markedDates={{
                                ...markedDates,
                                [selectedDate]: {
                                    selected: true,
                                    customStyles: {
                                        container: { backgroundColor: "#E7CA66", borderRadius: 12 },
                                        text: { color: "#000", fontWeight: "700" },
                                    },
                                },
                            }}
                            theme={{
                                calendarBackground: "#0A0A0A",
                                monthTextColor: "#E7CA66",
                                dayTextColor: "#E7CA66",
                                arrowColor: "#E7CA66",
                                textDisabledColor: "#444",
                                textSectionTitleColor: "#888",
                            }}
                        />
                    </View>

                    {/* Pilih Jam */}
                    <View className="mb-6">
                        {/* Label Section */}
                        <View className="flex-row items-center mb-2">
                            <ClockIcon size={18} color="#E7CA66" />
                            <Text className="text-[#E7CA66] font-semibold ml-2 text-base">
                                Pilih Jam Latihan
                            </Text>
                        </View>

                        {/* Time Display Box */}
                        <TouchableOpacity
                            onPress={() => setShowTimePicker(true)}
                            activeOpacity={0.8}
                            className="bg-[#1B1B1B] rounded-2xl border border-[#E7CA66]/30 p-4 flex-row justify-between items-center"
                        >
                            <Text className="text-[#E7CA66] text-lg font-semibold">
                                {selectedTime.toLocaleTimeString([], {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                })}
                            </Text>
                            <ChevronDownIcon size={20} color="#E7CA66" />
                        </TouchableOpacity>

                        {/* Decorative Hint */}
                        <View className="mt-2 bg-[#E7CA66]/10 border border-[#E7CA66]/30 rounded-xl px-3 py-2 self-start">
                            <Text className="text-[#E7CA66] text-xs font-medium">
                                Tekan waktu untuk mengubah jam latihan
                            </Text>
                        </View>

                        {/* Time Picker (native modal) */}
                        {showTimePicker && (
                            <DateTimePicker
                                value={selectedTime}
                                mode="time"
                                display={Platform.OS === "ios" ? "spinner" : "default"}
                                is24Hour={false}
                                onChange={(e, time) => {
                                    setShowTimePicker(false);
                                    if (time) setSelectedTime(time);
                                }}
                            />
                        )}
                    </View>
                    {/* Tombol Tambah / Edit */}
                    <TouchableOpacity
                        onPress={addOrEditSession}
                        activeOpacity={0.8}
                        className="bg-[#E7CA66] py-3 rounded-full flex-row items-center justify-center gap-2"
                    >
                        <PlusCircleIcon color="black" size={20} />
                        <Text className="text-black font-bold text-center">
                            {editingIndex !== null ? "Simpan Perubahan" : "Tambah Sesi"}
                        </Text>
                    </TouchableOpacity>

                    {/* Daftar Sesi */}
                    {sessions.length > 0 && (
                        <View className="mt-10">

                            {sessions.map((s, i) => (
                                <LinearGradient
                                    key={i}
                                    colors={["#1a1a1a", "#0d0d0d"]}
                                    start={{ x: 0, y: 0 }}
                                    end={{ x: 1, y: 1 }}
                                    className="rounded-2xl mb-4 border border-[#E7CA66]/25 shadow-md shadow-black/30"
                                >
                                    {/* Header sesi */}
                                    <View className="flex-row justify-between items-center px-4 py-3 border-b border-[#E7CA66]/10">
                                        <View>
                                            <Text className="text-white font-semibold text-base">
                                                {s.date}
                                            </Text>
                                            <Text className="text-[#E7CA66] mt-1 font-medium">
                                                {s.time}
                                            </Text>
                                        </View>

                                        <View className="flex-row gap-3">
                                            <TouchableOpacity
                                                onPress={() => editSession(i)}
                                                activeOpacity={0.7}
                                                className="p-2 bg-[#E7CA66]/10 rounded-full border border-[#E7CA66]/30"
                                            >
                                                <PencilIcon color="#E7CA66" size={18} />
                                            </TouchableOpacity>
                                            <TouchableOpacity
                                                onPress={() => deleteSession(i)}
                                                activeOpacity={0.7}
                                                className="p-2 bg-red-500/10 rounded-full border border-red-500/30"
                                            >
                                                <TrashIcon color="#ff5555" size={18} />
                                            </TouchableOpacity>
                                        </View>
                                    </View>

                                    {/* Badge sesi dan status */}
                                    <View className="flex-row justify-between items-center px-4 py-3">
                                        <View
                                            className="flex-row items-center px-3 py-1 rounded-full border w-fit self-start"
                                            style={{
                                                backgroundColor: `#E7CA6620`,
                                                borderColor: `#E7CA6640`,
                                            }}
                                        >
                                            <CheckCircleIcon color="#E7CA66" size={14} />
                                            <Text className="text-[#E7CA66] text-xs font-semibold ml-1">
                                                Sesi ke-{i + 1}
                                            </Text>
                                        </View>

                                        <View className="flex-row items-center">
                                            <View className="w-2 h-2 rounded-full bg-[#E7CA66] mr-2" />
                                            <Text className="text-gray-400 text-xs">
                                                Sudah Ada Customer
                                            </Text>
                                        </View>
                                    </View>
                                </LinearGradient>
                            ))}
                        </View>
                    )}


                    {/* Tombol Simpan */}
                    {sessions.length > 0 && (
                        <TouchableOpacity
                            onPress={saveSessions}
                            activeOpacity={0.9}
                            className="bg-[#E7CA66] py-3 rounded-full mt-8 mb-10 flex-row justify-center items-center"
                        >
                            <CheckCircleIcon color="black" size={20} />
                            <Text className="text-black font-bold text-center text-base ml-2">
                                Simpan & Kembali
                            </Text>
                        </TouchableOpacity>
                    )}
                </Animated.View>
            </ScrollView>
        </LinearGradient>
    );
}
