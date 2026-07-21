import React, { useState } from "react";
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
import { router } from "expo-router";
import { supabase } from "@lib/supabase";
import { logErrorToServer } from "@lib/errorLogger";
import { safeBack } from "@lib/auth/safeBack";
import { C, F } from "@components/auth/AuthTokens";
import { LockQuestionIcon, BackIcon } from "@components/auth/icons";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [successText, setSuccessText] = useState<string | null>(null);

  const submitEmail = async () => {
    setErrorText(null);
    setSuccessText(null);

    const trimmed = email.trim().toLowerCase();

    if (!trimmed) return setErrorText("Email wajib diisi.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return setErrorText("Format email tidak valid.");

    try {
      setLoading(true);
      const redirectTo = "my-coach://forgotpassword/new-password";
      const { error } = await supabase.auth.resetPasswordForEmail(trimmed, { redirectTo });

      if (error) {
        logErrorToServer({ error, tag: "ForgotPassword:submitEmail" });
        setErrorText("Gagal mengirim tautan reset password. Coba beberapa saat lagi.");
        return;
      }

      setSuccessText("Jika email terdaftar, tautan reset password sudah dikirim. Silakan cek email kamu.");
    } catch (err) {
      logErrorToServer({ error: err, tag: "ForgotPassword:submitEmail(catch)" });
      setErrorText("Terjadi kesalahan saat memproses. Coba lagi.");
    } finally {
      setLoading(false);
    }
  };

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
            Forgot Password
          </Text>
        </View>

        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: wp("7%"), paddingTop: hp("4%"), flexGrow: 1 }}
        >
          <View style={{ alignItems: "center", marginBottom: hp("4%") }}>
            <LockQuestionIcon size={72} />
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
              FORGOT PASSWORD?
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
              No worries, enter your email and we'll send you a reset link
            </Text>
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

          <View style={{ marginBottom: hp("2%") }}>
            <Text style={{ fontFamily: F.body, fontSize: RFValue(11), color: C.textSecondary, marginBottom: 6, fontWeight: "500" }}>
              Email
            </Text>
            <TextInput
              placeholder="contoh@email.com"
              placeholderTextColor={C.placeholder}
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={setEmail}
              style={{
                backgroundColor: C.surface,
                borderColor: C.border,
                borderWidth: 1,
                borderRadius: 12,
                paddingHorizontal: wp("4%"),
                paddingVertical: hp("1.8%"),
                fontSize: RFValue(14),
                fontFamily: F.body,
                color: C.textPrimary,
              }}
            />
          </View>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={submitEmail}
            disabled={loading}
            style={{
              backgroundColor: loading ? C.primaryHover : C.primary,
              borderRadius: 12,
              paddingVertical: hp("1.8%"),
              alignItems: "center",
              justifyContent: "center",
              opacity: loading ? 0.8 : 1,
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
