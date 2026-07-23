// trainer/bankconfig/index.tsx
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
  RefreshControl,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  CheckCircleIcon,
  XMarkIcon,
  MagnifyingGlassIcon,
} from "react-native-heroicons/outline";
import HeaderActions from "@ui/BackChatHeader";
import { router } from "expo-router";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import { supabase } from "@lib/supabase";
import { useTrainerBankConfigRealtime } from "@hooks/trainer/useTrainerBankConfigRealtime";
import { useTheme } from "@hooks/useTheme";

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

const GENERIC_BANK_URL =
  "https://udarzatkwekcxrzekbkn.supabase.co/storage/v1/object/public/bank-logo";
export const BANKS = [
  { code: "BCA", name: "Bank Central Asia (BCA)", image: `${GENERIC_BANK_URL}/BCA.png` },
  { code: "Blu BCA", name: "Blu BCA", image: `${GENERIC_BANK_URL}/Blu-BCA.png` },
  { code: "BRI", name: "Bank Rakyat Indonesia (BRI)", image: `${GENERIC_BANK_URL}/BRI.png` },
  { code: "BNI", name: "Bank Negara Indonesia (BNI)", image: `${GENERIC_BANK_URL}/BNI.png` },
  { code: "MANDIRI", name: "Bank Mandiri", image: `${GENERIC_BANK_URL}/Mandiri.png` },
  { code: "BTPN", name: "BTPN", image: `${GENERIC_BANK_URL}/BTPN.png` },
  { code: "BTPN Syariah", name: "BTPN Syariah", image: `${GENERIC_BANK_URL}/BTPNSyariah.png` },
  { code: "CIMB", name: "CIMB Niaga", image: `${GENERIC_BANK_URL}/CIMB-Niaga.png` },
  { code: "CIMB Syariah", name: "CIMB Niaga Syariah", image: `${GENERIC_BANK_URL}/CIMB-Niaga.png` },
  { code: "MAYBANK", name: "Maybank Indonesia", image: `${GENERIC_BANK_URL}/Maybank.png` },
  { code: "MEGA", name: "Bank Mega", image: `${GENERIC_BANK_URL}/Mega.png` },
  { code: "BSI", name: "Bank Syariah Indonesia (BSI)", image: `${GENERIC_BANK_URL}/BSI.png` },
  { code: "JAGO", name: "Bank Jago", image: `${GENERIC_BANK_URL}/Jago.png` },
  { code: "SeaBank", name: "Bank SeaBank", image: `${GENERIC_BANK_URL}/SeaBank.png` },
  { code: "Bank Jakarta", name: "Bank Jakarta", image: `${GENERIC_BANK_URL}/JakOne.png` },
  { code: "Bank ALLO", name: "Bank ALLO", image: `${GENERIC_BANK_URL}/ALLO.png` },
  { code: "MayBank", name: "MayBank", image: `${GENERIC_BANK_URL}/Maybank.png` },
];

/* -------------------------
   Component
   ------------------------- */
export default function BankConfigAllBanks(): JSX.Element {
  const { theme, colors } = useTheme();
  const isLight = theme === "light";
  const textClass = isLight ? "text-[#0a0a0a]" : "text-gray-200";
  const subtextClass = isLight ? "text-gray-600" : "text-gray-400";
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

  // PIN modal untuk konfirmasi simpan bank
  const [pinModal, setPinModal] = useState<boolean>(false);
  const [pinDigits, setPinDigits] = useState<string[]>(["", "", "", "", "", ""]);

  // status PIN di server
  const [hasPin, setHasPin] = useState<boolean | null>(null);
  const [hasPinLoading, setHasPinLoading] = useState<boolean>(true);

  const { config, loading, reload } = useTrainerBankConfigRealtime();
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await reload?.();
    } finally {
      setRefreshing(false);
    }
  };

  // ========= CEK PIN DI SERVER =========
  useEffect(() => {
    (async () => {
      try {
        const { data, error } = await supabase.rpc("trainer_has_pin");
        if (error) {
          logErrorToServer({
            error: error,
            tag: "BankConfig:trainer_has_pin"
          })
          setHasPin(false);
        } else {
          setHasPin(!!data);
        }
      } catch (e) {
        logErrorToServer({
          error: e,
          tag: "BankConfig:trainer_has_pin(catch)"
        })
        setHasPin(false);
      } finally {
        setHasPinLoading(false);
      }
    })();
  }, []);

  // Sinkron dari konfigurasi DB
  useEffect(() => {
    if (config) {
      setSaved({
        bank: {
          code: config.bank_code,
          name: config.bank_name,
        },
        accountName: config.account_holder,
        accountNumber: config.account_number,
        logo: BANKS.filter((res) => res.code === 'BCA').pop()?.image,
        savedAt: config.updated_at || config.created_at,
      });
      setSelectedBank({
        code: config.bank_code,
        name: config.bank_name,
        image: `${GENERIC_BANK_URL}/${config.bank_code}.png`,
      });
      setAccountName(config.account_holder);
      setAccountNumber(config.account_number);
    } else {
      setSaved(null);
    }
  }, [config]);

  /* (Opsional) load dari AsyncStorage lama — boleh dihapus kalau sudah full pakai DB */
  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw && !config) {
          const parsed = JSON.parse(raw);
          setSaved(parsed);
        }
      } catch (e) {
        console.warn("Error loading saved bank:", e);
      }
    })();
  }, [config]);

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

  /* Save flow -> cek PIN dulu -> kalau ok, baru buka PIN modal */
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

    if (hasPinLoading) {
      Alert.alert("Sebentar", "Sedang mengecek status PIN, coba lagi sebentar.");
      return;
    }

    // BELUM PUNYA PIN -> suruh set PIN dulu
    if (hasPin === false) {
      Alert.alert(
        "Set PIN terlebih dahulu",
        "Untuk menyimpan rekening bank, kamu perlu mengatur PIN keamanan terlebih dahulu di menu Privacy > PIN.",
        [
          { text: "Nanti", style: "cancel" },
          {
            text: "Pergi ke Set PIN",
            onPress: () => router.push("/trainer/profile/privacy/pin"),
          },
        ]
      );
      return;
    }

    // Sudah punya PIN -> lanjut buka modal PIN
    setPinModal(true);
  };

  /* PIN keypad logic */
  const pressPin = (digit: string) => {
    setPinDigits((prev) => {
      const arr = [...prev];
      if (digit === "del") {
        const lastIdx = arr
          .map((d, i) => (d ? i : -1))
          .filter((i) => i !== -1)
          .pop();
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

    try {
      // 1) verify PIN di DB
      const { data: ok, error: pinErr } = await supabase.rpc(
        "trainer_verify_pin",
        { p_pin: pinValue }
      );

      if (pinErr) {
        logErrorToServer({
          error: pinErr,
          tag: "BankConfig:trainer_verify_pin"
        })
        Alert.alert("Error", "Gagal memverifikasi PIN.");
        return;
      }

      if (!ok) {
        Alert.alert("Wrong PIN", "The PIN you entered is incorrect.");
        setPinDigits(["", "", "", "", "", ""]);
        return;
      }

      // 2) ambil user / trainer id
      const {
        data: { user },
        error: userErr,
      } = await supabase.auth.getUser();

      if (userErr || !user) {
        Alert.alert("Error", "Tidak bisa menemukan data trainer.");
        return;
      }

      const payloadDb = {
        trainer_id: user.id,
        bank_code: selectedBank.code,
        bank_name: selectedBank.name,
        account_number: accountNumber.trim(),
        account_holder: accountName.trim(),
      };

      const { error: upsertErr } = await supabase
        .from("trainer_bank_accounts")
        .upsert(payloadDb, { onConflict: "trainer_id" });

      if (upsertErr) {
        logErrorToServer({
          error: upsertErr,
          tag: "BankConfigAllBanks:confirmPin(savebank)"
        })
        Alert.alert("Error", "Failed to save bank information.");
        return;
      }

      // sukses
      setPinDigits(["", "", "", "", "", ""]);
      setPinModal(false);

      Alert.alert("Success", "Bank information saved.");
      reload();
    } catch (e) {
      console.warn("Save bank with PIN error:", e);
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
          const {
            data: { user },
          } = await supabase.auth.getUser();
          if (!user) return;

          await supabase
            .from("trainer_bank_accounts")
            .delete()
            .eq("trainer_id", user.id);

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
      className="flex-row items-center p-3 rounded-xl mb-2 border"
      style={{ backgroundColor: colors.surface, borderColor: colors.border }}
      activeOpacity={0.8}
    >
      <View className="w-12 h-12 rounded-lg items-center justify-center mr-3" style={{ backgroundColor: colors.surfaceMuted }}>
        <Image
          source={{ uri: bank.image }}
          className="w-9 h-9"
          resizeMode="contain"
        />
      </View>

      <View className="flex-1">
        <Text className={textClass}>{bank.name}</Text>
        <Text className={`${subtextClass} text-xs`}>{bank.code}</Text>
      </View>

      {selectedBank?.code === bank.code && (
        <CheckCircleIcon size={20} color="#E7CA66" />
      )}
    </TouchableOpacity>
  );

  return (
    <LinearGradient
      colors={colors.gradient}
      className="flex-1"
      style={{
        paddingTop: Platform.OS === "android" ? StatusBar.currentHeight ?? 28 : 40,
        flex: 1,
      }}
    >
      {/* HeaderActions (Back + Title + Chat) */}
      <HeaderActions
        backTo="/trainer/profile"
        showChatDot={true}
        onPressChat={() => router.push("/trainer/message/TrainerChatList")}
      />

      <Text className="text-[#E7CA66] text-2xl font-bold text-center mt-8 mb-4">
        Saved Bank Account
      </Text>

      {/* Banner info PIN */}
      {hasPinLoading ? (
        <Text className={`${subtextClass} text-center mb-2 text-xs`}>
          Mengecek status PIN...
        </Text>
      ) : hasPin === false ? (
        <View className="mx-4 mb-4 bg-[#2a1b0a] border border-[#E7CA66]/40 rounded-2xl px-4 py-3">
          <Text className="text-[#E7CA66] text-sm font-semibold">
            PIN belum disetel
          </Text>
          <Text className={`${isLight ? "text-amber-900" : "text-gray-300"} text-xs mt-1`}>
            Untuk keamanan, kamu perlu membuat PIN terlebih dahulu sebelum
            menyimpan rekening bank. Buka menu{" "}
            <Text className="font-semibold">Profile → Privacy → PIN</Text>.
          </Text>
        </View>
      ) : null}

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        className="flex-1"
      >
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: wp(4), paddingBottom: hp(6) }}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor="#E7CA66" colors={["#E7CA66"]} />}
        >
          {/* Saved card */}
          <View className="p-4 rounded-2xl border mb-4" style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
            {saved ? (
              <>
                <Text className={`${textClass} font-semibold mb-2`}>
                  Saved Bank
                </Text>
                <View className="flex-row items-center">
                  <View className="w-14 h-14 rounded-lg items-center justify-center mr-3" style={{ backgroundColor: colors.surfaceMuted }}>
                    <Image
                      source={{ uri: saved.logo ?? GENERIC_BANK_LOGO }}
                      className="w-10 h-10"
                      resizeMode="contain"
                    />
                  </View>

                  <View className="flex-1">
                    <Text className="text-[#E7CA66] text-base font-bold">
                      {saved.bank.name}
                    </Text>
                    <Text className={`${textClass} mt-1`}>
                      {saved.accountNumber}
                    </Text>
                    <Text className={`${subtextClass} text-xs`}>
                      a.n {saved.accountName}
                    </Text>
                  </View>

                  <TouchableOpacity onPress={removeSaved} className="pl-3">
                    <Text className="text-[#E7CA66]">Remove</Text>
                  </TouchableOpacity>
                </View>
              </>
            ) : (
              <Text className={`${subtextClass} text-center`}>
                No saved bank yet.
              </Text>
            )}
          </View>

          {/* Select bank */}
          <Text className={`${textClass} mb-2 font-semibold`}>Select Bank</Text>

          <TouchableOpacity
            onPress={() => setShowBankModal(true)}
            className="p-3 rounded-xl border mb-4 flex-row items-center justify-between"
            style={{ backgroundColor: colors.input, borderColor: colors.border }}
            activeOpacity={0.8}
          >
            <View>
              <Text className={textClass}>
                {selectedBank ? selectedBank.name : "Choose a bank"}
              </Text>
            </View>
            <XMarkIcon color="#E7CA66" size={20} />
          </TouchableOpacity>

          {/* Account holder name */}
          <Text className={`${textClass} mb-2 font-semibold`}>
            Account Holder Name
          </Text>
          <TextInput
            placeholder="Name as on account"
            placeholderTextColor={colors.placeholder}
            value={accountName}
            onChangeText={setAccountName}
            className="p-3 rounded-xl border mb-4"
            style={{ backgroundColor: colors.input, borderColor: colors.border, color: colors.text }}
          />

          {/* Account number */}
          <Text className={`${textClass} mb-2 font-semibold`}>
            Account Number
          </Text>
          <TextInput
            placeholder="Enter account number"
            placeholderTextColor={colors.placeholder}
            keyboardType="numeric"
            value={accountNumber}
            onChangeText={(v) => setAccountNumber(v.replace(/[^0-9]/g, ""))}
            className="p-3 rounded-xl border mb-6"
            style={{ backgroundColor: colors.input, borderColor: colors.border, color: colors.text }}
          />

          <TouchableOpacity
            onPress={onSave}
            className="bg-[#E7CA66] py-3 rounded-xl mb-4"
            activeOpacity={0.9}
          >
            <Text className="text-black font-bold text-center">
              Save Bank Account
            </Text>
          </TouchableOpacity>

          <Text className={`${subtextClass} text-sm`}>
            Saved bank information will be used for fund disbursements. You will
            be asked to enter your PIN to confirm.
          </Text>
        </ScrollView>

        {/* Bank selection modal */}
        <Modal visible={showBankModal} transparent animationType="slide">
          <View className="flex-1 bg-black/70 justify-end">
            <View className="p-4 rounded-t-3xl border max-h-[80%]" style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
              <View className="flex-row justify-between items-center mb-3">
                <Text className="text-[#E7CA66] font-bold text-lg">
                  Choose Bank
                </Text>
                <TouchableOpacity onPress={() => setShowBankModal(false)}>
                  <XMarkIcon color="#E7CA66" size={22} />
                </TouchableOpacity>
              </View>

              {/* Search */}
              <View className="flex-row items-center p-2 rounded-xl border mb-3" style={{ backgroundColor: colors.input, borderColor: colors.border }}>
                <MagnifyingGlassIcon color="#E7CA66" size={18} />
                <TextInput
                  value={search}
                  onChangeText={setSearch}
                  placeholder="Search bank..."
                  placeholderTextColor={colors.placeholder}
                  className="ml-2 flex-1"
                  style={{ color: colors.text }}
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
            <View className="w-full p-5 rounded-2xl border" style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
              <Text className="text-[#E7CA66] font-bold text-center text-lg mb-2">
                Enter PIN
              </Text>
              <Text className={`${subtextClass} text-center mb-4`}>
                Enter your 6-digit PIN to confirm saving bank info.
              </Text>

              {/* PIN dots */}
              <View className="flex-row justify-center mb-4">
                {pinDigits.map((d, i) => (
                  <View
                    key={i}
                    className={`w-3 h-3 mx-2 rounded-full ${d ? "bg-[#E7CA66]" : "bg-[#2f2f2f]"
                      }`}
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
                        className={`w-16 h-16 mx-2 rounded-full ${k === "ok" ? "bg-[#E7CA66]" : ""
                          } justify-center items-center`}
                        style={k === "ok" ? undefined : { backgroundColor: colors.surfaceMuted }}
                        activeOpacity={0.85}
                      >
                        <Text
                          className={`text-2xl ${k === "ok"
                            ? "text-black font-bold"
                            : "text-[#E7CA66]"
                            }`}
                        >
                          {k === "del" ? "⌫" : k === "ok" ? "✓" : k}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                ))}
              </View>

              <TouchableOpacity
                onPress={() => {
                  setPinDigits(["", "", "", "", "", ""]);
                  setPinModal(false);
                }}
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
