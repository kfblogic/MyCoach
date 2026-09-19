// components/ui/PrivacyScreen.tsx
import React, { useEffect, useRef, useState } from "react";
import GradientPage from "@ui/GradientPage";
import BackHeader from "@ui/BackHeader";
import MenuItem from "@ui/MenuItem";
import {
  HelpIcon as QuestionMarkCircleIcon,
  LockSquareIcon as FingerPrintIcon,
  HeartIcon as FaceSmileIcon,
  TrashIconFigma as TrashIcon,
} from "@lib/icons";
import { widthPercentageToDP as wp } from "react-native-responsive-screen";
import { useScreenSize } from "@hooks/useScreenSize";
import { router } from "expo-router";
import { detectBiometricKind, kindToLabel } from "@lib/auth/biometric-kind";
import {
  ActivityIndicator,
  Modal,
  View,
  Text,
  StyleSheet,
} from "react-native";
import { supabase } from "@lib/supabase";
import { handleLogout } from "@lib/profile";
import { useTheme } from "@hooks/useTheme";
import { showAppAlert } from "@components/ui/AppAlert";

type BioKind = "face" | "fingerprint" | "iris" | "unknown";

type PrivacyScreenProps = {
  /** Route untuk tombol back di header, contoh: "/trainer/profile" */
  backTo: string;
  /** Base path untuk route menu privacy, contoh: "/trainer/profile/privacy" */
  basePath: string;
  /** Apakah menampilkan menu PIN (trainer: true, customer: false) */
  showPin?: boolean;
  /** Optional: override title header, default "Privacy Policy" */
  title?: string;
};

export default function PrivacyScreen({
  backTo,
  basePath,
  showPin = false,
  title = "Privacy Policy",
}: PrivacyScreenProps) {
  const { isTablet } = useScreenSize();
  const { colors } = useTheme();

  const [bioKind, setBioKind] = useState<BioKind>("unknown");
  const bioLabel = kindToLabel(bioKind);
  const BioIcon = bioKind === "face" ? FaceSmileIcon : FingerPrintIcon;

  const [deleting, setDeleting] = useState(false);

  // Hindari setState setelah unmount (setelah logout & redirect)
  const isMountedRef = useRef(true);
  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const safeSetDeleting = (value: boolean) => {
    if (isMountedRef.current) {
      setDeleting(value);
    }
  };

  const handleDeleteAccount = () => {
    // Kalau lagi proses, jangan show Alert lagi
    if (deleting) return;

    showAppAlert({
      type: "warning",
      title: "Delete Account",
      message: "Akun kamu dan data profil akan DIHAPUS PERMANEN.\n\nTindakan ini tidak bisa dibatalkan. Lanjutkan?",
      actions: [
        { label: "Cancel", style: "cancel" },
        {
          label: "Delete",
          style: "destructive",
          onPress: async () => {
            safeSetDeleting(true);
            try {
              // Pastikan user masih login
              const { data, error } = await supabase.auth.getUser();
              if (error || !data.user) {
                showAppAlert({ type: "error", title: "Error", message: "Gagal mendapatkan data user." });
                safeSetDeleting(false);
                return;
              }

              // Panggil Edge Function delete-account
              const { data: fnRes, error: fnErr } = await supabase.functions.invoke(
                "delete-account",
                {
                  method: "POST",
                }
              );

              if (fnErr || !fnRes?.ok) {
                logErrorToServer({
                  error: fnErr || fnRes,
                  tag: "PrivacyScreen:delete-account"
                })
                showAppAlert({
                  type: "error",
                  title: "Error",
                  message: fnRes?.error ?? "Gagal menghapus akun. Coba lagi beberapa saat.",
                });
                safeSetDeleting(false);
                return;
              }

              // Logout di client (kemungkinan akan redirect ke login/onboarding)
              await handleLogout({ afterDelete: true });

              // Kalau masih di layar ini (mis. web), matikan loader
              safeSetDeleting(false);

              showAppAlert({
                type: "success",
                title: "Account Deleted",
                message: "Akun kamu sudah dihapus permanen.",
              });
            } catch (e: any) {
              logErrorToServer({
                error: e,
                tag: "PrivacyScreen:delete-account(catch)"
              })
              showAppAlert({
                type: "error",
                title: "Error",
                message: e?.message ?? "Terjadi kesalahan saat menghapus akun.",
              });
              safeSetDeleting(false);
            }
          },
        },
      ],
    });
  };

  useEffect(() => {
    (async () => {
      const kind = await detectBiometricKind();
      setBioKind(kind);
    })();
  }, []);

  const iconSize = wp(isTablet ? 2.5 : 5);

  return (
    <>
      <GradientPage>
        <BackHeader title={title} backTo={backTo} />

        {/* Update Password */}
        <MenuItem
          icon={
            <QuestionMarkCircleIcon
              color="#d6b25e"
              size={wp(isTablet ? 2.5 : 5)}
            />
          }
          label="Update Password"
          onPress={() => router.push(`${basePath}/password`)}
        />

        {/* PIN (opsional, misalnya hanya untuk trainer) */}
        {showPin && (
          <MenuItem
            icon={
              <QuestionMarkCircleIcon
                color="#d6b25e"
                size={wp(isTablet ? 2.5 : 5)}
              />
            }
            label="Pin"
            onPress={() => router.push(`${basePath}/pin`)}
          />
        )}

        {/* Biometric (Face / Fingerprint) */}
        {/* <MenuItem
          icon={<BioIcon color="#d6b25e" size={iconSize} />}
          label={bioLabel}
          onPress={() => router.push(`${basePath}/fingerprint`)}
        /> */}

        {/* Delete Account */}
        <MenuItem
          icon={<TrashIcon color="#EF4444" size={iconSize} />}
          label="Delete Account"
          textColor="text-red-500"
          onPress={handleDeleteAccount}
          // Kalau MenuItem support disabled, ini akan ikut nge-grey
          disabled={deleting as any}
        />
      </GradientPage>

      {/* Loading Overlay saat delete account */}
      <Modal
        visible={deleting}
        transparent
        animationType="fade"
        statusBarTranslucent
      >
        <View style={styles.overlay}>
          <View
            style={[
              styles.loaderCard,
              {
                backgroundColor: colors.surface,
                borderWidth: 1,
                borderColor: colors.border,
              },
            ]}
          >
            <ActivityIndicator size="large" color="#E7CA66" />
            <Text style={[styles.loaderTitle, { color: colors.accent }]}>Menghapus akun kamu…</Text>
            <Text style={[styles.loaderDesc, { color: colors.subtext }]}>
              Mohon tunggu, proses ini bisa memakan beberapa detik.
            </Text>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    alignItems: "center",
    justifyContent: "center",
  },
  loaderCard: {
    backgroundColor: "#111111",
    paddingHorizontal: 24,
    paddingVertical: 20,
    borderRadius: 18,
    width: "75%",
    maxWidth: 360,
    alignItems: "center",
  },
  loaderTitle: {
    marginTop: 12,
    color: "#FDE68A",
    fontWeight: "600",
    fontSize: 15,
    textAlign: "center",
  },
  loaderDesc: {
    marginTop: 6,
    color: "#9CA3AF",
    fontSize: 12,
    textAlign: "center",
  },
});
