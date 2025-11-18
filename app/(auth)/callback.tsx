// app/(auth)/callback.tsx
import React, { useEffect, useRef, useState } from "react";
import { View, Text, ActivityIndicator, TouchableOpacity } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Linking from "expo-linking";
import { router } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "@lib/supabase";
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

async function routeByRole(
  userId: string,
  explicitRole?: AppRole
): Promise<string> {
  let role: AppRole | undefined = explicitRole;

  try {
    if (!role) {
      const { data: profRes, error } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", userId)
        .maybeSingle();

      if (error) {
        await logErrorToServer({
          error,
          tag: "Callback:routeByRole(select profiles)",
        });
      } else if (profRes?.role === "trainer" || profRes?.role === "customer") {
        role = profRes.role;
      }
    }

    if (!role) {
      const ures = await supabase.auth.getUser();
      const r = ures.data.user?.user_metadata?.role;
      role = r === "trainer" ? "trainer" : "customer";
    }
  } catch (e) {
    const ures = await supabase.auth.getUser();
    const r = ures.data.user?.user_metadata?.role;
    role = r === "trainer" ? "trainer" : "customer";
  }

  const finalRole: AppRole = role === "trainer" ? "trainer" : "customer";

  try {
    void ensureRoleRecord(userId, finalRole);
  } catch (e) {
    console.log("[Callback:routeByRole] ensureRoleRecord err:", e);
  }

  return finalRole === "trainer" ? "/trainer" : "/customer";
}

const DEV_CLIENT_HOST = "expo-development-client";

function isDevClientUrl(url: string | null): boolean {
  if (!url) return false;
  try {
    const u = new URL(url);
    return u.host === DEV_CLIENT_HOST;
  } catch {
    return url.includes("expo-development-client");
  }
}

export default function AuthCallback() {
  const head = useFadeSlide(0, 14, 420);
  const btn = useFadeSlide(120, 22, 420);
  const link = useFadeSlide(200, 26, 420);

  const [status, setStatus] = useState<"loading" | "ok" | "need-login" | "error">("loading");
  const [message, setMessage] = useState("Memproses autentikasi…");
  const [errorDetail, setErrorDetail] = useState<string | null>(null);

  // supaya URL hanya diproses sekali
  const handledRef = useRef(false);

  useEffect(() => {
    const processUrl = async (url: string | null, source: "initial" | "event") => {
      if (!url) {
        return;
      }
      if (handledRef.current) {
        console.log("[AuthCallback] URL already handled, skip:", url);
        return;
      }

      console.log(`[AuthCallback] processUrl(${source}):`, url);

      if (isDevClientUrl(url)) {
        console.log("[AuthCallback] Ignore dev-client URL in processUrl:", url);
        return;
      }

      handledRef.current = true;

      try {
        const hashParams = getHashParams(url);
        const queryParams = getQueryParams(url);

        console.log(
          "[AuthCallback] Hash params:",
          Object.fromEntries(hashParams.entries() || [])
        );
        console.log(
          "[AuthCallback] Query params:",
          Object.fromEntries(queryParams.entries() || [])
        );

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
          console.log("[AuthCallback] exchangeCodeForSession with code:", code);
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

          const { data: userData, error: userErr } =
            await supabase.auth.getUser();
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

          const hashRole = hashParams.get("role") as AppRole | null;
          const roleFromQuery = queryParams.get("role") as AppRole | null;

          let role: AppRole | undefined =
            hashRole ??
            roleFromQuery ??
            (meta.role === "trainer" || meta.role === "customer"
              ? meta.role
              : undefined);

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

          if (!role) {
            try {
              await supabase.from("profiles").upsert(
                {
                  id: user.id,
                  email,
                  full_name: fullName,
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

          const { error: upsertErr } = await supabase.from("profiles").upsert(
            {
              id: user.id,
              email,
              role,
              full_name: fullName,
            },
            { onConflict: "id" }
          );

          if (upsertErr) {
            await logErrorToServer({
              error: upsertErr,
              tag: "AuthCallback:profilesUpsert",
            });
          }

          try {
            if (meta.role !== role) {
              await supabase.auth.updateUser({
                data: {
                  ...meta,
                  role,
                },
              });
            }
          } catch (e) {
            await logErrorToServer({
              error: e,
              tag: "AuthCallback:updateUserMeta(role)",
            });
          }

          await keepOnlyActiveUserSlice();
          const path = await routeByRole(user.id, role);

          setStatus("ok");
          setMessage("Login berhasil. Mengarahkan ke dashboard…");

          setTimeout(() => {
            router.replace(path);
          }, 600);

          return;
        }

        // Kalau bukan dev-client tapi juga tidak ada token & tidak ada code
        console.log(
          "[AuthCallback] URL tanpa token & code, bukan callback auth lengkap:",
          url
        );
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
    };

    // 1. Coba initialURL (kalau app dibuka langsung dari deep link)
    (async () => {
      const initial = await Linking.getInitialURL();
      console.log("[AuthCallback] getInitialURL:", initial);
      await processUrl(initial, "initial");
    })();

    // 2. Dengarkan event URL (kalau app sudah kebuka duluan)
    const sub = Linking.addEventListener("url", (event) => {
      console.log("[AuthCallback] url event:", event.url);
      void processUrl(event.url, "event");
    });

    return () => {
      sub.remove();
    };
  }, []);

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
