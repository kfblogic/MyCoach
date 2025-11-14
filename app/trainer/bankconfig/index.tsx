// BankConfigAllBanks.tsx
import React, { JSX, useEffect, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  Modal,
  Alert,
  ScrollView,
  FlatList,
  Platform,
  KeyboardAvoidingView,
  Image,
  StatusBar,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  BanknotesIcon,
  CheckCircleIcon,
  XMarkIcon,
  MagnifyingGlassIcon,
} from "react-native-heroicons/outline";
import HeaderActions from "my-coach/components/ui/BackChatHeader";
import { router } from "expo-router";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";

/**
 * Final single-file component
 * - Tailwind classes (NativeWind) used for layout & text
 * - LinearGradient left as regular component (per request)
 * - Generic PNG bank logo used for all banks (non-SVG)
 */

/* -------------------------
   Constants & helpers
   ------------------------- */
const STORAGE_KEY = "trainer_bank_info_all";
const nowISO = () => new Date().toISOString();
const isNumeric = (s: string) => /^\d+$/.test(s);

// Generic bank logo (PNG)
const GENERIC_BANK_LOGO = "https://i.ibb.co/CP0y0pJ/bank-icon.png";

/* -------------------------
   Banks (codes + names)
   ------------------------- */
export const BANKS = [
  { code: "BCA", name: "Bank Central Asia (BCA)" },
  { code: "BRI", name: "Bank Rakyat Indonesia (BRI)" },
  { code: "BNI", name: "Bank Negara Indonesia (BNI)" },
  { code: "MANDIRI", name: "Bank Mandiri" },
  { code: "BTN", name: "Bank Tabungan Negara (BTN)" },
  { code: "CIMB", name: "CIMB Niaga" },
  { code: "PERMATA", name: "Bank Permata" },
  { code: "DANAMON", name: "Bank Danamon" },
  { code: "MAYBANK", name: "Maybank Indonesia" },
  { code: "MEGA", name: "Bank Mega" },
  { code: "BSI", name: "Bank Syariah Indonesia (BSI)" },
  { code: "OCBCNISP", name: "OCBC NISP" },
  { code: "JAGO", name: "Bank Jago" },
  { code: "BTPN", name: "Bank BTPN" },
  { code: "SINARMAS", name: "Bank Sinarmas" },
  { code: "PANIN", name: "Bank Panin" },
  { code: "CITI", name: "Citibank Indonesia" },
  { code: "STANDARD", name: "Standard Chartered" },
  { code: "MNC", name: "Bank MNC" },
  { code: "NEO", name: "Bank Neo Commerce" },
  { code: "BPD", name: "Bank Daerah" },
  { code: "EXTRA", name: "Other Bank" },
];

/* -------------------------
   Component
   ------------------------- */
export default function BankConfigAllBanks(): JSX.Element {
  // form
  const [selectedBank, setSelectedBank] = useState<any | null>(null);
  const [accountName, setAccountName] = useState<string>("");
  const [accountNumber, setAccountNumber] = useState<string>("");

  // UI / lists
  const [showBankModal, setShowBankModal] = useState<boolean>(false);
  const [search, setSearch] = useState<string>("");
  const [filteredBanks, setFilteredBanks] = useState(BANKS);

  // saved info
  const [saved, setSaved] = useState<any | null>(null);

  // PIN
  const [pinModal, setPinModal] = useState<boolean>(false);
  const [pinDigits, setPinDigits] = useState<string[]>(["", "", "", "", "", ""]);

  /* load saved on mount */
  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          setSaved(parsed);
        }
      } catch (e) {
        console.warn("Error loading saved bank:", e);
      }
    })();
  }, []);

  /* search filter */
  useEffect(() => {
    const q = search.trim().toLowerCase();
    if (!q) {
      setFilteredBanks(BANKS);
      return;
    }
    setFilteredBanks(
      BANKS.filter(
        (b) =>
          b.name.toLowerCase().includes(q) || b.code.toLowerCase().includes(q)
      )
    );
  }, [search]);

  /* Save flow -> open PIN modal */
  const onSave = () => {
    if (!selectedBank) {
      Alert.alert("Error", "Please select a bank first.");
      return;
    }
    if (!accountName.trim()) {
      Alert.alert("Error", "Account holder name is required.");
      return;
    }
    if (!isNumeric(accountNumber) || accountNumber.length < 6) {
      Alert.alert("Error", "Please enter a valid account number (min 6 digits).");
      return;
    }
    setPinModal(true);
  };

  /* PIN keypad logic */
  const pressPin = (digit: string) => {
    setPinDigits((prev) => {
      const arr = [...prev];
      if (digit === "del") {
        // clear last filled
        const lastIdx = arr.map((d, i) => (d ? i : -1)).filter((i) => i !== -1).pop();
        if (lastIdx !== undefined && lastIdx !== -1) arr[lastIdx] = "";
        return arr;
      }
      const next = arr.indexOf("");
      if (next !== -1) arr[next] = digit;
      return arr;
    });
  };

  const pinValue = pinDigits.join("");

  const confirmPin = async () => {
    if (pinValue.length < 6) {
      Alert.alert("Incomplete PIN", "Please enter 6 digits.");
      return;
    }
    // Dummy PIN check - replace with secure verification in production
    if (pinValue !== "123456") {
      Alert.alert("Wrong PIN", "The PIN you entered is incorrect.");
      setPinDigits(["", "", "", "", "", ""]);
      return;
    }

    const payload = {
      bank: selectedBank,
      accountName: accountName.trim(),
      accountNumber: accountNumber.trim(),
      logo: GENERIC_BANK_LOGO,
      savedAt: nowISO(),
    };

    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      setSaved(payload);
      setPinDigits(["", "", "", "", "", ""]);
      setPinModal(false);
      Alert.alert("Success", "Bank information saved.");
    } catch (e) {
      console.warn("Save error:", e);
      Alert.alert("Error", "Failed to save bank information.");
    }
  };

  const removeSaved = async () => {
    Alert.alert("Remove", "Are you sure you want to remove the saved bank?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          await AsyncStorage.removeItem(STORAGE_KEY);
          setSaved(null);
          setSelectedBank(null);
          setAccountName("");
          setAccountNumber("");
        },
      },
    ]);
  };

  /* Bank row item */
  const BankRow = ({ bank }: { bank: any }) => (
    <TouchableOpacity
      onPress={() => {
        setSelectedBank(bank);
        setShowBankModal(false);
      }}
      className="flex-row items-center p-3 rounded-xl mb-2 bg-[#232323] border border-[#E7CA66]/10"
      activeOpacity={0.8}
    >
      <View className="w-12 h-12 rounded-lg bg-[#101010] items-center justify-center mr-3">
        {/* generic logo inside circle */}
        <Image
          source={{ uri: GENERIC_BANK_LOGO }}
          className="w-9 h-9"
          resizeMode="contain"
        />
      </View>

      <View className="flex-1">
        <Text className="text-gray-200">{bank.name}</Text>
        <Text className="text-gray-400 text-xs">{bank.code}</Text>
      </View>

      {selectedBank?.code === bank.code && (
        <CheckCircleIcon size={20} color="#E7CA66" />
      )}
    </TouchableOpacity>
  );

  return (
    <LinearGradient
      colors={["#000000", "#0D0D0D", "#1A1A1A"]}
      className="flex-1"
      style={{
        paddingTop: Platform.OS === "android" ? StatusBar.currentHeight ?? 28 : 40,
        flex: 1
      }}
    >
      {/* HeaderActions (Back + Title + Chat) */}
      <HeaderActions
        backTo="/trainer/profile"
        showChatDot={true}
        onPressChat={() => router.push("/trainer/message/TrainerChatList")}
      />

      <Text className="text-[#E7CA66] text-2xl font-bold text-center mt-8 mb-8">
        Configure Bank
      </Text>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        className="flex-1"
      >
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: wp(4), paddingBottom: hp(6) }}
          showsVerticalScrollIndicator={false}
        >
          {/* Saved card */}
          <View className="bg-[#1B1B1B] p-4 rounded-2xl border border-[#E7CA66]/20 mb-4">
            {saved ? (
              <>
                <Text className="text-gray-300 font-semibold mb-2">Saved Bank</Text>
                <View className="flex-row items-center">
                  <View className="w-14 h-14 rounded-lg bg-[#101010] items-center justify-center mr-3">
                    <Image
                      source={{ uri: saved.logo ?? GENERIC_BANK_LOGO }}
                      className="w-10 h-10"
                      resizeMode="contain"
                    />
                  </View>

                  <View className="flex-1">
                    <Text className="text-[#E7CA66] text-base font-bold">{saved.bank.name}</Text>
                    <Text className="text-gray-200 mt-1">{saved.accountNumber}</Text>
                    <Text className="text-gray-400 text-xs">a.n {saved.accountName}</Text>
                  </View>

                  <TouchableOpacity onPress={removeSaved} className="pl-3">
                    <Text className="text-[#E7CA66]">Remove</Text>
                  </TouchableOpacity>
                </View>
              </>
            ) : (
              <Text className="text-gray-400 text-center">No saved bank yet.</Text>
            )}
          </View>

          {/* Select bank */}
          <Text className="text-gray-300 mb-2 font-semibold">Select Bank</Text>

          <TouchableOpacity
            onPress={() => setShowBankModal(true)}
            className="bg-[#1B1B1B] p-3 rounded-xl border border-[#E7CA66]/20 mb-4 flex-row items-center justify-between"
            activeOpacity={0.8}
          >
            <View>
              <Text className="text-gray-200">
                {selectedBank ? selectedBank.name : "Choose a bank"}
              </Text>
            </View>
            <XMarkIcon color="#E7CA66" size={20} />
          </TouchableOpacity>

          {/* Account holder name */}
          <Text className="text-gray-300 mb-2 font-semibold">Account Holder Name</Text>
          <TextInput
            placeholder="Name as on account"
            placeholderTextColor="#777"
            value={accountName}
            onChangeText={setAccountName}
            className="bg-[#1B1B1B] p-3 rounded-xl border border-[#E7CA66]/20 text-gray-200 mb-4"
          />

          {/* Account number */}
          <Text className="text-gray-300 mb-2 font-semibold">Account Number</Text>
          <TextInput
            placeholder="Enter account number"
            placeholderTextColor="#777"
            keyboardType="numeric"
            value={accountNumber}
            onChangeText={(v) => setAccountNumber(v.replace(/[^0-9]/g, ""))}
            className="bg-[#1B1B1B] p-3 rounded-xl border border-[#E7CA66]/20 text-gray-200 mb-6"
          />

          <TouchableOpacity
            onPress={onSave}
            className="bg-[#E7CA66] py-3 rounded-xl mb-4"
            activeOpacity={0.9}
          >
            <Text className="text-black font-bold text-center">Save Bank Account</Text>
          </TouchableOpacity>

          <Text className="text-gray-400 text-sm">
            Saved bank information will be used for fund disbursements. You will be asked to enter your PIN to confirm.
          </Text>
        </ScrollView>

        {/* Bank selection modal */}
        <Modal visible={showBankModal} transparent animationType="slide">
          <View className="flex-1 bg-black/70 justify-end">
            <View className="bg-[#1B1B1B] p-4 rounded-t-3xl border border-[#E7CA66]/20 max-h-[80%]">
              <View className="flex-row justify-between items-center mb-3">
                <Text className="text-[#E7CA66] font-bold text-lg">Choose Bank</Text>
                <TouchableOpacity onPress={() => setShowBankModal(false)}>
                  <XMarkIcon color="#E7CA66" size={22} />
                </TouchableOpacity>
              </View>

              {/* Search */}
              <View className="flex-row items-center bg-[#111] p-2 rounded-xl border border-[#E7CA66]/10 mb-3">
                <MagnifyingGlassIcon color="#E7CA66" size={18} />
                <TextInput
                  value={search}
                  onChangeText={setSearch}
                  placeholder="Search bank..."
                  placeholderTextColor="#888"
                  className="ml-2 flex-1 text-gray-200"
                />
              </View>

              <FlatList
                data={filteredBanks}
                keyExtractor={(i) => i.code}
                renderItem={({ item }) => <BankRow bank={item} />}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: hp(2) }}
              />
            </View>
          </View>
        </Modal>

        {/* PIN modal */}
        <Modal visible={pinModal} transparent animationType="fade">
          <View className="flex-1 bg-black/70 justify-center items-center px-6">
            <View className="bg-[#1B1B1B] w-full p-5 rounded-2xl border border-[#E7CA66]/20">
              <Text className="text-[#E7CA66] font-bold text-center text-lg mb-2">Enter PIN</Text>
              <Text className="text-gray-400 text-center mb-4">Enter your 6-digit PIN to confirm saving bank info.</Text>

              {/* PIN dots */}
              <View className="flex-row justify-center mb-4">
                {pinDigits.map((d, i) => (
                  <View
                    key={i}
                    className={`w-3 h-3 mx-2 rounded-full ${d ? "bg-[#E7CA66]" : "bg-[#2f2f2f]"}`}
                  />
                ))}
              </View>

              {/* Keypad */}
              <View className="mb-3">
                {[
                  ["1", "2", "3"],
                  ["4", "5", "6"],
                  ["7", "8", "9"],
                  ["del", "0", "ok"],
                ].map((row, ri) => (
                  <View key={ri} className="flex-row justify-center mb-3">
                    {row.map((k) => (
                      <TouchableOpacity
                        key={k}
                        onPress={() => {
                          if (k === "ok") return confirmPin();
                          pressPin(k);
                        }}
                        className={`w-16 h-16 mx-2 rounded-full ${k === "ok" ? "bg-[#E7CA66]" : "bg-[#2E2E2E]"} justify-center items-center`}
                        activeOpacity={0.85}
                      >
                        <Text className={`text-2xl ${k === "ok" ? "text-black font-bold" : "text-[#E7CA66]"}`}>
                          {k === "del" ? "⌫" : k === "ok" ? "✓" : k}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                ))}
              </View>

              <TouchableOpacity
                onPress={() => { setPinDigits(["", "", "", "", "", ""]); setPinModal(false); }}
                className="py-3 rounded-xl border border-[#E7CA66]/20"
              >
                <Text className="text-center text-[#E7CA66]">Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}
