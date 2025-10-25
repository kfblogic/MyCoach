// components/forms/PasswordForm.tsx
import React, { useState } from "react";
import { View, Text, TextInput, TouchableOpacity, Platform, KeyboardAvoidingView, ScrollView, Alert } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import BackHeader from "@ui/BackHeader";
import GradientPage from "@ui/GradientPage";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { useScreenSize } from "@hooks/useScreenSize";
import { supabase } from "@lib/supabase";

type Props = {
  backTo: string;
  title?: string;
  // Jika kamu butuh custom handling selesai update (misal paksa logout), bisa override via onSuccess
  onSuccess?: () => Promise<void> | void;
};

export default function PasswordForm({ backTo, title = "Update Password", onSuccess }: Props) {
  const { isTablet } = useScreenSize();
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleUpdate = async () => {
    try {
      if (!oldPassword || !newPassword || !confirmPassword) {
        Alert.alert("Error", "Please fill out all fields.");
        return;
      }
      if (newPassword !== confirmPassword) {
        Alert.alert("Error", "Passwords do not match!");
        return;
      }
      if (newPassword.length < 6) {
        Alert.alert("Error", "New password must be at least 6 characters.");
        return;
      }

      setLoading(true);

      // 1) pastikan ada user & email
      const { data: { session } } = await supabase.auth.getSession();
      const email = session?.user?.email;
      if (!email) {
        Alert.alert("Error", "No active session. Please login again.");
        return;
      }

      // 2) re-auth pakai password lama
      const { error: reauthErr } = await supabase.auth.signInWithPassword({ email, password: oldPassword });
      if (reauthErr) {
        Alert.alert("Error", "Old password is incorrect.");
        return;
      }

      // 3) update password
      const { error: updErr } = await supabase.auth.updateUser({ password: newPassword });
      if (updErr) {
        Alert.alert("Error", updErr.message ?? "Failed to update password.");
        return;
      }

      // 4) opsional: minta login ulang demi keamanan
      // await supabase.auth.signOut();

      if (onSuccess) await onSuccess();

      Alert.alert("Success", "Password updated successfully!");
      setOldPassword(""); setNewPassword(""); setConfirmPassword("");
    } catch (e: any) {
      Alert.alert("Error", e?.message ?? "Unexpected error.");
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
              { label: "Old Password", value: oldPassword, set: setOldPassword, ph: "Enter your old password" },
              { label: "New Password", value: newPassword, set: setNewPassword, ph: "Enter your new password" },
              { label: "Confirm Password", value: confirmPassword, set: setConfirmPassword, ph: "Re-enter new password" },
            ].map((f, i) => (
              <View key={i} style={{ marginBottom: hp(i < 2 ? 3 : 5) }}>
                <Text style={{ color: "#C8A94F", fontWeight: "600", fontSize: wp(isTablet ? 2 : 3.5), marginBottom: hp(1) }}>
                  {f.label}
                </Text>
                <TextInput
                  placeholder={f.ph}
                  placeholderTextColor="#888"
                  secureTextEntry
                  value={f.value}
                  onChangeText={f.set}
                  style={{
                    width: "100%", borderRadius: 12, borderWidth: 1, borderColor: "#C8A94F50",
                    color: "#fff", paddingVertical: hp(1.5), paddingHorizontal: wp(4),
                    fontSize: wp(isTablet ? 1.8 : 3.5), backgroundColor: "transparent",
                  }}
                />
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
