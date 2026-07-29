// components/forms/PasswordForm.tsx
import React, { useState } from "react";
import { View, Text, TextInput, TouchableOpacity, Platform, KeyboardAvoidingView, ScrollView } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import BackHeader from "@ui/BackHeader";
import GradientPage from "@ui/GradientPage";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { useScreenSize } from "@hooks/useScreenSize";
import { supabase } from "@lib/supabase";
import { showAppAlert } from "@components/ui/AppAlert";

import Svg, { Path } from "react-native-svg";

type Props = {
  backTo: string;
  title?: string;
  // Jika kamu butuh custom handling selesai update (misal paksa logout), bisa override via onSuccess
  onSuccess?: () => Promise<void> | void;
};

// Eye Icons
const EyeIcon = ({ size = 22, color = "#E5C880" }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M1.5 12s3.5-6.5 10.5-6.5S22.5 12 22.5 12s-3.5 6.5-10.5 6.5S1.5 12 1.5 12z"
      stroke={color}
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path d="M12 15a3 3 0 100-6 3 3 0 000 6z" fill={color} />
  </Svg>
);

const EyeOffIcon = ({ size = 22, color = "#E5C880" }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M3 3l18 18"
      stroke={color}
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M10.5 10.5A3 3 0 0113.5 13.5M9.3 5.6A10.45 10.45 0 0112 5.5C19 5.5 22.5 12 22.5 12a11.17 11.17 0 01-4.67 4.67M5.63 5.63A10.86 10.86 0 001.5 12s3.5 6.5 10.5 6.5a10.9 10.9 0 004.37-.87"
      stroke={color}
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export default function PasswordForm({ backTo, title = "Update Password", onSuccess }: Props) {
  const { isTablet } = useScreenSize();
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showOld, setShowOld] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleUpdate = async () => {
    try {
      if (!oldPassword || !newPassword || !confirmPassword) {
        showAppAlert({ type: "error", title: "Error", message: "Please fill out all fields." });
        return;
      }
      if (newPassword !== confirmPassword) {
        showAppAlert({ type: "error", title: "Error", message: "Passwords do not match!" });
        return;
      }
      if (newPassword.length < 6) {
        showAppAlert({ type: "error", title: "Error", message: "New password must be at least 6 characters." });
        return;
      }

      setLoading(true);

      // 1) pastikan ada user & email
      const { data: { session } } = await supabase.auth.getSession();
      const email = session?.user?.email;
      if (!email) {
        showAppAlert({ type: "error", title: "Error", message: "No active session. Please login again." });
        return;
      }

      // 2) re-auth pakai password lama
      const { error: reauthErr } = await supabase.auth.signInWithPassword({ email, password: oldPassword });
      if (reauthErr) {
        showAppAlert({ type: "error", title: "Error", message: "Old password is incorrect." });
        return;
      }

      // 3) update password
      const { error: updErr } = await supabase.auth.updateUser({ password: newPassword });
      if (updErr) {
        showAppAlert({ type: "error", title: "Error", message: updErr.message ?? "Failed to update password." });
        return;
      }

      // 4) opsional: minta login ulang demi keamanan
      // await supabase.auth.signOut();

      if (onSuccess) await onSuccess();

      showAppAlert({ type: "success", title: "Success", message: "Password updated successfully!" });
      setOldPassword(""); setNewPassword(""); setConfirmPassword("");
    } catch (e: any) {
      showAppAlert({ type: "error", title: "Error", message: e?.message ?? "Unexpected error." });
    } finally {
      setLoading(false);
    }
  };

  return (
    <GradientPage>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>
          <BackHeader title={title} backTo={backTo} />
          <View style={{ flex: 1, paddingHorizontal: wp(8) }}>
            {[
              { key: "old",   label: "Old Password",     value: oldPassword, set: setOldPassword,   ph: "Enter your old password", show: showOld,     toggle: () => setShowOld(s => !s) },
              { key: "new",   label: "New Password",     value: newPassword, set: setNewPassword,   ph: "Enter your new password", show: showNew,     toggle: () => setShowNew(s => !s) },
              { key: "conf",  label: "Confirm Password", value: confirmPassword, set: setConfirmPassword, ph: "Re-enter new password", show: showConfirm, toggle: () => setShowConfirm(s => !s) },
            ].map((f) => (
              <View key={f.key} style={{ marginBottom: hp(f.key !== "conf" ? 3 : 5), position: "relative" }}>
                <Text style={{ color: "#C8A94F", fontWeight: "600", fontSize: wp(isTablet ? 2 : 3.5), marginBottom: hp(1) }}>
                  {f.label}
                </Text>

                <TextInput
                  placeholder={f.ph}
                  placeholderTextColor="#888"
                  secureTextEntry={!f.show}
                  value={f.value}
                  onChangeText={f.set}
                  style={{
                    width: "100%",
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: "#C8A94F50",
                    color: "#fff",
                    paddingVertical: hp(1.5),
                    paddingHorizontal: wp(4),
                    paddingRight: wp(12), // ruang untuk icon agar tidak nutupin teks
                    fontSize: wp(isTablet ? 1.8 : 3.5),
                    backgroundColor: "transparent",
                  }}
                />

                <TouchableOpacity
                  onPress={f.toggle}
                  className="absolute right-4 top-[50%]"
                >
                  {f.show ? <EyeIcon /> : <EyeOffIcon />}
                </TouchableOpacity>
              </View>
            ))}

            <TouchableOpacity activeOpacity={0.9} onPress={handleUpdate} disabled={loading}
              style={{ borderRadius: 30, overflow: "hidden", shadowColor: "#C8A94F", shadowOpacity: 0.3, shadowOffset: { width: 0, height: 3 }, shadowRadius: 6, elevation: 5, opacity: loading ? 0.7 : 1 }}>
              <LinearGradient colors={["#C8A94F", "#AD8E3B"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                style={{ paddingVertical: hp(isTablet ? 2.2 : 1.7), alignItems: "center", borderRadius: 30 }}>
                <Text style={{ color: "#fff", fontWeight: "600", fontSize: wp(isTablet ? 2 : 4), letterSpacing: 0.3 }}>
                  {loading ? "Updating..." : "Update Password"}
                </Text>
              </LinearGradient>
            </TouchableOpacity>

            <View style={{ marginTop: hp(4), alignItems: "center" }}>
              <Text style={{ color: "#aaa", fontSize: wp(isTablet ? 1.5 : 3), textAlign: "center" }}>
                Make sure your new password is at least 8 characters long.
              </Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </GradientPage>
  );
}
