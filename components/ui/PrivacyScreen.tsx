// components/ui/PrivacyScreen.tsx
import React, { useEffect, useState } from "react";
import GradientPage from "@ui/GradientPage";
import BackHeader from "@ui/BackHeader";
import MenuItem from "@ui/MenuItem";
import {
    QuestionMarkCircleIcon,
    FingerPrintIcon,
    FaceSmileIcon,
    TrashIcon,
} from "react-native-heroicons/solid";
import { widthPercentageToDP as wp } from "react-native-responsive-screen";
import { useScreenSize } from "@hooks/useScreenSize";
import { router } from "expo-router";
import { detectBiometricKind, kindToLabel } from "@lib/auth/biometric-kind";
import { Alert } from "react-native";
import { supabase } from "@lib/supabase";
import { handleLogout } from "@lib/profile";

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

    const [bioKind, setBioKind] = useState<BioKind>("unknown");
    const bioLabel = kindToLabel(bioKind);
    const BioIcon = bioKind === "face" ? FaceSmileIcon : FingerPrintIcon;

    const handleDeleteAccount = () => {
        Alert.alert(
            "Delete Account",
            "Akun kamu dan data profil akan DIHAPUS PERMANEN.\n\nTindakan ini tidak bisa dibatalkan. Lanjutkan?",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Delete",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            // Pastikan user masih login
                            const { data, error } = await supabase.auth.getUser();
                            if (error || !data.user) {
                                Alert.alert("Error", "Gagal mendapatkan data user.");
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
                                console.log("[Profile] delete-account error:", fnErr || fnRes);
                                Alert.alert(
                                    "Error",
                                    fnRes?.error ??
                                    "Gagal menghapus akun. Coba lagi beberapa saat."
                                );
                                return;
                            }

                            // Logout di client
                            await handleLogout({ afterDelete: true });

                            Alert.alert(
                                "Account Deleted",
                                "Akun kamu sudah dihapus permanen."
                            );
                        } catch (e: any) {
                            console.log("[Profile] delete-account catch:", e);
                            Alert.alert(
                                "Error",
                                e?.message ?? "Terjadi kesalahan saat menghapus akun."
                            );
                        }
                    },
                },
            ]
        );
    };

    useEffect(() => {
        (async () => {
            const kind = await detectBiometricKind();
            setBioKind(kind);
        })();
    }, []);

    const iconSize = wp(isTablet ? 2.5 : 5);

    return (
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
            <MenuItem
                icon={<BioIcon color="#d6b25e" size={iconSize} />}
                label={bioLabel}
                onPress={() => router.push(`${basePath}/fingerprint`)}
            />

            {/* Delete Account */}
            <MenuItem
                icon={<TrashIcon color="#EF4444" size={iconSize} />}
                label="Delete Account"
                onPress={handleDeleteAccount}
            />
        </GradientPage>
    );
}
