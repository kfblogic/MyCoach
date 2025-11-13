import React, { useState, useMemo } from "react";
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    ScrollView,
    Modal,
    Pressable,
    Platform,
    KeyboardAvoidingView,
} from "react-native";
import { Calendar } from "react-native-calendars";
import { LinearGradient } from "expo-linear-gradient";
import {
    ClockIcon,
    UserIcon,
    MapPinIcon,
    DevicePhoneMobileIcon,
    XMarkIcon,
    MagnifyingGlassIcon,
    AdjustmentsHorizontalIcon,
    ChevronDownIcon,
    TagIcon,
} from "react-native-heroicons/solid";
import {
    widthPercentageToDP as wp,
    heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import HeaderActions from "my-coach/components/ui/BackChatHeader";
import { router } from "expo-router";

const TrainerCalendar = () => {
    const [selectedDate, setSelectedDate] = useState<string | null>(null);
    const [selectedTraining, setSelectedTraining] = useState("");
    const [selectedDays, setSelectedDays] = useState<string[]>([]);
    const [filterVisible, setFilterVisible] = useState(false);
    const [activeTimeField, setActiveTimeField] = useState<"start" | "end">(
        "start"
    );
    const [startFilterTime, setStartFilterTime] = useState(
        new Date(2025, 1, 1, 0, 0)
    );
    const [endFilterTime, setEndFilterTime] = useState(
        new Date(2025, 1, 1, 23, 59)
    );
    const [tempTime, setTempTime] = useState(new Date());
    const [showTimeDropdown, setShowTimeDropdown] = useState(false);
    const [selectedCustomer, setSelectedCustomer] = useState<any>(null);
    const [detailVisible, setDetailVisible] = useState(false);
    const [search, setSearch] = useState("");

    const trainings = ["Yoga", "HIIT", "Zumba", "Pilates", "Cardio Strength"];
    const daysList = [
        "Senin",
        "Selasa",
        "Rabu",
        "Kamis",
        "Jumat",
        "Sabtu",
        "Minggu",
    ];

    // ===== SAMPLE DATA =====
    const customers = [
        {
            id: 1,
            name: "Dewi Rahma",
            address: "Jl. Melati No.12, Bandung",
            phone: "081234567890",
            category: "Yoga",
            session: 3,
            price: 250000,
            startHour: 7,
            endHour: 8,
            date: "2025-11-12",
            day: "Rabu",
        },
        {
            id: 2,
            name: "Riko Santoso",
            address: "Jl. Braga No.88, Bandung",
            phone: "082233445566",
            category: "HIIT",
            session: 4,
            price: 300000,
            startHour: 9,
            endHour: 10,
            date: "2025-11-13",
            day: "Kamis",
        },
        {
            id: 3,
            name: "Lina Aulia",
            address: "Jl. Anggrek No.5, Cimahi",
            phone: "081223344556",
            category: "Yoga",
            session: 2,
            price: 200000,
            startHour: 7,
            endHour: 8,
            date: "2025-11-12",
            day: "Rabu",
        },
        {
            id: 4,
            name: "Andi Prasetyo",
            address: "Jl. Sukajadi No.7, Bandung",
            phone: "081777888999",
            category: "Zumba",
            session: 1,
            price: 180000,
            startHour: 6,
            endHour: 7,
            date: "2025-11-14",
            day: "Jumat",
        },
    ];

    // ===== MARKED DATES =====
    const markedDates = customers.reduce((acc, c) => {
        acc[c.date] = {
            marked: true,
            dotColor: "#E7CA66",
            selected: selectedDate === c.date,
            selectedColor: selectedDate === c.date ? "#C79B44" : undefined,
        };
        return acc;
    }, {} as any);

    // ===== FILTER LOGIC =====
    const filteredCustomers = useMemo(() => {
        return customers
            .filter(
                (c) =>
                    c.name.toLowerCase().includes(search.toLowerCase()) ||
                    c.category.toLowerCase().includes(search.toLowerCase())
            )
            .filter((c) =>
                selectedTraining ? c.category === selectedTraining : true
            )
            .filter((c) =>
                selectedDays.length > 0 ? selectedDays.includes(c.day) : true
            )
            .filter((c) => {
                const start = c.startHour;
                return (
                    start >= startFilterTime.getHours() &&
                    start <= endFilterTime.getHours()
                );
            })
            .sort((a, b) => {
                const da = new Date(`${a.date}T${a.startHour}:00`);
                const db = new Date(`${b.date}T${b.startHour}:00`);
                return da.getTime() - db.getTime();
            });
    }, [search, selectedTraining, selectedDays, startFilterTime, endFilterTime]);

    const customersToShow = selectedDate
        ? filteredCustomers.filter((c) => c.date === selectedDate)
        : filteredCustomers;

    const timeText = (d: Date) =>
        `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(
            2,
            "0"
        )}`;

    const toggleDay = (day: string) => {
        setSelectedDays((prev) =>
            prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
        );
    };

    const filterInfoText = () => {
        const infos = [];
        if (startFilterTime.getHours() !== 0 || endFilterTime.getHours() !== 23)
            infos.push(`${timeText(startFilterTime)} - ${timeText(endFilterTime)}`);
        if (selectedTraining) infos.push(selectedTraining);
        if (selectedDays.length > 0) infos.push(selectedDays.join(", "));
        return infos.length > 0 ? infos.join(" • ") : null;
    };

    const resetFilter = () => {
        setSelectedTraining("");
        setSelectedDays([]);
        setStartFilterTime(new Date(2025, 1, 1, 0, 0));
        setEndFilterTime(new Date(2025, 1, 1, 23, 59));
        setShowTimeDropdown(false);
    };

    return (
        <LinearGradient
            colors={["#000000", "#1C1B1B", "#0D0D0D"]}
            style={{ flex: 1, paddingTop: hp(4), paddingHorizontal: wp(5) }}
        >
            <View className=" text-center items-center pt-[35px] mb-8">
                <Text className="text-[#E7CA66] text-2xl font-bold">
                    Trainer Calendar
                </Text>
            </View>
            <HeaderActions
                backTo="/trainer"
                showChatDot={true}
                onPressChat={() => router.push("/trainer/message/TrainerChatList")}
            />
            <KeyboardAvoidingView
                behavior={Platform.OS === "ios" ? "padding" : "height"}
                style={{ flex: 1 }}
            >
                <View className="flex-row gap-3 mb-5">
                    <View className="flex-row flex-1 items-center bg-[#1B1B1B] rounded-xl border border-[#E7CA66]/30 px-4 py-3">
                        <MagnifyingGlassIcon color="#E7CA66" size={18} />
                        <TextInput
                            placeholder="Cari customer / pelatihan..."
                            placeholderTextColor="#888"
                            value={search}
                            onChangeText={setSearch}
                            className="ml-2 flex-1 text-white"
                        />
                    </View>
                    <TouchableOpacity
                        onPress={() => setFilterVisible(true)}
                        className="bg-[#1B1B1B] w-14 rounded-xl border border-[#E7CA66]/30 items-center justify-center"
                    >
                        <AdjustmentsHorizontalIcon color="#E7CA66" size={22} />
                    </TouchableOpacity>
                </View>
                <ScrollView contentContainerStyle={{ paddingBottom: 120 }}>
                    {/* TITLE */}

                    {/* SEARCH & FILTER */}

                    {/* ACTIVE FILTER INFO */}
                    {filterInfoText() && (
                        <View className="bg-[#E7CA66]/10 border border-[#E7CA66]/30 rounded-xl p-3 mb-4">
                            <Text className="text-[#E7CA66] text-sm font-semibold">
                                Filter Aktif: {filterInfoText()}
                            </Text>
                        </View>
                    )}

                    {/* CALENDAR */}
                    <View className="rounded-2xl overflow-hidden border border-[#E7CA66]/20 mb-6">
                        <Calendar
                            theme={{
                                backgroundColor: "#1B1B1B",
                                calendarBackground: "#1B1B1B",
                                dayTextColor: "#E7CA66",
                                monthTextColor: "#C79B44",
                                arrowColor: "#E7CA66",
                            }}
                            onDayPress={(day) => setSelectedDate(day.dateString)}
                            markedDates={markedDates}
                        />

                        {/* Tombol Reset */}
                        {selectedDate && (
                            <TouchableOpacity
                                onPress={() => setSelectedDate(null)}
                                activeOpacity={0.8}
                                className="p-3 bg-[#E7CA66]/20 items-center"
                            >
                                <Text className="text-[#E7CA66] font-semibold">
                                    Reset Tanggal
                                </Text>
                            </TouchableOpacity>
                        )}
                    </View>

                    {/* LIST CUSTOMER */}
                    <View>
                        <Text className="text-[#E7CA66] mb-3 text-lg font-semibold">
                            {selectedDate
                                ? `Customer — ${selectedDate}`
                                : "All Customers (Sorted by closest time)"}
                        </Text>

                        {customersToShow.length > 0 ? (
                            customersToShow.map((c) => (
                                <TouchableOpacity
                                    key={c.id}
                                    onPress={() => {
                                        setSelectedCustomer(c);
                                        setDetailVisible(true);
                                    }}
                                    className="bg-[#1B1B1B] p-5 rounded-2xl border border-[#E7CA66]/20 mb-3"
                                >
                                    <View className="flex-row justify-between items-center mb-1">
                                        <Text className="text-white font-bold text-lg">
                                            {c.name}
                                        </Text>
                                        <TagIcon color="#E7CA66" size={20} />
                                    </View>
                                    <Text className="text-gray-400 text-sm mb-1">
                                        {c.category} • {c.session} sesi
                                    </Text>
                                    <Text className="text-gray-400 text-sm mb-1">
                                        {c.date} • {c.startHour}:00 - {c.endHour}:00
                                    </Text>
                                    <Text className="text-[#E7CA66] text-sm font-semibold">
                                        Rp {c.price.toLocaleString("id-ID")}
                                    </Text>
                                </TouchableOpacity>
                            ))
                        ) : (
                            <Text className="text-gray-400 italic">
                                Tidak ada customer ditemukan.
                            </Text>
                        )}
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>

            <Modal visible={filterVisible} transparent animationType="fade">
                <View className="flex-1 bg-black/60 justify-end">
                    <View className="bg-[#1B1B1B] p-6 rounded-t-3xl border border-[#E7CA66]/20 max-h-[85%]">
                        {/* Header */}
                        <View className="flex-row justify-between items-center mb-4">
                            <Text className="text-[#E7CA66] font-bold text-xl">Filter</Text>
                            <Pressable onPress={() => setFilterVisible(false)}>
                                <XMarkIcon color="#E7CA66" size={26} />
                            </Pressable>
                        </View>

                        <View>
                            {/* TIME */}
                            <Text className="text-[#E7CA66] font-semibold mb-2">Jam</Text>

                            <View className="flex-row gap-3 mb-2">
                                <TouchableOpacity
                                    onPress={() => {
                                        setActiveTimeField("start");
                                        setTempTime(startFilterTime);
                                        setShowTimeDropdown(true);
                                    }}
                                    className="flex-1 bg-[#0D0D0D] p-4 rounded-xl border border-[#E7CA66]/30 flex-row justify-between items-center"
                                >
                                    <Text className="text-[#E7CA66]">
                                        {timeText(startFilterTime)}
                                    </Text>
                                    <ClockIcon color="#E7CA66" size={20} />
                                </TouchableOpacity>

                                <TouchableOpacity
                                    onPress={() => {
                                        setActiveTimeField("end");
                                        setTempTime(endFilterTime);
                                        setShowTimeDropdown(true);
                                    }}
                                    className="flex-1 bg-[#0D0D0D] p-4 rounded-xl border border-[#E7CA66]/30 flex-row justify-between items-center"
                                >
                                    <Text className="text-[#E7CA66]">
                                        {timeText(endFilterTime)}
                                    </Text>
                                    <ClockIcon color="#E7CA66" size={20} />
                                </TouchableOpacity>
                            </View>

                            {/* Time Dropdown (INSIDE FILTER MODAL) */}
                            {showTimeDropdown && (
                                <View className="bg-[#0D0D0D] py-4 rounded-xl border border-[#E7CA66]/30 mb-6">
                                    <Text className="text-center text-[#E7CA66] font-bold mb-3">
                                        Pilih Jam
                                    </Text>
                                    <View className="flex-row justify-center">
                                        <ScrollView className="h-48 w-20">
                                            {Array.from({ length: 24 }).map((_, h) => (
                                                <TouchableOpacity
                                                    key={h}
                                                    onPress={() => {
                                                        const t = new Date(tempTime);
                                                        t.setHours(h);
                                                        setTempTime(t);
                                                    }}
                                                >
                                                    <Text
                                                        className={`py-2 text-center ${tempTime.getHours() === h
                                                            ? "text-[#E7CA66] font-bold text-xl"
                                                            : "text-white/60"
                                                            }`}
                                                    >
                                                        {String(h).padStart(2, "0")}
                                                    </Text>
                                                </TouchableOpacity>
                                            ))}
                                        </ScrollView>

                                        <Text className="text-[#E7CA66] text-3xl px-2">:</Text>

                                        <ScrollView className="h-48 w-20">
                                            {[0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55].map(
                                                (m) => (
                                                    <TouchableOpacity
                                                        key={m}
                                                        onPress={() => {
                                                            const t = new Date(tempTime);
                                                            t.setMinutes(m);
                                                            setTempTime(t);
                                                        }}
                                                    >
                                                        <Text
                                                            className={`py-2 text-center ${tempTime.getMinutes() === m
                                                                ? "text-[#E7CA66] font-bold text-xl"
                                                                : "text-white/60"
                                                                }`}
                                                        >
                                                            {String(m).padStart(2, "0")}
                                                        </Text>
                                                    </TouchableOpacity>
                                                )
                                            )}
                                        </ScrollView>
                                    </View>

                                    <View className="flex-row px-4 mt-4">
                                        <TouchableOpacity
                                            onPress={() => setShowTimeDropdown(false)}
                                            className="flex-1 py-3 bg-[#0D0D0D] rounded-xl border border-[#E7CA66]/40 mr-2"
                                        >
                                            <Text className="text-center text-[#E7CA66] font-semibold">
                                                Batal
                                            </Text>
                                        </TouchableOpacity>

                                        <TouchableOpacity
                                            onPress={() => {
                                                activeTimeField === "start"
                                                    ? setStartFilterTime(tempTime)
                                                    : setEndFilterTime(tempTime);
                                                setShowTimeDropdown(false);
                                            }}
                                            className="flex-1 py-3 bg-[#E7CA66] rounded-xl ml-2"
                                        >
                                            <Text className="text-black text-center font-bold">
                                                Simpan
                                            </Text>
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            )}

                            {/* CATEGORY */}
                            <Text className="text-[#E7CA66] font-semibold mb-2">
                                Kategori
                            </Text>

                            <View className="bg-[#0D0D0D] rounded-xl border border-[#E7CA66]/30 mb-5">
                                <TouchableOpacity
                                    className="px-4 py-4 flex-row justify-between items-center"
                                    onPress={() =>
                                        setSelectedTraining(selectedTraining ? "" : "open")
                                    }
                                >
                                    <Text className="text-white">
                                        {selectedTraining || "Pilih kategori"}
                                    </Text>
                                    <ChevronDownIcon color="#E7CA66" size={20} />
                                </TouchableOpacity>

                                {selectedTraining === "open" && (
                                    <View className="border-t border-[#E7CA66]/20">
                                        {trainings.map((t, i) => (
                                            <TouchableOpacity
                                                key={i}
                                                onPress={() => setSelectedTraining(t)}
                                                className="px-4 py-3"
                                            >
                                                <Text className="text-white">{t}</Text>
                                            </TouchableOpacity>
                                        ))}
                                    </View>
                                )}
                            </View>

                            {/* DAY FILTER */}
                            <Text className="text-[#E7CA66] font-semibold mb-2">Hari</Text>
                            <View className="flex-row flex-wrap gap-2 mb-5">
                                {daysList.map((day) => (
                                    <TouchableOpacity
                                        key={day}
                                        onPress={() => toggleDay(day)}
                                        className={`px-4 py-2 rounded-xl border ${selectedDays.includes(day)
                                            ? "bg-[#E7CA66] border-[#E7CA66]"
                                            : "bg-[#0D0D0D] border-[#E7CA66]/30"
                                            }`}
                                    >
                                        <Text
                                            className={`text-sm ${selectedDays.includes(day) ? "text-black" : "text-white"
                                                }`}
                                        >
                                            {day}
                                        </Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                        </View>

                        {/* APPLY */}
                        <View className="flex-row gap-3 mt-3">
                            <TouchableOpacity
                                onPress={resetFilter}
                                className="flex-1 py-4 bg-[#0D0D0D] border border-[#E7CA66]/40 rounded-xl"
                            >
                                <Text className="text-center text-[#E7CA66] font-semibold">
                                    Reset
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                onPress={() => setFilterVisible(false)}
                                className="flex-1 py-4 bg-[#E7CA66] rounded-xl"
                            >
                                <Text className="text-black font-bold text-center">
                                    Terapkan
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* CUSTOMER DETAIL */}
            <Modal visible={detailVisible} transparent animationType="fade">
                <View className="flex-1 bg-black/60 justify-center items-center">
                    <View className="bg-[#1B1B1B] w-11/12 rounded-2xl p-6 border border-[#E7CA66]/30">
                        <View className="flex-row justify-between items-center mb-4">
                            <Text className="text-[#E7CA66] font-semibold text-lg">
                                Detail Booking
                            </Text>
                            <Pressable onPress={() => setDetailVisible(false)}>
                                <XMarkIcon color="#E7CA66" size={22} />
                            </Pressable>
                        </View>

                        {selectedCustomer && (
                            <>
                                <Text className="text-white text-xl font-bold">
                                    {selectedCustomer.name}
                                </Text>
                                <Text className="text-gray-400">{selectedCustomer.address}</Text>

                                <Text className="text-gray-300 mt-2">
                                    Tanggal:{" "}
                                    <Text className="text-[#E7CA66]">{selectedCustomer.date}</Text>
                                </Text>

                                <Text className="text-gray-300">
                                    Jam:{" "}
                                    <Text className="text-[#E7CA66]">
                                        {selectedCustomer.startHour}:00 - {selectedCustomer.endHour}:00
                                    </Text>
                                </Text>

                                <Text className="text-gray-300">
                                    Kategori:{" "}
                                    <Text className="text-[#E7CA66]">{selectedCustomer.category}</Text>
                                </Text>

                                <Text className="text-gray-300">
                                    Sesi:{" "}
                                    <Text className="text-[#E7CA66]">{selectedCustomer.session}</Text>
                                </Text>

                                <Text className="text-gray-300 mb-4">
                                    Harga:{" "}
                                    <Text className="text-[#E7CA66]">
                                        Rp {selectedCustomer.price.toLocaleString("id-ID")}
                                    </Text>
                                </Text>

                                <TouchableOpacity
                                    onPress={() => alert("Request Cancel Booking Success")}
                                    className="bg-[#E60404] py-3 rounded-xl mb-3"
                                >
                                    <Text className="text-white font-bold text-center">
                                        Request Cancel Booking
                                    </Text>
                                </TouchableOpacity>

                                {/* ✅ Tombol Selesaikan Pelatihan */}
                                <TouchableOpacity
                                    onPress={() => {
                                        // Tutup modal terlebih dahulu
                                        setDetailVisible(false);

                                        // Beri sedikit jeda agar animasi modal menutup dulu
                                        setTimeout(() => {
                                            router.push({
                                                pathname: "/trainer/TrainingFinish",
                                                params: {
                                                    customerName: selectedCustomer.name,
                                                    session: selectedCustomer.session,
                                                    date: selectedCustomer.date,
                                                    startHour: selectedCustomer.startHour,
                                                    endHour: selectedCustomer.endHour,
                                                    category: selectedCustomer.category,
                                                },
                                            });
                                        }, 200);
                                    }}
                                    className="bg-[#E7CA66] py-3 rounded-xl"
                                >
                                    <Text className="text-black font-bold text-center">
                                        Selesaikan Pelatihan
                                    </Text>
                                </TouchableOpacity>

                            </>
                        )}
                    </View>
                </View>
            </Modal>

        </LinearGradient>
    );
};

export default TrainerCalendar;
