// app/(auth)/callback.tsx
import React, { useEffect, useState } from "react";
import { View, Text, ActivityIndicator, TouchableOpacity, Platform } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Linking from "expo-linking";
import { router } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "@lib/supabase";
import { CategoryLoader } from "@ui/CategoryLoader";
import { LogoMark } from "@ui/LogoMark";
import { GradientButton } from "@ui/GradientButton";
import { GradientText } from "@ui/GradientText";
import { AnimatedContainer, useFadeSlide } from "@ui/Ani";
import { RFValue } from "react-native-responsive-fontsize";
import { widthPercentageToDP as wp } from "react-native-responsive-screen";
import { logErrorToServer } from "@lib/errorLogger";
import { keepOnlyActiveUserSlice } from "@lib/verify/verify-slice";
import { ensureRoleRecord } from "@lib/profile";

type AppRole = "customer" | "trainer";

/** Ambil parameter dari fragment (#...) → access_token, refresh_token, dll */
function getHashParams(url: string | null) {
  if (!url) return new URLSearchParams();
  const hashIndex = url.indexOf("#");
  if (hashIndex < 0) return new URLSearchParams();
  const raw = url.slice(hashIndex + 1);
  return new URLSearchParams(raw);
}

/** Ambil parameter dari query (?...) → misal code, role, dsb. */
function getQueryParams(url: string | null) {
  if (!url) return new URLSearchParams();
  const queryIndex = url.indexOf("?");
  if (queryIndex < 0) return new URLSearchParams();
  const hashIndex = url.indexOf("#");
  const raw =
    hashIndex >= 0
      ? url.slice(queryIndex + 1, hashIndex)
      : url.slice(queryIndex + 1);
  return new URLSearchParams(raw);
}

export default function AuthCallback() {
  const head = useFadeSlide(0, 14, 420);
  const btn = useFadeSlide(120, 22, 420);
  const link = useFadeSlide(200, 26, 420);

  const [status, setStatus] = useState<"loading" | "ok" | "need-login" | "error">(
    "loading"
  );
  const [message, setMessage] = useState("Memproses autentikasi…");
  const [errorDetail, setErrorDetail] = useState<string | null>(null);

  const url = Linking.useLinkingURL();

  useEffect(() => {
    // Di native, deep link my-coach://callback juga di-auto-navigate expo-router
    // ke screen ini, TAPI setiap layar OAuth (sign-in, signup, trainer-quiz) sudah
    // memproses hasil WebBrowser.openAuthSessionAsync-nya sendiri secara inline dan
    // memanggil router.replace() ke tujuan akhir begitu selesai. Kalau screen ini ikut
    // memproses URL yang sama, dua panggilan setSession/exchangeCodeForSession untuk
    // code sekali-pakai yang sama bisa saling rebutan lock internal supabase-js dan
    // macet permanen tanpa error (terbukti di S1 QA). Dulu bagian native cuma `return`
    // (no-op efeknya) tanpa menavigasi keluar — screen ini sendiri tetap ter-mount lewat
    // auto-navigate expo-router dan macet permanen di state "loading" (terbukti di S31 QA,
    // signup sukses di background tapi ketutup layar mati 65+ detik). Sekarang native
    // langsung menyingkir begitu mount, screen ini hanya aktif untuk platform web (redirect
    // via window.location.href, bukan WebBrowser, TIDAK punya handler lain).
    if (Platform.OS !== "web") {
      if (router.canGoBack()) router.back();
      else router.replace("/");
      return;
    }
    (async () => {
      try {
        if (!url) return;
        const hashParams = getHashParams(url);
        const queryParams = getQueryParams(url);
        const error = hashParams.get("error") || queryParams.get("error");
        const errDesc =
          hashParams.get("error_description") ||
          queryParams.get("error_description");

        if (error) {
          setStatus("error");
          setMessage("Autentikasi gagal.");
          setErrorDetail(errDesc || error);
          return;
        }

        // ---- Ambil token / code ----
        let access_token =
          hashParams.get("access_token") || queryParams.get("access_token");
        let refresh_token =
          hashParams.get("refresh_token") || queryParams.get("refresh_token");
        const code = queryParams.get("code");

        // Flow: ?code=... → exchangeCodeForSession
        if (!access_token && !refresh_token && code) {
          const { data, error: exErr } =
            await supabase.auth.exchangeCodeForSession(code);

          if (exErr) {
            await logErrorToServer({
              error: exErr,
              tag: "AuthCallback:exchangeCodeForSession",
            });
            setStatus("error");
            setMessage("Gagal menukarkan code login.");
            setErrorDetail(exErr.message);
            return;
          }

          access_token = data.session?.access_token ?? undefined;
          refresh_token = data.session?.refresh_token ?? undefined;
        }

        // Kalau sudah punya token → setSession
        if (access_token && refresh_token) {
          setMessage("Menyelesaikan sesi login…");

          const { error: setErr } = await supabase.auth.setSession({
            access_token,
            refresh_token,
          });

          if (setErr) {
            await logErrorToServer({
              error: setErr,
              tag: "AuthCallback:setSession",
            });
            setStatus("error");
            setMessage("Gagal mengatur sesi login.");
            setErrorDetail(setErr.message);
            return;
          }

          // Ambil user dari session
          const { data: userData, error: userErr } = await supabase.auth.getUser();

          if (userErr || !userData.user) {
            await logErrorToServer({
              error: userErr ?? new Error("User kosong setelah setSession"),
              tag: "AuthCallback:getUser",
            });
            setStatus("error");
            setMessage("Gagal mendapatkan data user.");
            setErrorDetail(userErr?.message ?? "User tidak ditemukan.");
            return;
          }

          const user = userData.user;
          const meta: any = user.user_metadata || {};

          // Cari role dari berbagai sumber
          const hashRole = hashParams.get("role") as AppRole | null;
          const roleFromQuery = queryParams.get("role") as AppRole | null;

          let role: AppRole | undefined =
            hashRole ??
            roleFromQuery ??
            (meta.role === "trainer" || meta.role === "customer"
              ? meta.role
              : undefined);

          // Fallback ke pending_oauth_role (misal dari screen sebelumnya)
          let pendingRole: string | null = null;
          try {
            pendingRole = await AsyncStorage.getItem("pending_oauth_role");
          } catch {}

          if (!role && (pendingRole === "trainer" || pendingRole === "customer")) {
            role = pendingRole as AppRole;
          }

          if (pendingRole) {
            await AsyncStorage.removeItem("pending_oauth_role");
          }

          const email =
            user.email ?? meta.email ?? meta.user_email ?? meta.mail ?? null;

          const fullName =
            meta.full_name ??
            meta.name ??
            meta.user_name ??
            meta.given_name ??
            null;

          // Kalau role belum jelas → arahkan ke pilih role
          if (!role) {
            try {
              // Upsert profil minimal (tanpa role) biar data dasar keisi
              await supabase.from("profiles").upsert(
                {
                  id: user.id,
                  email,
                  full_name: fullName,
                  avatar_url: meta.avatar_url ?? meta.picture ?? null,
                  phone: meta.phone ?? null,
                  gender: meta.gender ?? null,
                  country: meta.country ?? null,
                  province: meta.province ?? null,
                  city: meta.city ?? null,
                  district: meta.district ?? null,
                  village: meta.village ?? null,
                  postal_code: meta.postal_code ?? null,
                  address_detail: meta.address_detail ?? null,
                  address: meta.address ?? null,
                },
                { onConflict: "id" }
              );
            } catch (upErr: any) {
              await logErrorToServer({
                error: upErr,
                tag: "AuthCallback:profilesUpsert(noRole)",
              });
            }

            await keepOnlyActiveUserSlice();
            setStatus("ok");
            setMessage("Silakan pilih role akun kamu terlebih dahulu.");

            setTimeout(() => {
              router.replace({
                pathname: "/signup/role",
                params: { from: "oauth" },
              });
            }, 600);

            return;
          }

          // Di titik ini role sudah jelas → pastikan seluruh data profil disinkronkan ke tabel profiles
          try {
            await supabase.from("profiles").upsert(
              {
                id: user.id,
                email,
                full_name: fullName,
                role: role,
                avatar_url: meta.avatar_url ?? meta.picture ?? null,
                phone: meta.phone ?? null,
                gender: meta.gender ?? null,
                country: meta.country ?? null,
                province: meta.province ?? null,
                city: meta.city ?? null,
                district: meta.district ?? null,
                village: meta.village ?? null,
                postal_code: meta.postal_code ?? null,
                address_detail: meta.address_detail ?? null,
                address: meta.address ?? null,
              },
              { onConflict: "id" }
            );
            
            await ensureRoleRecord(user.id, role === "trainer" ? "trainer" : "customer");
          } catch (upErr: any) {
            await logErrorToServer({
              error: upErr,
              tag: "AuthCallback:profilesUpsert(hasRole)",
            });
          }

          await keepOnlyActiveUserSlice();

          const finalRole: AppRole = role === "trainer" ? "trainer" : "customer";
          const path = finalRole === "trainer" ? "/trainer" : "/customer";

          setStatus("ok");
          setMessage("Login berhasil. Mengarahkan ke dashboard…");

          setTimeout(() => {
            router.replace(path);
          }, 600);

          return;
        }
        setStatus("need-login");
        setMessage(
          "Tidak menemukan sesi login. Silakan login kembali untuk melanjutkan."
        );
      } catch (e: any) {
        await logErrorToServer({
          error: e,
          tag: "AuthCallback:outer",
        });
        setStatus("error");
        setMessage("Terjadi kesalahan saat memproses autentikasi.");
        setErrorDetail(e?.message ?? String(e));
      }
    })();
  }, [url]);

  return (
    <LinearGradient
      colors={["#000000", "#1C1B1B", "#0D0D0D"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
      style={{ flex: 1 }}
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
                  <CategoryLoader size={150} label="" />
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
                onPress={() => router.replace("/sign-in")}
              />
            </AnimatedContainer>
          )}

          {/* Link alternatif */}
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
