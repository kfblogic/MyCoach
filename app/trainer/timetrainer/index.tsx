import React, { useEffect, useState } from "react";
import {
    View,
    Text,
    TouchableOpacity,
    ScrollView,
    Alert,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
    widthPercentageToDP as wp,
    heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import {
    TrashIcon,
    PencilIcon,
    ChevronDownIcon,
} from "react-native-heroicons/solid";
import HeaderActions from "my-coach/components/ui/BackChatHeader";

interface OpenWork {
    id: string;
    category: string;
    days: string[];
    start: string;
    end: string;
}

const TimeTrainer: React.FC = () => {
    const categories = [
        "Gym & Fitness",
        "Yoga",
        "Pilates",
        "Cardio",
        "Bodyweight",
        "Zumba",
        "Bodybuilding",
        "Calisthenics",
    ];

    const daysList = [
        "Senin",
        "Selasa",
        "Rabu",
        "Kamis",
        "Jumat",
        "Sabtu",
        "Minggu",
    ];

    // STATES
    const [category, setCategory] = useState("");
    const [selectedDays, setSelectedDays] = useState<string[]>([]);
    const [startTime, setStartTime] = useState(new Date());
    const [endTime, setEndTime] = useState(new Date());
    const [showCategoryList, setShowCategoryList] = useState(false);
    const [openWorks, setOpenWorks] = useState<OpenWork[]>([]);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [showCustomPicker, setShowCustomPicker] = useState(false);
    const [tempTime, setTempTime] = useState(new Date());
    const [activeTarget, setActiveTarget] = useState<"start" | "end">("start");

    useEffect(() => {
        (async () => {
            const saved = await AsyncStorage.getItem("openWorks");
            if (saved) {
                const parsed = JSON.parse(saved);

                const normalized = parsed.map((item: any) => ({
                    id: item.id,
                    category: item.category,
                    days: Array.isArray(item.days)
                        ? item.days
                        : item.day
                            ? [item.day]
                            : [],
                    start: item.start,
                    end: item.end,
                }));

                setOpenWorks(normalized);
            }
        })();
    }, []);

    const saveToStorage = async (data: OpenWork[]) => {
        await AsyncStorage.setItem("openWorks", JSON.stringify(data));
    };

    const formatTime = (date: Date) => {
        const h = date.getHours().toString().padStart(2, "0");
        const m = date.getMinutes().toString().padStart(2, "0");
        return `${h}:${m}`;
    };

    const toggleDay = (day: string) => {
        setSelectedDays((prev) =>
            prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
        );
    };

    const handleSave = () => {
        if (!category || selectedDays.length === 0) {
            Alert.alert("Peringatan", "Pilih kategori dan minimal 1 hari!");
            return;
        }

        const formattedStart = formatTime(startTime);
        const formattedEnd = formatTime(endTime);

        if (editingId) {
            const updated = openWorks.map((item) =>
                item.id === editingId
                    ? {
                        ...item,
                        category,
                        days: selectedDays,
                        start: formattedStart,
                        end: formattedEnd,
                    }
                    : item
            );

            setOpenWorks(updated);
            saveToStorage(updated);
            setEditingId(null);
        } else {
            const newItem: OpenWork = {
                id: Date.now().toString(),
                category,
                days: selectedDays,
                start: formattedStart,
                end: formattedEnd,
            };

            const updated = [...openWorks, newItem];
            setOpenWorks(updated);
            saveToStorage(updated);
        }

        resetForm();
        Alert.alert("Berhasil", "Jadwal berhasil disimpan!");
    };

    const resetForm = () => {
        setCategory("");
        setSelectedDays([]);
        setStartTime(new Date());
        setEndTime(new Date());
    };

    const handleEdit = (item: OpenWork) => {
        setCategory(item.category);
        setSelectedDays(item.days);

        // Normalisasi format jam
        const normalize = (timeStr: string) => {
            return timeStr.replace(".", ":").replace(" WIB", "").trim();
        };

        const startNorm = normalize(item.start);
        const endNorm = normalize(item.end);

        const [sh, sm] = startNorm.split(":");
        const [eh, em] = endNorm.split(":");

        const newStart = new Date();
        newStart.setHours(parseInt(sh), parseInt(sm), 0);

        const newEnd = new Date();
        newEnd.setHours(parseInt(eh), parseInt(em), 0);

        setStartTime(newStart);
        setEndTime(newEnd);

        setActiveTarget("start");
        setEditingId(item.id);
    };

    const handleDelete = (id: string) => {
        Alert.alert("Hapus Jadwal", "Yakin ingin menghapus?", [
            { text: "Batal", style: "cancel" },
            {
                text: "Hapus",
                style: "destructive",
                onPress: () => {
                    const filtered = openWorks.filter((item) => item.id !== id);
                    setOpenWorks(filtered);
                    saveToStorage(filtered);
                },
            },
        ]);
    };

    return (
        <LinearGradient
            colors={["#000000", "#1A1A1A", "#0D0D0D"]}
            style={{ flex: 1, paddingTop: hp(5), paddingHorizontal: wp(5) }}
        >     
            <HeaderActions
                backTo="/trainer"
                showChatDot={true}
                onPressChat={() => console.log("chat clicked")}
            />
            <Text className="text-center text-[#E7CA66] font-bold text-3xl mb-6 pt-[28px] tracking-wide">
                Time Trainer
            </Text>
            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: 60 }}
            >

                <View className="bg-[#1C1B1B]/80 p-5 rounded-2xl mb-6 border border-[#E7CA66]/20 shadow-2xl">

                    {/* CATEGORY */}
                    <Text className="text-[#E7CA66] mb-2 font-semibold text-lg">
                        Pilih Kategori
                    </Text>

                    <TouchableOpacity
                        onPress={() => setShowCategoryList(!showCategoryList)}
                        className="bg-[#0D0D0D] px-4 py-3 rounded-xl flex-row justify-between items-center border border-[#E7CA66]/30"
                    >
                        <Text className="text-white text-base">
                            {category || "Pilih kategori pelatihan"}
                        </Text>
                        <ChevronDownIcon color="#E7CA66" size={22} />
                    </TouchableOpacity>

                    {showCategoryList && (
                        <View className="bg-[#1C1B1B] border border-[#E7CA66]/30 rounded-xl mt-2">
                            {categories.map((c) => (
                                <TouchableOpacity
                                    key={c}
                                    onPress={() => {
                                        setCategory(c);
                                        setShowCategoryList(false);
                                    }}
                                    className="px-4 py-3 border-b border-[#E7CA66]/10"
                                >
                                    <Text className="text-white text-base">{c}</Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                    )}

                    {/* DAYS MULTI SELECT */}
                    <Text className="text-[#E7CA66] mt-4 mb-2 font-semibold text-lg">
                        Pilih Hari
                    </Text>

                    <View className="flex-row flex-wrap gap-2">
                        {daysList.map((day) => {
                            const active = selectedDays.includes(day);
                            return (
                                <TouchableOpacity
                                    key={day}
                                    onPress={() => toggleDay(day)}
                                    className={`px-4 py-2 rounded-full border ${active
                                        ? "bg-[#E7CA66] border-[#E7CA66]"
                                        : "bg-[#0D0D0D] border-[#E7CA66]/20"
                                        }`}
                                >
                                    <Text
                                        className={`font-semibold ${active ? "text-black" : "text-[#E7CA66]"
                                            }`}
                                    >
                                        {day}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>

                    {/* TIME PICKER */}
                    <Text className="text-[#E7CA66] mt-6 mb-2 font-semibold text-lg">
                        Pilih Jam Pelatihan
                    </Text>

                    <View className="flex-row justify-between mt-4">

                        <TouchableOpacity
                            onPress={() => {
                                setActiveTarget("start");
                                setTempTime(startTime);
                                setShowCustomPicker(true);
                            }}
                            className="flex-1 bg-[#0D0D0D] rounded-2xl py-4 mr-2 border border-[#E7CA66]/30 items-center flex-row justify-center gap-2"
                        >
                            <Text className="text-[#E7CA66] text-lg font-semibold">
                                Mulai • {formatTime(startTime)}
                            </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            onPress={() => {
                                setActiveTarget("end");
                                setTempTime(endTime);
                                setShowCustomPicker(true);
                            }}
                            className="flex-1 bg-[#0D0D0D] rounded-2xl py-4 ml-2 border border-[#E7CA66]/30 items-center flex-row justify-center gap-2"
                        >
                            <Text className="text-[#E7CA66] text-lg font-semibold">
                                Selesai • {formatTime(endTime)}
                            </Text>
                        </TouchableOpacity>

                    </View>


                    {/* Time Picker Components */}
                    {showCustomPicker && (
                        <View className="absolute inset-0 bg-black/70 justify-center items-center px-6">

                            <View className="bg-[#1C1B1B] w-full rounded-2xl p-6 border border-[#E7CA66]/20 shadow-2xl">

                                <Text className="text-[#E7CA66] text-center font-bold text-2xl mb-5">
                                    {activeTarget === "start" ? "Pilih Jam Mulai" : "Pilih Jam Selesai"}
                                </Text>

                                <View className="flex-row justify-center items-center">

                                    {/* Hour Scroll */}
                                    <ScrollView
                                        showsVerticalScrollIndicator={false}
                                        className="h-40 w-20"
                                    >
                                        {Array.from({ length: 24 }).map((_, hour) => (
                                            <TouchableOpacity
                                                key={hour}
                                                onPress={() => {
                                                    const updated = new Date(tempTime);
                                                    updated.setHours(hour);
                                                    setTempTime(updated);
                                                }}
                                                className="py-2"
                                            >
                                                <Text
                                                    className={`text-center text-xl ${tempTime.getHours() === hour
                                                        ? "text-[#E7CA66] font-bold"
                                                        : "text-white/60"
                                                        }`}
                                                >
                                                    {hour.toString().padStart(2, "0")}
                                                </Text>
                                            </TouchableOpacity>
                                        ))}
                                    </ScrollView>

                                    <Text className="text-[#E7CA66] text-3xl mx-2 font-bold">:</Text>

                                    {/* Minute Scroll */}
                                    <ScrollView
                                        showsVerticalScrollIndicator={false}
                                        className="h-40 w-20"
                                    >
                                        {[0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55].map((minute) => (
                                            <TouchableOpacity
                                                key={minute}
                                                onPress={() => {
                                                    const updated = new Date(tempTime);
                                                    updated.setMinutes(minute);
                                                    setTempTime(updated);
                                                }}
                                                className="py-2"
                                            >
                                                <Text
                                                    className={`text-center text-xl ${tempTime.getMinutes() === minute
                                                        ? "text-[#E7CA66] font-bold"
                                                        : "text-white/60"
                                                        }`}
                                                >
                                                    {minute.toString().padStart(2, "0")}
                                                </Text>
                                            </TouchableOpacity>
                                        ))}
                                    </ScrollView>

                                </View>

                                {/* Buttons */}
                                <View className="flex-row mt-6">

                                    <TouchableOpacity
                                        onPress={() => setShowCustomPicker(false)}
                                        className="flex-1 py-3 rounded-xl border border-[#E7CA66]/40 mr-2 bg-[#0D0D0D]"
                                    >
                                        <Text className="text-center text-[#E7CA66] font-semibold">
                                            Batal
                                        </Text>
                                    </TouchableOpacity>

                                    <TouchableOpacity
                                        onPress={() => {
                                            if (activeTarget === "start") setStartTime(tempTime);
                                            else setEndTime(tempTime);
                                            setShowCustomPicker(false);
                                        }}
                                        className="flex-1 py-3 rounded-xl bg-[#E7CA66] ml-2"
                                    >
                                        <Text className="text-center text-black font-bold">
                                            Simpan
                                        </Text>
                                    </TouchableOpacity>

                                </View>
                            </View>
                        </View>
                    )}

                    {/* SAVE BUTTON */}
                    <TouchableOpacity onPress={handleSave} className="mt-7">
                        <LinearGradient
                            colors={["#E7CA66", "#C3923A", "#B8860B"]}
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
                            <Text className="text-black font-bold text-lg tracking-wide">
                                {editingId ? "Perbarui Jadwal" : "Simpan Jadwal"}
                            </Text>
                        </LinearGradient>
                    </TouchableOpacity>
                </View>

                {/* LIST SECTION */}
                <Text className="text-[#E7CA66] font-semibold text-xl mb-3">
                    Jadwal Anda
                </Text>

                {openWorks.length === 0 ? (
                    <Text className="text-gray-400 text-center mt-4">
                        Belum ada jadwal.
                    </Text>
                ) : (
                    openWorks.map((item) => (
                        <View
                            key={item.id}
                            className="bg-[#1C1B1B] border border-[#E7CA66]/20 p-5 rounded-2xl mb-4 shadow-xl"
                        >
                            <View className="flex-row justify-between items-start">
                                <View className="flex-1">
                                    <Text className="text-[#E7CA66] font-bold text-lg">
                                        {item.category}
                                    </Text>

                                    <Text className="text-gray-300 mt-1 text-sm">
                                        Hari: {item.days?.length ? item.days.join(", ") : "-"}
                                    </Text>

                                    <Text className="text-gray-300 text-sm mt-1">
                                        Jam: {item.start} - {item.end}
                                    </Text>
                                </View>

                                <View className="flex-row gap-5">
                                    <TouchableOpacity onPress={() => handleEdit(item)}>
                                        <PencilIcon color="#C79B44" size={wp(6)} />
                                    </TouchableOpacity>

                                    <TouchableOpacity onPress={() => handleDelete(item.id)}>
                                        <TrashIcon color="#B8860B" size={wp(6)} />
                                    </TouchableOpacity>
                                </View>
                            </View>
                        </View>
                    ))
                )}
            </ScrollView>
        </LinearGradient>
    );
};

export default TimeTrainer;
