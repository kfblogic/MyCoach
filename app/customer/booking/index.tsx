import React, { useEffect, useState } from "react";
import {
    View,
    Text,
    TouchableOpacity,
    Image,
    ScrollView,
    Modal,
    Pressable,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter, useFocusEffect } from "expo-router";
import HeaderActions from "@ui/BackChatHeader";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { BanknotesIcon, CreditCardIcon, WalletIcon, BuildingLibraryIcon, XMarkIcon, CheckBadgeIcon } from "react-native-heroicons/solid";
type Session = {
    date: string;
    time: string;
};

const BookingTrainer: React.FC = () => {
    const router = useRouter();
    const { selectedName, selectedPhone, selectedAddress, isFar } = useLocalSearchParams();
    const [showDistanceModal, setShowDistanceModal] = useState(false);
    const [sessions, setSessions] = useState<Session[]>([]);
    const [modalVisible, setModalVisible] = useState(false);
    const [selected, setSelected] = useState<string | null>(null);
    const [subtotal, setSubtotal] = useState(0);
    const pricePerSession = 175000;
    const taxRate = 0.037;
    const serviceFee = 22000;
    useEffect(() => {
        if (isFar === "true") setShowDistanceModal(true);
    }, [isFar]);
    useFocusEffect(
        React.useCallback(() => {
            loadSessions();
        }, [])
    );
    const loadSessions = async () => {
        const data = await AsyncStorage.getItem("booking_sessions");
        if (data) {
            setSessions(JSON.parse(data));
        } else {
            setSessions([]);
        }
    };
    useEffect(() => {
        const loadSessions = async () => {
            const data = await AsyncStorage.getItem("booking_sessions");
            if (data) {
                const parsed = JSON.parse(data);
                setSessions(parsed);
                setSubtotal(parsed.length * pricePerSession);
            } else {
                setSessions([]);
                setSubtotal(0);
            }
        };

        loadSessions();
    }, []);
    const tax = Math.round(subtotal * taxRate);
    const total = subtotal + tax + serviceFee;
    const handleAddressPress = () => {
        router.push("/customer/address");
    };

    const handleEditSessions = () => {
        router.push("/customer/booking/calendarsessions");
    };

    const handleClearSessions = async () => {
        await AsyncStorage.removeItem("booking_sessions");
        setSessions([]);
    };
    const methods = [
        { name: "COD (Bayar di Tempat)", icon: <BanknotesIcon color="#E7CA66" size={20} />, desc: "Bayar langsung kepada trainer saat sesi pertama dimulai." },
        { name: "Transfer Bank BCA", icon: <BuildingLibraryIcon color="#E7CA66" size={20} />, desc: "Gunakan Virtual Account BCA untuk transfer otomatis." },
        { name: "SeaBank", icon: <BuildingLibraryIcon color="#E7CA66" size={20} />, desc: "Transfer cepat via SeaBank tanpa biaya admin." },
        { name: "GoPay", icon: <WalletIcon color="#E7CA66" size={20} />, desc: "Gunakan GoPay untuk pembayaran instan tanpa biaya tambahan." },
        { name: "OVO", icon: <WalletIcon color="#E7CA66" size={20} />, desc: "Pembayaran praktis melalui OVO Cash Anda." },
        { name: "DANA", icon: <WalletIcon color="#E7CA66" size={20} />, desc: "Bayar dengan DANA secara cepat dan aman." },
        { name: "ShopeePay", icon: <WalletIcon color="#E7CA66" size={20} />, desc: "Gunakan saldo ShopeePay Anda untuk transaksi ini." },
        { name: "Kartu Kredit / Debit", icon: <CreditCardIcon color="#E7CA66" size={20} />, desc: "Bayar dengan kartu Visa, MasterCard, atau JCB." },
    ];
    const handleSelect = (m: string) => {
        setSelected(m);
        setModalVisible(true);
    };
    return (
        <LinearGradient colors={["#000000", "#1C1B1B", "#0D0D0D"]} style={{ flex: 1 }}>
            <HeaderActions
                backTo="/customer/coach/detail"
                showChatDot={true}
                onPressChat={() => console.log("chat clicked")}
            />

            <Text className="text-[#E7CA66] text-2xl font-semibold text-center pt-20 mb-4">
                Checkout
            </Text>

            <ScrollView showsVerticalScrollIndicator={false} className="px-6 mb-10 pt-3">

                {/* ADDRESS CARD */}
                <TouchableOpacity
                    onPress={handleAddressPress}
                    activeOpacity={0.8}
                    className="bg-[#1B1B1B] rounded-2xl px-4 py-4 mb-4 border border-[#2C2C2C]"
                >
                    <View className="flex-row items-center justify-between">
                        <View className="flex-1 pr-3">
                            <Text className="text-white text-base font-semibold">
                                {selectedName || "Andi Seandi"}
                            </Text>
                            <Text className="text-gray-400 text-sm">
                                {selectedPhone || "+628123456789"}
                            </Text>
                            <Text className="text-gray-400 text-sm w-[90%]">
                                {selectedAddress || "Jl. lorem ipsum no.99, Ciduren, RT.X RW.XX"}
                            </Text>
                            {isFar === "true" && (
                                <View className="bg-[#C79B44]/20 mt-2 p-2 rounded-xl border border-[#E7CA66]/40">
                                    <Text className="text-[#E7CA66] text-xs text-center">
                                        ⚠️ Lokasi cukup jauh, mungkin dikenakan biaya tambahan.
                                    </Text>
                                </View>
                            )}
                        </View>
                        <Ionicons name="chevron-forward" size={22} color="#E7CA66" />
                    </View>
                </TouchableOpacity>

                {/* COACH CARD */}
                <View className="bg-[#1B1B1B] rounded-2xl p-4 mb-4 border border-[#2C2C2C] flex-row items-center">
                    <Image
                        source={{ uri: "https://randomuser.me/api/portraits/men/32.jpg" }}
                        className="w-16 h-16 rounded-full"
                    />
                    <View className="ml-4 flex-1">
                        <Text className="text-white font-semibold text-base">Andry Williams</Text>
                        <Text className="text-gray-400 text-sm">Fitness Coaching</Text>
                        <View className="flex-row items-center mt-1">
                            <Ionicons name="star" size={14} color="#E7CA66" />
                            <Text className="text-[#E7CA66] text-sm ml-1">4.8</Text>
                        </View>
                    </View>
                    <Text className="text-[#E7CA66] font-semibold text-lg">Rp.175.000</Text>
                </View>

                {/* DETAIL BOOKING */}
                <View className="bg-[#1B1B1B] rounded-2xl p-4 mb-4 border border-[#2C2C2C]">
                    <View className="flex-row justify-between items-center mb-2">
                        <Text className="text-[#E7CA66] font-semibold">Informasi Detail</Text>
                        {sessions.length > 0 && (
                            <TouchableOpacity onPress={handleClearSessions}>
                                <Text className="text-red-400 text-xs">Hapus Semua</Text>
                            </TouchableOpacity>
                        )}
                    </View>

                    <Text className="text-gray-300 text-sm mb-1">Pesanan: Jasa Coach</Text>

                    {sessions.length > 0 ? (
                        <>
                            <Text className="text-gray-300 text-sm mb-2">
                                Sesi: {sessions.length} kali
                            </Text>
                            {sessions.map((s, i) => (
                                <TouchableOpacity
                                    key={i}
                                    onPress={handleEditSessions}
                                    className="flex-row justify-between items-center bg-[#1B1B1B]/60 p-2 rounded-lg mb-1 border border-[#E7CA66]/20"
                                >
                                    <Text className="text-gray-400 text-xs">
                                        {s.date} — {s.time}
                                    </Text>
                                    <Ionicons name="create-outline" size={14} color="#E7CA66" />
                                </TouchableOpacity>
                            ))}
                            <TouchableOpacity
                                onPress={handleEditSessions}
                                className="mt-2"
                            >
                                <Text className="text-[#E7CA66] text-sm">✚ Tambah atau Edit Sesi</Text>
                            </TouchableOpacity>
                        </>
                    ) : (
                        <TouchableOpacity onPress={handleEditSessions}>
                            <Text className="text-[#E7CA66] text-sm mt-1">
                                Tambahkan sesi & jadwal →
                            </Text>
                        </TouchableOpacity>
                    )}
                </View>
                <View className="bg-[#1B1B1B] rounded-2xl p-4 mb-4 border border-[#2C2C2C]">
                    <Text className="text-[#E7CA66] font-semibold mb-3 text-lg">
                        Metode Pembayaran
                    </Text>

                    {methods.map((m) => (
                        <TouchableOpacity
                            key={m.name}
                            onPress={() => handleSelect(m.name)}
                            activeOpacity={0.8}
                            className={`flex-row justify-between items-center py-3 px-2 rounded-xl ${selected === m.name ? "bg-[#E7CA66]/15 border border-[#E7CA66]/40" : ""
                                }`}
                        >
                            <View className="flex-row items-center space-x-3">
                                {m.icon}
                                <Text className="text-white text-sm font-medium">{m.name}</Text>
                            </View>

                            <View
                                className={`w-5 h-5 rounded-full border ${selected === m.name ? "bg-[#E7CA66]" : "border-gray-500"
                                    }`}
                            />
                        </TouchableOpacity>
                    ))}
                </View>

                {/* Ringkasan */}
                <View className="bg-[#1B1B1B] rounded-2xl p-4 border border-[#2C2C2C] mb-6">
                    <Text className="text-gray-300 text-sm mb-2">
                        Sesi: {sessions.length} kali
                    </Text>

                    <View className="flex-row justify-between mb-1">
                        <Text className="text-gray-400">Subtotal</Text>
                        <Text className="text-white">
                            Rp. {subtotal.toLocaleString("id-ID")}
                        </Text>
                    </View>
                    <View className="flex-row justify-between mb-1">
                        <Text className="text-gray-400">Tax (3.7%)</Text>
                        <Text className="text-white">Rp. {tax.toLocaleString("id-ID")}</Text>
                    </View>
                    <View className="flex-row justify-between mb-3">
                        <Text className="text-gray-400">Service Fee</Text>
                        <Text className="text-white">
                            Rp. {serviceFee.toLocaleString("id-ID")}
                        </Text>
                    </View>
                    <View className="flex-row justify-between border-t border-[#2C2C2C] pt-3">
                        <Text className="text-[#E7CA66] font-semibold text-base">Total</Text>
                        <Text className="text-[#E7CA66] font-semibold text-base">
                            Rp. {total.toLocaleString("id-ID")}
                        </Text>
                    </View>
                </View>
                {/* Ringkasan & Konfirmasi */}
                <TouchableOpacity
                    activeOpacity={0.9}
                    className="flex-1 py-0 p-0 rounded-full overflow-hidden"
                >
                    <LinearGradient
                        colors={["#E7CA66", "#C79B44", "#B8860B"]}

                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                    >
                        <TouchableOpacity className="py-4 items-center">
                            <Text className="text-black font-semibold text-base">Confirm Payment</Text>
                        </TouchableOpacity>
                    </LinearGradient>
                </TouchableOpacity>
            </ScrollView>

            {/* Distance Modal */}
            <Modal visible={showDistanceModal} transparent animationType="fade">
                <View className="flex-1 items-center justify-center bg-black/70 px-5">
                    <View className="bg-[#1C1C1C] rounded-2xl p-6 border border-[#E7CA66]/30 w-full">
                        <Text className="text-[#E7CA66] text-lg font-semibold text-center mb-3">
                            Remote Location
                        </Text>
                        <Text className="text-gray-300 text-center mb-5">
                            The location you have chosen is quite far.
                        </Text>
                        <TouchableOpacity
                            onPress={() => setShowDistanceModal(false)}
                            className="bg-[#E7CA66] rounded-full py-2"
                        >
                            <Text className="text-black font-semibold text-center">
                                Okay, understood.
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
            <Modal visible={modalVisible} transparent animationType="slide">
                <View className="flex-1 bg-black/60 justify-center items-center">
                    <View className="bg-[#1B1B1B] w-11/12 rounded-2xl p-6 border border-[#E7CA66]/30 shadow-lg shadow-black/40">
                        {/* Header Modal */}
                        <View className="flex-row justify-between items-center mb-4">
                            <Text className="text-[#E7CA66] font-semibold text-lg">
                                Detail Pembayaran
                            </Text>
                            <Pressable
                                onPress={() => setModalVisible(false)}
                                className="bg-[#E7CA66]/10 p-1.5 rounded-full border border-[#E7CA66]/40"
                            >
                                <XMarkIcon color="#E7CA66" size={20} />
                            </Pressable>
                        </View>

                        {/* Isi Modal */}
                        <ScrollView showsVerticalScrollIndicator={false}>
                            {methods
                                .filter((m) => m.name === selected)
                                .map((m) => (
                                    <View key={m.name}>
                                        {/* Nama dan Ikon Metode */}
                                        <View className="flex-row items-center mb-3">
                                            <View className="bg-[#E7CA66]/10 p-2 rounded-lg mr-2">
                                                {m.icon}
                                            </View>
                                            <Text className="text-white text-base font-semibold">
                                                {m.name}
                                            </Text>
                                        </View>

                                        {/* Deskripsi */}
                                        <Text className="text-neutral-400 leading-relaxed mb-4">
                                            {m.desc}
                                        </Text>

                                        {/* Instruksi */}
                                        <View className="bg-[#E7CA66]/10 rounded-xl p-4 border border-[#E7CA66]/40">
                                            <Text className="text-[#E7CA66] font-semibold text-sm mb-2 flex-row items-center">
                                                <CheckBadgeIcon color="#E7CA66" size={16} /> Instruksi
                                                Pembayaran
                                            </Text>

                                            {m.name.includes("Bank") && (
                                                <>
                                                    <Text className="text-neutral-300 text-sm">
                                                        1️⃣ Buka aplikasi <Text className="text-white font-medium">BCA Mobile</Text>.
                                                    </Text>
                                                    <Text className="text-neutral-300 text-sm">
                                                        2️⃣ Pilih menu{" "}
                                                        <Text className="text-white font-medium">
                                                            Transfer ke Virtual Account
                                                        </Text>.
                                                    </Text>
                                                    <Text className="text-neutral-300 text-sm">
                                                        3️⃣ Masukkan nomor VA:{" "}
                                                        <Text className="text-[#E7CA66] font-semibold">
                                                            1234567890
                                                        </Text>
                                                    </Text>
                                                </>
                                            )}

                                            {m.name.includes("GoPay") && (
                                                <>
                                                    <Text className="text-neutral-300 text-sm">
                                                        1️⃣ Buka aplikasi{" "}
                                                        <Text className="text-white font-medium">GoPay</Text>.
                                                    </Text>
                                                    <Text className="text-neutral-300 text-sm">
                                                        2️⃣ Pindai kode QR yang muncul di halaman pembayaran.
                                                    </Text>
                                                </>
                                            )}

                                            {m.name.includes("OVO") && (
                                                <>
                                                    <Text className="text-neutral-300 text-sm">
                                                        1️⃣ Buka aplikasi{" "}
                                                        <Text className="text-white font-medium">OVO</Text>.
                                                    </Text>
                                                    <Text className="text-neutral-300 text-sm">
                                                        2️⃣ Pilih menu{" "}
                                                        <Text className="text-white font-medium">Transfer ke Rekening</Text>.
                                                    </Text>
                                                </>
                                            )}
                                        </View>
                                    </View>
                                ))}
                        </ScrollView>

                        {/* Tombol Pilih */}
                        <TouchableOpacity
                            onPress={() => setModalVisible(false)}
                            activeOpacity={0.9}
                            className="bg-[#E7CA66] py-3 rounded-xl mt-6 shadow-md shadow-[#E7CA66]/30"
                        >
                            <Text className="text-black font-bold text-center text-base">
                                Pilih Metode Ini
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>

        </LinearGradient>
    );
};

export default BookingTrainer;
