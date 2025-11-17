// app/(auth)/callback.tsx
import React, { useEffect, useState } from "react";
import { View, Text, ActivityIndicator, TouchableOpacity } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Linking from "expo-linking";
import { router } from "expo-router";

import { supabase } from "@lib/supabase";              
import { LogoMark } from "@ui/LogoMark";       
import { GradientButton } from "@ui/GradientButton";
import { GradientText } from "@ui/GradientText";
import { AnimatedContainer, useFadeSlide } from "@ui/Ani";
import { RFValue } from "react-native-responsive-fontsize";
import { widthPercentageToDP as wp } from "react-native-responsive-screen";

function parseParamsFromUrl(url: string | null) {
  if (!url) return new URLSearchParams();
  const hashIndex = url.indexOf("#");
  const queryIndex = url.indexOf("?");
  const raw =
    hashIndex >= 0 ? url.slice(hashIndex + 1) :
    queryIndex >= 0 ? url.slice(queryIndex + 1) :
    "";
  return new URLSearchParams(raw);
}

export default function AuthCallback() {
  const head = useFadeSlide(0, 14, 420);
  const btn  = useFadeSlide(120, 22, 420);
  const link = useFadeSlide(200, 26, 420);

  const [status, setStatus] = useState<"loading" | "ok" | "need-login" | "error">("loading");
  const [message, setMessage] = useState("Memproses verifikasi…");
  const [errorDetail, setErrorDetail] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const initialUrl = await Linking.getInitialURL();
        const params = parseParamsFromUrl(initialUrl);

        // Jika Supabase kirim error (contoh: otp_expired / access_denied)
        const error = params.get("error");
        const errDesc = params.get("error_description");
        if (error) {
          setStatus("error");
          setMessage("Verifikasi gagal.");
          setErrorDetail(errDesc || error);
          return;
        }

        const access_token  = params.get("access_token");
        const refresh_token = params.get("refresh_token");

        if (access_token && refresh_token) {
          // Jika token ada → set session (auto-login)
          const { error: setErr } = await supabase.auth.setSession({ access_token, refresh_token });
          if (setErr) {
            logErrorToServer({
              error: setErr,
              tag: "AuthCallback:getSession"
            });
            return;
          };

          // Cek verified (resmi)
          const { data: userData } = await supabase.auth.getUser();
          const user = userData.user;

          if (!user?.email_confirmed_at) {
            setStatus("need-login");
            setMessage("Email belum terverifikasi. Silakan login ulang.");
            return;
          }

          const roleFromMeta  = user.user_metadata?.role;
          const email         = user.user_metadata?.email;
          const fullNameMeta  = user.user_metadata?.full_name ?? null;
          const phoneMeta     = user.user_metadata?.phone ?? null;

          const { error: upsertErr } = await supabase
            .from("profiles")
            .upsert(
              {
                id: user.id,
                email: email,
                role: roleFromMeta === "trainer" ? "trainer" : "customer",
                full_name: fullNameMeta,
                phone: phoneMeta,
              },
              { onConflict: "id" }
            );
          // Kalau gagal upsert, jangan patahkan alur — cukup tampilkan pesan
          if (upsertErr) {
            console.warn("Upsert profile di callback gagal:", upsertErr.message);
          }

          // Sukses login via token, tapi SESUAI PERMINTAAN → arahkan user ke Login dulu
          setStatus("ok");
          setMessage("Verifikasi berhasil. Silakan login untuk melanjutkan.");
          return;
          
        }

        // Tidak ada token & tidak ada error → anggap email sudah terverifikasi server-side (tanpa auto-login)
        setStatus("need-login");
        setMessage("Email kamu sudah terverifikasi. Silakan login untuk melanjutkan.");
      } catch (e: any) {
        setStatus("error");
        setMessage("Terjadi kesalahan saat memproses verifikasi.");
        setErrorDetail(e?.message ?? String(e));
      }
    })();
  }, []);

  return (
    <LinearGradient
      colors={["#000000", "#1C1B1B", "#0D0D0D"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
      style={{ flex: 1 }}   // LinearGradient: gunakan style, bukan className
    >
      <SafeAreaView className="flex-1">
        <View className="flex-1 items-center justify-center px-6 gap-y-6">
          {/* Logo */}
          <AnimatedContainer style={head}>
            <View className="items-center justify-center">
              <LogoMark size={wp("30%")} />
            </View>
          </AnimatedContainer>

          {/* Pesan utama */}
          <AnimatedContainer style={link}>
            <View className="items-center">
              <GradientText
                style={{
                  fontSize: RFValue(14, 680),
                  fontWeight: "600",
                  letterSpacing: 0.5,
                  textAlign: "center",
                }}
              >
                {message}
              </GradientText>

              {status === "loading" && (
                <View className="mt-3">
                  <ActivityIndicator />
                </View>
              )}

              {status === "error" && errorDetail && (
                <Text className="text-red-400 text-center mt-2">
                  {errorDetail}
                </Text>
              )}
            </View>
          </AnimatedContainer>

          {/* Tombol aksi */}
          {(status === "ok" || status === "need-login" || status === "error") && (
            <AnimatedContainer style={[btn, { width: wp("70%") }]}>
              <GradientButton
                title="PERGI KE LOGIN"
                onPress={() => router.replace("/login")}
              />
            </AnimatedContainer>
          )}

          {/* Link alternatif (opsional): buat akun baru */}
          {status === "error" && (
            <AnimatedContainer style={link}>
              <TouchableOpacity
                onPress={() => router.replace("/signup/role")}
                activeOpacity={0.7}
                className="items-center"
              >
                <GradientText
                  style={{
                    fontSize: RFValue(12, 680),
                    fontWeight: "600",
                    letterSpacing: 1,
                    textTransform: "uppercase",
                  }}
                >
                  CREATE ACCOUNT
                </GradientText>
              </TouchableOpacity>
            </AnimatedContainer>
          )}
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}
