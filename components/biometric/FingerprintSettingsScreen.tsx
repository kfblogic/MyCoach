import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  Switch,
} from "react-native";
import {
  saveBiometricSession,
  clearBiometricSession,
} from "@lib/auth/biometric";
import * as LocalAuthentication from "expo-local-authentication";
import * as SecureStore from "expo-secure-store";
import GradientPage from "@ui/GradientPage";
import BackHeader from "@ui/BackHeader";
import { useScreenSize } from "@hooks/useScreenSize";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { supabase } from "@lib/supabase";
import { detectBiometricKind, kindToLabel } from "@lib/auth/biometric-kind";
import { showAppAlert } from "@components/ui/AppAlert";

type Props = {
  /** path tujuan tombol back */
  backTo: string;
  /** Judul halaman */
  title?: string;
  /** Deskripsi tambahan */
  description?: string;
};

const DEFAULT_DESC =
  "Now you can use your fingerprint to log in and secure your account more quickly and safely.";

export default function FingerprintSettingsScreen({
  backTo,
  description = DEFAULT_DESC,
}: Props) {
  const { isTablet } = useScreenSize();

  const [isEnabled, setIsEnabled] = useState(false);
  const [available, setAvailable] = useState(false);
  const [checking, setChecking] = useState(true);
  const [storageKey, setStorageKey] = useState<string>("biometric_default");
  const [bioKind, setBioKind] = useState<"face"|"fingerprint"|"iris"|"unknown">("unknown");

  const bioLabel = kindToLabel(bioKind);

  // Ambil user ID agar storageKey unik per user
  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getUser();
      if (data.user) setStorageKey(`biometric_${data.user.id}`);
    })();
  }, []);

  // Cek ketersediaan biometric dan load toggle tersimpan
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const hasHw = await LocalAuthentication.hasHardwareAsync();
        const enrolled = await LocalAuthentication.isEnrolledAsync();
        const kind   = await detectBiometricKind();  
        if (!mounted) return;
        setAvailable(hasHw && enrolled);
        setBioKind(kind);  

        const raw = await SecureStore.getItemAsync(storageKey);
        const saved = raw === "1";
        setIsEnabled(saved && hasHw && enrolled);
      } catch {
        // diamkan error
      } finally {
        if (mounted) setChecking(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [storageKey]);

  const toggleSwitch = async () => {
    if (!available) {
      showAppAlert({
        type: "warning",
        title: "Biometrik tidak tersedia",
        message: `Aktifkan ${bioLabel} di perangkat Anda terlebih dahulu.`,
      });
      return;
    }

    if (!isEnabled) {
      const res = await LocalAuthentication.authenticateAsync({ promptMessage: `Aktifkan login ${bioLabel}` });
      if (!res.success) return;

      const { data } = await supabase.auth.getSession();
      let rt = data.session?.refresh_token;
      if (!rt) {
        showAppAlert({ type: "error", title: "Gagal", message: "Tidak ada sesi aktif. Login ulang lalu coba lagi." });
        return;
      }
      console.log("Data:", data);
      const users = await supabase.auth.getUser()
      console.log("Users:", users);

      await saveBiometricSession(rt, { email: users.data.user?.email ?? undefined });

      await SecureStore.setItemAsync(storageKey, "1");
      setIsEnabled(true);
    } else {
      // OFF
      await clearBiometricSession();  
      await SecureStore.setItemAsync(storageKey, "0");
      setIsEnabled(false);
    }
  };

  return (
    <GradientPage>
      {/* Header */}
      <BackHeader title={bioLabel} backTo={backTo} />

      {/* Content */}
      <View style={{ flex: 1, paddingHorizontal: wp(8) }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: hp(3) }}>
          <Text style={{ color: "#C8A94F", fontWeight: "600", fontSize: wp(isTablet ? 2 : 4) }}>
            {bioLabel} Aktif
          </Text>
          <Switch
            value={isEnabled}
            onValueChange={toggleSwitch}
            disabled={checking}
            trackColor={{ false: "#3e3e3e", true: "#C8A94F" }}
            thumbColor={isEnabled ? "#fff" : "#888"}
            ios_backgroundColor="#3e3e3e"
            style={{ transform: [{ scaleX: isTablet ? 1.2 : 1 }, { scaleY: isTablet ? 1.2 : 1 }] }}
          />
        </View>

        <Text style={{ color: "#ccc", fontSize: wp(isTablet ? 1.8 : 3.7), lineHeight: hp(3) }}>
          {description.replace(/fingerprint/gi, bioLabel)}
        </Text>

        {!available && (
          <Text style={{ color: "#fca5a5", marginTop: hp(2) }}>
            Perangkat ini belum mengaktifkan {bioLabel}.
          </Text>
        )}
      </View>
    </GradientPage>
  );
}