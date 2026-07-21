import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  StatusBar,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { RFValue } from "react-native-responsive-fontsize";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import { router, useLocalSearchParams } from "expo-router";
import { supabase } from "@lib/supabase";
import { C, F } from "@components/auth/AuthTokens";
import { safeBack } from "@lib/auth/safeBack";
import { EyeIcon, EyeOffIcon, LockResetIcon, BackIcon } from "@components/auth/icons";

export default function NewPassword() {
  const { email } = useLocalSearchParams<{ email?: string }>();

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [successText, setSuccessText] = useState<string | null>(null);
  const [canChange, setCanChange] = useState(false);

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase.auth.getUser();
      if (error || !data.user) {
        setErrorText("Link reset password tidak valid atau sudah kadaluarsa. Silakan minta link baru.");
        setCanChange(false);
        return;
      }
      setCanChange(true);
    })();
  }, []);

  const submitNewPassword = async () => {
    setErrorText(null);
    setSuccessText(null);

    if (!canChange) {
      setErrorText("Sesi reset password tidak ditemukan. Buka halaman ini dari link email yang terbaru.");
      return;
    }
    if (password.length < 6) return setErrorText("Password minimal 6 karakter.");
    if (password !== confirm) return setErrorText("Konfirmasi password tidak cocok.");

    try {
      setLoading(true);
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        setErrorText("Gagal mengubah password. Link mungkin sudah kadaluarsa, coba minta link baru.");
        return;
      }
      setSuccessText("Password berhasil diubah. Mengalihkan ke halaman login...");
      setTimeout(async () => {
        await supabase.auth.signOut();
        router.replace("/sign-in");
      }, 1200);
    } catch (err) {
      setErrorText("Terjadi kesalahan. Coba lagi.");
    } finally {
      setLoading(false);
    }
  };

  const inputStyle = () => ({
    backgroundColor: C.surface,
    borderColor: C.border,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: wp("4%"),
    paddingVertical: hp("1.8%"),
    fontSize: RFValue(14),
    fontFamily: F.body,
    color: C.textPrimary,
    opacity: canChange ? 1 : 0.5,
  });

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />
      <SafeAreaView style={{ flex: 1 }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            paddingHorizontal: wp("5%"),
            paddingTop: hp("1%"),
            paddingBottom: hp("1.5%"),
          }}
        >
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => safeBack("/sign-in")}
            style={{
              width: wp("10%"),
              height: wp("10%"),
              borderRadius: wp("5%"),
              backgroundColor: C.surface,
              borderWidth: 1,
              borderColor: C.border,
              alignItems: "center",
              justifyContent: "center",
              marginRight: wp("3%"),
            }}
          >
            <BackIcon size={18} color={C.primary} />
          </TouchableOpacity>
          <Text style={{ fontFamily: F.heading, fontSize: RFValue(20), color: C.textPrimary, letterSpacing: 0.5 }}>
            Reset Password
          </Text>
        </View>

        <ScrollView contentContainerStyle={{ paddingHorizontal: wp("7%"), paddingTop: hp("4%"), flexGrow: 1 }} keyboardShouldPersistTaps="handled">
          <View style={{ alignItems: "center", marginBottom: hp("4%") }}>
            <LockResetIcon size={72} />
            <Text
              style={{
                fontFamily: F.heading,
                fontSize: RFValue(26),
                color: C.textPrimary,
                letterSpacing: 0.5,
                marginTop: hp("2%"),
                textAlign: "center",
              }}
            >
              PASSWORD RESET
            </Text>
            <Text
              style={{
                fontFamily: F.body,
                fontSize: RFValue(13),
                color: C.textSecondary,
                textAlign: "center",
                lineHeight: RFValue(13) * 1.5,
                marginTop: 8,
                paddingHorizontal: wp("4%"),
              }}
            >
              Set a new password and continue using our services safely
            </Text>
            {!!email && (
              <Text style={{ fontFamily: F.body, fontSize: RFValue(11), color: C.textMuted, marginTop: 6 }}>{email}</Text>
            )}
          </View>

          {errorText && (
            <View style={{ backgroundColor: C.errorSurface, borderRadius: 10, padding: 12, marginBottom: 14, borderLeftWidth: 3, borderLeftColor: C.error }}>
              <Text style={{ fontFamily: F.body, fontSize: RFValue(12), color: C.error }}>{errorText}</Text>
            </View>
          )}
          {successText && (
            <View style={{ backgroundColor: C.successSurface, borderRadius: 10, padding: 12, marginBottom: 14, borderLeftWidth: 3, borderLeftColor: C.success }}>
              <Text style={{ fontFamily: F.body, fontSize: RFValue(12), color: C.success }}>{successText}</Text>
            </View>
          )}

          <View style={{ gap: hp("1.5%"), marginBottom: hp("2%") }}>
            <View>
              <Text style={{ fontFamily: F.body, fontSize: RFValue(11), color: C.textSecondary, marginBottom: 6, fontWeight: "500" }}>
                Password 8 Character
              </Text>
              <View style={{ position: "relative" }}>
                <TextInput
                  placeholder="Password baru"
                  placeholderTextColor={C.placeholder}
                  secureTextEntry={!showPass}
                  value={password}
                  onChangeText={setPassword}
                  editable={canChange && !loading}
                  style={inputStyle()}
                />
                <TouchableOpacity
                  style={{ position: "absolute", right: wp("4%"), top: "30%" }}
                  onPress={() => setShowPass(!showPass)}
                  disabled={!canChange}
                >
                  {showPass ? <EyeIcon /> : <EyeOffIcon />}
                </TouchableOpacity>
              </View>
            </View>

            <View>
              <Text style={{ fontFamily: F.body, fontSize: RFValue(11), color: C.textSecondary, marginBottom: 6, fontWeight: "500" }}>
                Password Confirmation
              </Text>
              <View style={{ position: "relative" }}>
                <TextInput
                  placeholder="Ulangi password baru"
                  placeholderTextColor={C.placeholder}
                  secureTextEntry={!showConfirm}
                  value={confirm}
                  onChangeText={setConfirm}
                  editable={canChange && !loading}
                  style={inputStyle()}
                />
                <TouchableOpacity
                  style={{ position: "absolute", right: wp("4%"), top: "30%" }}
                  onPress={() => setShowConfirm(!showConfirm)}
                  disabled={!canChange}
                >
                  {showConfirm ? <EyeIcon /> : <EyeOffIcon />}
                </TouchableOpacity>
              </View>
            </View>
          </View>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={submitNewPassword}
            disabled={loading || !canChange}
            style={{
              backgroundColor: loading || !canChange ? C.primaryHover : C.primary,
              borderRadius: 12,
              paddingVertical: hp("1.8%"),
              alignItems: "center",
              justifyContent: "center",
              opacity: loading || !canChange ? 0.7 : 1,
            }}
          >
            {loading ? (
              <ActivityIndicator color="#1C1C1C" />
            ) : (
              <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(14), color: "#1C1C1C", letterSpacing: 0.5 }}>
                Submit
              </Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}
