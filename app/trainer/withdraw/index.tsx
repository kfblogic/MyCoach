import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Modal,
  Alert,
  Animated,
  Dimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import AsyncStorage from "@react-native-async-storage/async-storage";

import {
  EyeIcon,
  EyeSlashIcon,
  FunnelIcon,
  CheckCircleIcon,
} from "react-native-heroicons/outline";

// ========================================================
// GENERAL UTILITIES
// ========================================================
const toRupiah = (n: number) =>
  "Rp " + n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");

const formatTanggal = (d: string | Date) => {
  const date = new Date(d);
  if (isNaN(date.getTime())) return "-";

  return date.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
};

// ========================================================
// PIN DOT VISUAL
// ========================================================
const PinDots = ({ pin }: { pin: string }) => (
  <View className="flex-row justify-center mb-6">
    {[...Array(6)].map((_, i) => (
      <View
        key={i}
        className={`w-4 h-4 mx-1 rounded-full ${
          pin.length > i ? "bg-[#E7CA66]" : "bg-[#2f2f2f]"
        }`}
      />
    ))}
  </View>
);

// ========================================================
// WHEEL DATE PICKER - Compact Version (MUAT 1 LAYAR)
// ========================================================
const WheelPicker = ({
  visible,
  onClose,
  onConfirm,
}: {
  visible: boolean;
  onClose: () => void;
  onConfirm: (iso: string) => void;
}) => {
  const days = Array.from({ length: 31 }, (_, i) => i + 1);
  const months = ["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"];
  const years = Array.from({ length: 60 }, (_, i) => 1980 + i);

  const height = 36;

  const [day, setDay] = useState(1);
  const [month, setMonth] = useState(0);
  const [year, setYear] = useState(2024);

  const scrollDay = new Animated.Value(0);
  const scrollMonth = new Animated.Value(0);
  const scrollYear = new Animated.Value(0);

  const sync = (value: Animated.Value, arr: any[], setter: (v: any) => void) => {
    value.addListener(({ value }) => {
      const idx = Math.round(value / height);
      if (idx >= 0 && idx < arr.length) setter(arr[idx]);
    });
  };

  useEffect(() => {
    sync(scrollDay, days, setDay);
    sync(scrollMonth, months, (v) => setMonth(months.indexOf(v)));
    sync(scrollYear, years, setYear);
  }, []);

  const confirm = () => {
    const d = new Date(year, month, day).toISOString();
    onConfirm(d);
  };

  return (
    <Modal visible={visible} transparent>
      <View className="flex-1 justify-end bg-black/60">
        <View className="bg-[#1B1B1B] rounded-t-2xl p-5 border border-[#E7CA66]/20">
          <Text className="text-center text-[#E7CA66] text-lg font-bold mb-4">
            Pilih tanggal
          </Text>

          <View className="flex-row justify-center gap-4">
            {/* DAY */}
            <ScrollView
              snapToInterval={height}
              onScroll={Animated.event(
                [{ nativeEvent: { contentOffset: { y: scrollDay } } }],
                { useNativeDriver: false }
              )}
              showsVerticalScrollIndicator={false}
              style={{ height: height * 5 }}
            >
              {days.map((d) => (
                <View key={d} className="h-9 justify-center items-center">
                  <Text className="text-gray-200 text-lg">{d}</Text>
                </View>
              ))}
            </ScrollView>

            {/* MONTH */}
            <ScrollView
              snapToInterval={height}
              onScroll={Animated.event(
                [{ nativeEvent: { contentOffset: { y: scrollMonth } } }],
                { useNativeDriver: false }
              )}
              showsVerticalScrollIndicator={false}
              style={{ height: height * 5 }}
            >
              {months.map((m) => (
                <View key={m} className="h-9 justify-center items-center">
                  <Text className="text-gray-200 text-lg">{m}</Text>
                </View>
              ))}
            </ScrollView>

            {/* YEAR */}
            <ScrollView
              snapToInterval={height}
              onScroll={Animated.event(
                [{ nativeEvent: { contentOffset: { y: scrollYear } } }],
                { useNativeDriver: false }
              )}
              showsVerticalScrollIndicator={false}
              style={{ height: height * 5 }}
            >
              {years.map((y) => (
                <View key={y} className="h-9 justify-center items-center">
                  <Text className="text-gray-200 text-lg">{y}</Text>
                </View>
              ))}
            </ScrollView>
          </View>

          <View className="flex-row mt-5 gap-3">
            <TouchableOpacity
              onPress={onClose}
              className="flex-1 p-3 bg-black rounded-xl border border-[#E7CA66]/40"
            >
              <Text className="text-center text-[#E7CA66]">Batal</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={confirm}
              className="flex-1 p-3 rounded-xl bg-[#E7CA66]"
            >
              <Text className="text-center font-bold text-black">Pilih</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

// ========================================================
// MAIN SCREEN
// ========================================================
export default function WithdrawScreen() {
  const [balance, setBalance] = useState(1500000);
  const [showBalance, setShowBalance] = useState(true);

  const [history, setHistory] = useState<any[]>([]);
  const [filter, setFilter] = useState("all");
  const [openFilter, setOpenFilter] = useState(false);

  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [dateSelect, setDateSelect] = useState<null | "start" | "end">(null);

  // ================== Load History ==================
  const load = async () => {
    const saved = await AsyncStorage.getItem("trainer_history");
    if (saved) setHistory(JSON.parse(saved));
    else {
      const dummy = [
        { id: 1, type: "in", amount: 200000, time: new Date().toISOString() },
      ];
      setHistory(dummy);
      await AsyncStorage.setItem("trainer_history", JSON.stringify(dummy));
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = history.filter((h) => {
    if (filter !== "all" && h.type !== filter) return false;

    if (startDate && endDate) {
      const t = new Date(h.time);
      if (t < new Date(startDate) || t > new Date(endDate)) return false;
    }
    return true;
  });

  // ================== Withdraw ==================
  const [withdrawModal, setWithdrawModal] = useState(false);
  const [amount, setAmount] = useState("");
  const [all, setAll] = useState(false);

  const proceed = () => {
    const nominal = all ? balance : Number(amount);
    if (!nominal || nominal <= 0) {
      Alert.alert("Gagal", "Nominal tidak valid.");
      return;
    }
    if (nominal > balance) {
      Alert.alert("Gagal", "Saldo tidak cukup.");
      return;
    }

    setWithdrawModal(false);
    setPinModal(true);
  };

  // ================== PIN ==================
  const [pinModal, setPinModal] = useState(false);
  const [pin, setPin] = useState("");

  const handlePIN = (key: string) => {
    if (key === "del") setPin((p) => p.slice(0, -1));
    else if (pin.length < 6) setPin(pin + key);
  };

  const submitPin = async () => {
    if (pin !== "123456") {
      Alert.alert("PIN salah");
      setPin("");
      return;
    }

    const nominal = all ? balance : Number(amount);

    const newH = [
      ...history,
      { id: Date.now(), type: "out", amount: nominal, time: new Date().toISOString() },
    ];

    setHistory(newH);
    await AsyncStorage.setItem("trainer_history", JSON.stringify(newH));

    setBalance(balance - nominal);
    setPin("");
    setAll(false);
    setAmount("");
    setPinModal(false);

    Alert.alert("Berhasil", "Dana akan cair dalam 2×24 jam.");
  };

  return (
    <LinearGradient
      colors={["#000000", "#0D0D0D", "#1A1A1A"]}
      style={{ flex: 1, paddingTop: 50, paddingHorizontal: 16 }}
    >
      {/* TITLE */}
      <Text className="text-[#E7CA66] text-xl font-bold mb-5">
        Penarikan Dana
      </Text>

      {/* SALDO */}
      <View className="bg-[#1B1B1B] rounded-2xl p-5 border border-[#E7CA66]/20 mb-4">
        <Text className="text-gray-400">Total Saldo</Text>

        <View className="flex-row justify-between items-center mt-1">
          <Text className="text-[#E7CA66] text-3xl font-bold">
            {showBalance ? toRupiah(balance) : "•••••••"}
          </Text>

          <TouchableOpacity onPress={() => setShowBalance(!showBalance)}>
            {showBalance ? (
              <EyeSlashIcon color="#E7CA66" size={26} />
            ) : (
              <EyeIcon color="#E7CA66" size={26} />
            )}
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          onPress={() => setWithdrawModal(true)}
          className="bg-[#E7CA66] p-3 rounded-xl items-center mt-5"
        >
          <Text className="text-black font-bold">Cairkan Dana</Text>
        </TouchableOpacity>
      </View>

      {/* FILTER */}
      <TouchableOpacity
        className="flex-row items-center mb-4"
        onPress={() => setOpenFilter(!openFilter)}
      >
        <FunnelIcon color="#E7CA66" size={20} />
        <Text className="text-[#E7CA66] ml-2">Filter Transaksi</Text>
      </TouchableOpacity>

      {openFilter && (
        <View className="bg-[#1B1B1B] p-4 rounded-xl border border-[#E7CA66]/20 mb-4">
          <View className="flex-row mb-4">
            {["all", "in", "out"].map((x) => (
              <TouchableOpacity
                key={x}
                onPress={() => setFilter(x)}
                className={`px-4 py-2 rounded-xl mr-2 ${
                  filter === x ? "bg-[#E7CA66]" : "bg-[#2b2b2b]"
                }`}
              >
                <Text
                  className={`${
                    filter === x ? "text-black" : "text-gray-300"
                  } font-semibold`}
                >
                  {x === "all" ? "Semua" : x === "in" ? "Masuk" : "Keluar"}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* DATE RANGE */}
          <TouchableOpacity
            onPress={() => setDateSelect("start")}
            className="bg-black/40 p-3 rounded-xl border border-[#E7CA66]/30 mb-3"
          >
            <Text className="text-gray-200">
              {startDate ? formatTanggal(startDate) : "Tanggal mulai"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setDateSelect("end")}
            className="bg-black/40 p-3 rounded-xl border border-[#E7CA66]/30"
          >
            <Text className="text-gray-200">
              {endDate ? formatTanggal(endDate) : "Tanggal selesai"}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* HISTORY */}
      <Text className="text-[#E7CA66] mb-2 font-semibold">Riwayat</Text>

      <ScrollView className="flex-1">
        {filtered.length === 0 && (
          <Text className="text-gray-500 text-center mt-5">Tidak ada transaksi.</Text>
        )}

        {filtered.map((h) => (
          <View
            key={h.id}
            className="bg-[#1B1B1B] p-4 rounded-xl border border-[#E7CA66]/20 mb-3"
          >
            <View className="flex-row justify-between">
              <Text className="text-gray-300">
                {h.type === "in" ? "Pendapatan Masuk" : "Penarikan Dana"}
              </Text>
              <Text
                className={`font-bold ${
                  h.type === "in" ? "text-green-400" : "text-red-400"
                }`}
              >
                {h.type === "in" ? "+" : "-"} {toRupiah(h.amount)}
              </Text>
            </View>
            <Text className="text-gray-500 text-xs mt-1">
              {formatTanggal(h.time)}
            </Text>
          </View>
        ))}
      </ScrollView>

      {/* ===================================================== */}
      {/* WITHDRAW MODAL */}
      {/* ===================================================== */}
      <Modal visible={withdrawModal} transparent animationType="fade">
        <View className="flex-1 bg-black/70 justify-center items-center px-6">
          <View className="bg-[#1B1B1B] w-full p-6 rounded-2xl border border-[#E7CA66]/30 max-h-[80%]">
            <Text className="text-center text-[#E7CA66] text-xl font-bold mb-6">
              Cairkan Dana
            </Text>

            <TextInput
              placeholder="Nominal"
              placeholderTextColor="#777"
              editable={!all}
              keyboardType="numeric"
              value={amount}
              onChangeText={setAmount}
              className={`bg-black/30 border border-[#E7CA66]/20 p-3 rounded-xl text-gray-200 ${
                all && "opacity-40"
              }`}
            />

            <TouchableOpacity
              onPress={() => {
                const next = !all;
                setAll(next);
                if (next) setAmount(balance.toString());
              }}
              className="flex-row items-center mt-4"
            >
              {all ? (
                <CheckCircleIcon color="#E7CA66" size={24} />
              ) : (
                <View className="w-6 h-6 rounded-full border border-[#E7CA66]/40" />
              )}
              <Text className="text-[#E7CA66] ml-3">
                Cairkan Semua ({toRupiah(balance)})
              </Text>
            </TouchableOpacity>

            <View className="flex-row gap-3 mt-6">
              <TouchableOpacity
                onPress={() => setWithdrawModal(false)}
                className="flex-1 p-3 bg-black rounded-xl border border-[#E7CA66]/40"
              >
                <Text className="text-center text-[#E7CA66]">Batal</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={proceed}
                className="flex-1 p-3 bg-[#E7CA66] rounded-xl"
              >
                <Text className="text-center text-black font-bold">Lanjut</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ===================================================== */}
      {/* PIN MODAL */}
      {/* ===================================================== */}
      <Modal visible={pinModal} transparent animationType="fade">
        <View className="flex-1 bg-black/70 justify-center items-center px-10">
          <View className="bg-[#1B1B1B] w-full p-8 rounded-2xl border border-[#E7CA66]/30 max-h-[85%]">
            <Text className="text-center text-[#E7CA66] text-xl font-bold mb-6">
              Masukkan PIN
            </Text>

            <PinDots pin={pin} />

            <View className="mt-4">
              {[
                ["1", "2", "3"],
                ["4", "5", "6"],
                ["7", "8", "9"],
                ["0", "del"],
              ].map((row) => (
                <View key={row[0]} className="flex-row justify-center mb-4">
                  {row.map((x) => (
                    <TouchableOpacity
                      key={x}
                      onPress={() => handlePIN(x)}
                      className="w-16 h-16 mx-2 rounded-full bg-[#2E2E2E] justify-center items-center"
                    >
                      <Text className="text-[#E7CA66] text-2xl font-bold">
                        {x === "del" ? "⌫" : x}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              ))}
            </View>

            <TouchableOpacity
              onPress={submitPin}
              className="bg-[#E7CA66] py-3 rounded-xl"
            >
              <Text className="text-center text-black font-bold">
                Konfirmasi
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => {
                setPin("");
                setPinModal(false);
              }}
              className="py-3 mt-3 rounded-xl border border-[#E7CA66]/40"
            >
              <Text className="text-center text-[#E7CA66]">Batal</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ===================================================== */}
      {/* DATE PICKER */}
      {/* ===================================================== */}
      <WheelPicker
        visible={dateSelect !== null}
        onClose={() => setDateSelect(null)}
        onConfirm={(iso) => {
          dateSelect === "start" ? setStartDate(iso) : setEndDate(iso);
          setDateSelect(null);
        }}
      />
    </LinearGradient>
  );
}
