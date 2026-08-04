// trainer/bankconfig/index.tsx
// "Saved Bank Account" (Figma_Trainer/Profile) — list multi-akun + Add/Edit bottom-sheet.
import React, { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  Modal,
  ScrollView,
  Image,
  RefreshControl,
  ActivityIndicator,
} from "react-native";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { ChevronDownIcon, CheckCircleIcon } from "react-native-heroicons/outline";
import HeaderActions, { useHeaderContentTop } from "@ui/BackChatHeader";
import { showAppAlert } from "@components/ui/AppAlert";
import { logErrorToServer } from "@lib/errorLogger";
import { supabase } from "@lib/supabase";
import { useTrainerBankConfigRealtime, type TrainerBankConfig } from "@hooks/trainer/useTrainerBankConfigRealtime";
import { C, F } from "@components/auth/AuthTokens";
import { SearchIcon, AddIcon, TrashIconFigma as TrashIcon, CrossIcon } from "@lib/icons";
import PinBoxInput from "@ui/PinBoxInput";

const GENERIC_BANK_URL = "https://udarzatkwekcxrzekbkn.supabase.co/storage/v1/object/public/bank-logo";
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
];

const isNumeric = (s: string) => /^\d+$/.test(s);
const bankImage = (code?: string) => BANKS.find((b) => b.code === code)?.image;

type FormModalMode = { visible: boolean; editing: TrainerBankConfig | null };

export default function BankConfigScreen() {
  const headerTop = useHeaderContentTop();
  const insets = useSafeAreaInsets();
  const { accounts, loading, reload, create, update, remove } = useTrainerBankConfigRealtime();
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");

  const [hasPin, setHasPin] = useState<boolean | null>(null);
  useEffect(() => {
    (async () => {
      const { data, error } = await supabase.rpc("trainer_has_pin");
      if (error) {
        logErrorToServer({ error, tag: "BankConfig:trainer_has_pin" });
        setHasPin(false);
      } else {
        setHasPin(!!data);
      }
    })();
  }, []);

  const handleRefresh = async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return accounts;
    return accounts.filter((a) => a.bank_name.toLowerCase().includes(q) || a.bank_code.toLowerCase().includes(q));
  }, [accounts, search]);

  const [formModal, setFormModal] = useState<FormModalMode>({ visible: false, editing: null });
  const openAdd = () => {
    if (hasPin === false) {
      showAppAlert({
        type: "warning",
        title: "Set PIN terlebih dahulu",
        message: "Untuk menyimpan rekening bank, kamu perlu mengatur PIN keamanan terlebih dahulu.",
        actions: [
          { label: "Nanti", style: "cancel" },
          { label: "Pergi ke Set PIN", onPress: () => router.push("/trainer/profile/privacy/pin") },
        ],
      });
      return;
    }
    setFormModal({ visible: true, editing: null });
  };
  const openEdit = (acc: TrainerBankConfig) => setFormModal({ visible: true, editing: acc });
  const closeForm = () => setFormModal({ visible: false, editing: null });

  const handleDelete = (acc: TrainerBankConfig) => {
    showAppAlert({
      type: "warning",
      title: "Hapus Rekening",
      message: `Hapus rekening ${acc.bank_name} - ${acc.account_number}?`,
      actions: [
        { label: "Batal", style: "cancel" },
        {
          label: "Hapus",
          style: "destructive",
          onPress: async () => {
            try {
              await remove(acc.id);
            } catch (e) {
              logErrorToServer({ error: e, tag: "BankConfig:remove" });
              showAppAlert({ type: "error", title: "Gagal", message: "Tidak dapat menghapus rekening." });
            }
          },
        },
      ],
    });
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <HeaderActions backTo="/trainer/profile" hideChat forceDark />

      <View style={{ flex: 1, paddingHorizontal: wp(5), paddingTop: headerTop }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: hp(2) }}>
          <Text style={{ color: C.textPrimary, fontSize: wp(4.6) }}>Saved Bank Account</Text>
          <TouchableOpacity onPress={openAdd} style={{ backgroundColor: C.primary, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 9 }}>
            <Text style={{ color: C.bg, fontWeight: "700", fontSize: wp(3.4) }}>Add Account</Text>
          </TouchableOpacity>
        </View>

        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            marginBottom: hp(2),
            paddingHorizontal: wp(4),
            paddingVertical: hp(1.2),
            borderRadius: 16,
            backgroundColor: C.surface,
            borderWidth: 1,
            borderColor: C.border,
          }}
        >
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search Bank"
            placeholderTextColor={C.placeholder}
            style={{ flex: 1, marginRight: wp(2), color: C.textPrimary, fontSize: wp(3.5) }}
          />
          <SearchIcon size={18} color={C.textSecondary} />
        </View>

        {loading ? (
          <ActivityIndicator color={C.primary} />
        ) : (
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: hp(6) }}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={C.primary} colors={[C.primary]} />}
          >
            {filtered.length === 0 ? (
              <Text style={{ color: C.textMuted, textAlign: "center", marginTop: hp(4) }}>Belum ada rekening tersimpan.</Text>
            ) : (
              filtered.map((acc) => (
                <View key={acc.id} style={{ backgroundColor: C.surface, borderRadius: 16, padding: 14, marginBottom: 12 }}>
                  <Text style={{ color: C.textPrimary, fontWeight: "700", fontSize: wp(3.8) }}>{acc.bank_code}</Text>
                  <Text style={{ color: C.textSecondary, fontSize: wp(3.2), marginTop: 2 }}>
                    {acc.account_holder}  {acc.account_number}
                  </Text>
                  <View style={{ flexDirection: "row", justifyContent: "flex-end", alignItems: "center", gap: 14, marginTop: 10 }}>
                    <TouchableOpacity onPress={() => openEdit(acc)} style={{ borderWidth: 1, borderColor: C.primary, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 5 }}>
                      <Text style={{ color: C.primary, fontSize: 12, fontWeight: "600" }}>Edit</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => handleDelete(acc)}>
                      <TrashIcon size={16} color={C.error} />
                    </TouchableOpacity>
                  </View>
                </View>
              ))
            )}
          </ScrollView>
        )}
      </View>

      <BankFormModal
        visible={formModal.visible}
        editing={formModal.editing}
        onClose={closeForm}
        onCreate={create}
        onUpdate={update}
        insetsBottom={insets.bottom}
      />
    </View>
  );
}

function BankFormModal({
  visible,
  editing,
  onClose,
  onCreate,
  onUpdate,
  insetsBottom,
}: {
  visible: boolean;
  editing: TrainerBankConfig | null;
  onClose: () => void;
  onCreate: ReturnType<typeof useTrainerBankConfigRealtime>["create"];
  onUpdate: ReturnType<typeof useTrainerBankConfigRealtime>["update"];
  insetsBottom: number;
}) {
  const isEdit = !!editing;
  const [bankOpen, setBankOpen] = useState(false);
  const [bankCode, setBankCode] = useState<string | null>(null);
  const [accountName, setAccountName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [saving, setSaving] = useState(false);
  const [pinModal, setPinModal] = useState(false);
  const [pin, setPin] = useState("");

  useEffect(() => {
    if (!visible) return;
    setBankOpen(false);
    setPinModal(false);
    setPin("");
    if (editing) {
      setBankCode(editing.bank_code);
      setAccountName(editing.account_holder);
      setAccountNumber(editing.account_number);
    } else {
      setBankCode(null);
      setAccountName("");
      setAccountNumber("");
    }
  }, [visible, editing?.id]);

  const selectedBank = BANKS.find((b) => b.code === bankCode);

  const validate = () => {
    if (!bankCode) {
      showAppAlert({ type: "warning", title: "Lengkapi Data", message: "Pilih bank terlebih dahulu." });
      return false;
    }
    if (!accountName.trim()) {
      showAppAlert({ type: "warning", title: "Lengkapi Data", message: "Nama pemilik rekening wajib diisi." });
      return false;
    }
    if (!isNumeric(accountNumber) || accountNumber.length < 6) {
      showAppAlert({ type: "warning", title: "Nomor tidak valid", message: "Masukkan nomor rekening yang valid (min 6 digit)." });
      return false;
    }
    return true;
  };

  const handleSave = () => {
    if (!validate()) return;
    setPin("");
    setPinModal(true);
  };

  const confirmPin = async (pinOverride?: string) => {
    const p = pinOverride ?? pin;
    if (p.length < 6) return;
    try {
      const { data: ok, error: pinErr } = await supabase.rpc("trainer_verify_pin", { p_pin: p });
      if (pinErr) {
        logErrorToServer({ error: pinErr, tag: "BankConfig:trainer_verify_pin" });
        showAppAlert({ type: "error", title: "Error", message: "Gagal memverifikasi PIN." });
        return;
      }
      if (!ok) {
        showAppAlert({ type: "error", title: "PIN salah", message: "PIN yang kamu masukkan tidak sesuai." });
        setPin("");
        return;
      }

      setSaving(true);
      const bank = BANKS.find((b) => b.code === bankCode)!;
      const payload = { bank_code: bank.code, bank_name: bank.name, account_number: accountNumber.trim(), account_holder: accountName.trim() };
      if (isEdit && editing) {
        await onUpdate(editing.id, payload);
      } else {
        await onCreate(payload);
      }
      setPinModal(false);
      onClose();
      showAppAlert({ type: "success", title: "Berhasil", message: "Rekening bank tersimpan." });
    } catch (e) {
      logErrorToServer({ error: e, tag: "BankConfig:save" });
      showAppAlert({ type: "error", title: "Error", message: "Gagal menyimpan rekening." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
        <View style={{ flex: 1, justifyContent: "flex-end" }}>
          <View style={{ backgroundColor: C.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: wp(5), paddingBottom: insetsBottom + hp(2), maxHeight: "85%" }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: hp(2) }}>
              <Text style={{ color: C.textPrimary, fontSize: wp(4.6) }}>{isEdit ? "Edit Bank Account" : "Add Bank Account"}</Text>
              <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <CrossIcon size={16} color={C.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={{ color: C.textSecondary, fontSize: wp(3.3), marginBottom: 8 }}>Bank Name</Text>
              <TouchableOpacity
                onPress={() => setBankOpen((v) => !v)}
                style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: C.surfaceAlt, borderRadius: 12, padding: 14, marginBottom: bankOpen ? 6 : hp(2) }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  {selectedBank && <Image source={{ uri: selectedBank.image }} style={{ width: 20, height: 20 }} resizeMode="contain" />}
                  <Text style={{ color: selectedBank ? C.textPrimary : C.placeholder, fontSize: wp(3.6) }}>{selectedBank?.name ?? "Select Bank"}</Text>
                </View>
                <ChevronDownIcon size={16} color={C.textSecondary} />
              </TouchableOpacity>
              {bankOpen && (
                <ScrollView style={{ maxHeight: hp(24), marginBottom: hp(2) }} nestedScrollEnabled>
                  {BANKS.map((b) => (
                    <TouchableOpacity
                      key={b.code}
                      onPress={() => { setBankCode(b.code); setBankOpen(false); }}
                      style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: 12, marginBottom: 4, backgroundColor: bankCode === b.code ? C.primarySurface : C.surface }}
                    >
                      <Image source={{ uri: b.image }} style={{ width: 22, height: 22 }} resizeMode="contain" />
                      <Text style={{ color: C.textPrimary, fontSize: wp(3.4), flex: 1 }}>{b.name}</Text>
                      {bankCode === b.code && <CheckCircleIcon size={18} color={C.primary} />}
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              )}

              <Text style={{ color: C.textSecondary, fontSize: wp(3.3), marginBottom: 8 }}>Account Name</Text>
              <TextInput
                value={accountName}
                onChangeText={setAccountName}
                placeholderTextColor={C.placeholder}
                style={{ backgroundColor: C.surfaceAlt, borderRadius: 12, padding: 14, color: C.textPrimary, fontSize: wp(3.6), marginBottom: hp(2) }}
              />

              <Text style={{ color: C.textSecondary, fontSize: wp(3.3), marginBottom: 8 }}>Account Number</Text>
              <TextInput
                value={accountNumber}
                onChangeText={(v) => setAccountNumber(v.replace(/[^0-9]/g, ""))}
                keyboardType="numeric"
                placeholderTextColor={C.placeholder}
                style={{ backgroundColor: C.surfaceAlt, borderRadius: 12, padding: 14, color: C.textPrimary, fontSize: wp(3.6), marginBottom: hp(3) }}
              />
            </ScrollView>

            <View style={{ flexDirection: "row", gap: 10 }}>
              <TouchableOpacity onPress={onClose} style={{ flex: 1, borderWidth: 1, borderColor: C.primary, borderRadius: 12, paddingVertical: 14, alignItems: "center" }}>
                <Text style={{ color: C.primary, fontWeight: "700" }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleSave} disabled={saving} style={{ flex: 1, backgroundColor: C.primary, borderRadius: 12, paddingVertical: 14, alignItems: "center", opacity: saving ? 0.7 : 1 }}>
                <Text style={{ color: C.bg, fontWeight: "700" }}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={pinModal} transparent animationType="fade" onRequestClose={() => setPinModal(false)}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.75)", justifyContent: "center", paddingHorizontal: 24 }}>
          <View style={{ backgroundColor: C.surface, borderRadius: 20, padding: 20 }}>
            <Text style={{ color: C.primary, fontWeight: "700", textAlign: "center", fontSize: wp(4.2), marginBottom: 8 }}>Enter PIN</Text>
            <Text style={{ color: C.textSecondary, textAlign: "center", marginBottom: 16, fontSize: wp(3.2) }}>Masukkan PIN 6 digit untuk konfirmasi.</Text>
            <PinBoxInput
              value={pin}
              onChangeText={(v) => {
                const next = v.replace(/\D/g, "").slice(0, 6);
                setPin(next);
                if (next.length === 6) confirmPin(next);
              }}
            />
            {saving && <ActivityIndicator color={C.primary} style={{ marginTop: 16 }} />}
            <TouchableOpacity onPress={() => setPinModal(false)} style={{ marginTop: 16, paddingVertical: 12, borderRadius: 12, borderWidth: 1, borderColor: C.border }}>
              <Text style={{ color: C.textSecondary, textAlign: "center" }}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </>
  );
}
