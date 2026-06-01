// app/(auth)/login.tsx
import React, { useEffect, useMemo, useState } from "react";
import { View, Text, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, ScrollView } from "react-native";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { LogoMark } from "@ui/LogoMark";
import { AnimatedContainer, useFadeSlide } from "@ui/Ani";
import { SunIcon, MoonIcon } from "react-native-heroicons/solid";
import { useTheme } from "@hooks/useTheme";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { RFValue } from "react-native-responsive-fontsize";
import { supabase } from "@lib/supabase";
import { useFocusEffect } from "expo-router";
import { registerPushToken } from "@lib/auth/registerPushToken";
import {
  isBiometricAvailable,
  isBiometricEnabledFlag,
  promptBiometricOnce,
  setBiometricRefreshTokenSilentlyIfEnabled,
  setBiometricProtectedTokenSilently,
  loadBiometricRefreshToken,
} from "@lib/auth/biometric";
import { keepOnlyActiveUserSlice } from "@lib/verify/verify-slice";
import * as WebBrowser from "expo-web-browser";
import { parseSupabaseAuthUrl } from "@lib/auth/parseSupabaseAuthUrl";
import { detectBiometricKind, kindToLabel } from "@lib/auth/biometric-kind";
import { ensureRoleRecord } from "@lib/profile";
import * as SecureStore from "expo-secure-store";
import Svg, { Path } from "react-native-svg";
import * as AppleAuthentication from "expo-apple-authentication";

/* ====== ICONS ====== */
const EyeIcon = ({ size = 22, color = "#6B7280" }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M1.5 12s3.5-6.5 10.5-6.5S22.5 12 22.5 12s-3.5 6.5-10.5 6.5S1.5 12 1.5 12z"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M12 15a3 3 0 100-6 3 3 0 000 6z"
      fill={color}
    />
  </Svg>
);


const EyeOffIcon = ({ size = 22, color = "#9CA3AF" }: { size?: number; color?: string }) => (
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

export default function Login() {
  const { theme, toggleTheme, colors: themeColors } = useTheme();
  const h = useFadeSlide(0, 10, 380);
  const f1 = useFadeSlide(80, 16, 420);
  const f2 = useFadeSlide(140, 18, 420);
  const btn = useFadeSlide(200, 22, 420);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [showResend, setShowResend] = useState(false);

  // biometrik
  const [bioAvailable, setBioAvailable] = useState(false);
  const [bioReady, setBioReady] = useState(false); // true jika refresh_token sudah tersimpan

  const [bioKind, setBioKind] = useState<"face" | "fingerprint" | "iris" | "unknown">("unknown");
  const bioLabel = kindToLabel(bioKind);

  const emailRedirectTo = useMemo(() => {
    if (Platform.OS === "web") {
      return (typeof window !== "undefined" ? window.location.origin : "") + "/callback";
    }
    // Native (Android/iOS)
    return "my-coach://callback";
  }, []);


  useEffect(() => {
    (async () => {
      const avail = await isBiometricAvailable();
      const enabled = await isBiometricEnabledFlag();
      const kind = await detectBiometricKind();
      setBioAvailable(avail);
      setBioReady(enabled);
      setBioKind(kind);
    })();
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      let cancelled = false;
      (async () => {
        const avail = await isBiometricAvailable();
        const enabled = await isBiometricEnabledFlag();
        const kind = await detectBiometricKind();
        if (!cancelled) {
          setBioAvailable(avail);
          setBioReady(enabled);
          setBioKind(kind);
        }
      })();
      return () => { cancelled = true; };
    }, [])
  );


  const handleResend = async () => {
    setLoading(true);
    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: email.trim(),
        options: { emailRedirectTo },
      });
      if (error) {
        logErrorToServer({
          error: error,
          tag: "Login:handleResend"
        });
        return;
      };
      setErrorText("Link verifikasi telah dikirim ulang. Cek email kamu.");
      setShowResend(false);
    } catch (e: any) {
      setErrorText(e?.message ?? "Gagal mengirim ulang email verifikasi.");
    } finally {
      setLoading(false);
    }
  };

  function safeNavigate(path: string) {
    setLoading(false);
    registerPushToken().catch(() => {});
    Promise.resolve().then(() => router.replace(path));
  }

  async function routeByRole(
    userId: string,
    fallbackRole: "customer" | "trainer" = "customer",
    from: "login" | "oauth" = "login",
    provider?: "google" | "apple"
  ): Promise<string> {
    const signupRolePath = () =>
      `/signup/role?from=${from}${provider ? `&provider=${provider}` : ""}`;

    function withTimeout<T>(p: PromiseLike<T>, ms = 6000): Promise<T> {
      return new Promise<T>((resolve, reject) => {
        const t = setTimeout(() => reject(new Error("Timeout role")), ms);
        Promise.resolve(p).then(
          (v) => {
            clearTimeout(t);
            resolve(v);
          },
          (e) => {
            clearTimeout(t);
            reject(e);
          }
        );
      });
    }

    let role: "customer" | "trainer" = fallbackRole;

    // ==========================
    // 0. Ambil user + metadata sekali
    // ==========================
    const { data: ures, error: uErr } = await supabase.auth.getUser();
    if (uErr || !ures.user) {
      return "/login";
    }

    const user = ures.user;
    const meta: any = user.user_metadata || {};
    const metaRole: "customer" | "trainer" | null =
      meta.role === "customer" || meta.role === "trainer"
        ? meta.role
        : null;

    try {
      const profRes = await withTimeout(
        supabase
          .from("profiles")
          .select("id, role, email, full_name, avatar_url, phone, gender, country, province, city, district, village, postal_code, address_detail, address")
          .eq("id", userId)
          .maybeSingle()
          .then((res) => res)
      );

      if (profRes.error) {
        logErrorToServer({
          error: profRes.error,
          tag: "Login:routeByRole(profiles)",
        });
        throw profRes.error;
      }

      const profileRow = profRes.data as
        | {
          id: string;
          role: string | null;
          email?: string | null;
          full_name?: string | null;
          avatar_url?: string | null;
          phone?: string | null;
          gender?: string | null;
          country?: string | null;
          province?: string | null;
          city?: string | null;
          district?: string | null;
          village?: string | null;
          postal_code?: string | null;
          address_detail?: string | null;
          address?: string | null;
        }
        | null;

      // 1) TIDAK ADA ROW DI PROFILES
      // 1) TIDAK ADA ROW DI PROFILES
      if (!profileRow) {

        let detectedRole: "trainer" | "customer" | null = null;

        // Kalau metaRole kosong → coba deteksi dari tabel trainer / customer
        if (!metaRole) {
          try {
            const [tRes, cRes] = await Promise.all([
              supabase.from("trainer").select("id").eq("id", userId).maybeSingle(),
              supabase.from("customer").select("id").eq("id", userId).maybeSingle(),
            ]);

            if (tRes.data?.id) detectedRole = "trainer";
            else if (cRes.data?.id) detectedRole = "customer";

            console.log("[routeByRole] detectedRole from tables:", detectedRole);
          } catch (e) {
            console.log("[routeByRole] detect role from trainer/customer error:", e);
          }
        }

        // Tidak ada profile, tidak ada metaRole, dan tidak terdeteksi di trainer/customer → benar2 user baru
        if (!metaRole && !detectedRole) {
          console.log("[routeByRole] redirect -> /signup/role?from=", from);
          return signupRolePath();
        }

        // Ada metaRole atau detectedRole → pakai salah satu
        role = (metaRole ?? detectedRole)!;

        const email =
          user.email ?? meta.email ?? meta.user_email ?? meta.mail ?? null;
        const full_name =
          meta.full_name ??
          meta.name ??
          meta.user_name ??
          meta.given_name ??
          null;
        const avatar_url = meta.avatar_url ?? meta.picture ?? null;
        const phone = meta.phone ?? null;
        const gender = meta.gender ?? null;
        const address = meta.address ?? null;
        const country = meta.country ?? null;
        const province = meta.province ?? null;
        const city = meta.city ?? null;
        const district = meta.district ?? null;
        const village = meta.village ?? null;
        const postal_code = meta.postal_code ?? null;
        const address_detail = meta.address_detail ?? null;

        console.log("[routeByRole] insert profile row (resolved role):", role);

        // Kalau sebelumnya metaRole kosong tapi kita berhasil detect dari tabel trainer/customer → sync ke metadata
        if (!metaRole) {
          try {
            await supabase.auth.updateUser({
              data: {
                ...meta,
                role,
              },
            });
          } catch (e) {
            console.log("[routeByRole] updateUser role sync error:", e);
          }
        }

        await supabase.from("profiles").upsert(
          {
            id: userId,
            role,
            email,
            full_name,
            avatar_url,
            phone,
            gender,
            address,
            country,
            province,
            city,
            district,
            village,
            postal_code,
            address_detail,
          },
          { onConflict: "id" }
        );
      } else {
        // 2) SUDAH ADA ROW PROFILES
        const profileRole = profileRow.role as "customer" | "trainer" | null;
        const hasProfileRole =
          profileRole === "trainer" || profileRole === "customer";

        if (hasProfileRole) {
          // ✅ Sudah punya role jelas di profiles → PAKAI INI (ini case kamu)
          role = profileRole!;
          console.log("[routeByRole] pakai role dari profiles:", role);

          // Cek apakah data profile kurang lengkap tapi ada di metadata
          const needsSync =
            (!profileRow.province && meta.province) ||
            (!profileRow.city && meta.city) ||
            (!profileRow.phone && meta.phone) ||
            (!profileRow.gender && meta.gender);

          if (needsSync) {
            console.log("[routeByRole] sync missing profile data from meta");
            await supabase
              .from("profiles")
              .update({
                phone: profileRow.phone ?? meta.phone ?? null,
                gender: profileRow.gender ?? meta.gender ?? null,
                country: profileRow.country ?? meta.country ?? null,
                province: profileRow.province ?? meta.province ?? null,
                city: profileRow.city ?? meta.city ?? null,
                district: profileRow.district ?? meta.district ?? null,
                village: profileRow.village ?? meta.village ?? null,
                postal_code: profileRow.postal_code ?? meta.postal_code ?? null,
                address_detail: profileRow.address_detail ?? meta.address_detail ?? null,
                address: profileRow.address ?? meta.address ?? null,
              })
              .eq("id", userId);
          }
        } else if (metaRole) {
          // Profile ada tapi role null, metadata punya role → sinkronkan
          role = metaRole;

          const email =
            profileRow.email ??
            user.email ??
            meta.email ??
            meta.user_email ??
            meta.mail ??
            null;
          const full_name =
            profileRow.full_name ??
            meta.full_name ??
            meta.name ??
            meta.user_name ??
            meta.given_name ??
            null;
          const avatar_url =
            profileRow.avatar_url ??
            meta.avatar_url ??
            meta.picture ??
            null;

          console.log("[routeByRole] update profile row dengan metaRole:", role);

          await supabase
            .from("profiles")
            .update({
              role,
              email,
              full_name,
              avatar_url,
              phone: meta.phone ?? null,
              gender: meta.gender ?? null,
              address: meta.address ?? null,
              country: meta.country ?? null,
              province: meta.province ?? null,
              city: meta.city ?? null,
              district: meta.district ?? null,
              village: meta.village ?? null,
              postal_code: meta.postal_code ?? null,
              address_detail: meta.address_detail ?? null,
            })
            .eq("id", userId);
        } else {
          // Profile ada tapi tanpa role & metadata juga tidak punya → user belum pilih role
          console.log(
            "[routeByRole] profile ada tapi role kosong & meta kosong → /signup/role"
          );
          return signupRolePath();
        }
      }
    } catch (e) {
      console.log("[routeByRole] catch:", e);

      // Kalau tetap gagal baca profiles:
      // - jika tidak ada role di metadata → paksa pilih role
      if (!metaRole) {
        return signupRolePath();
      }

      // - kalau metadata punya role → pakai metaRole & coba sync profiles (best effort)
      role = metaRole;
      const email =
        user.email ?? meta.email ?? meta.user_email ?? meta.mail ?? null;
      const full_name =
        meta.full_name ??
        meta.name ??
        meta.user_name ??
        meta.given_name ??
        null;
      const avatar_url =
        meta.avatar_url ??
        meta.picture ??
        null;

      try {
        await supabase.from("profiles").upsert(
          {
            id: userId,
            role,
            email,
            full_name,
            avatar_url,
          },
          { onConflict: "id" }
        );
      } catch (e2) {
        console.log("[routeByRole] upsert profiles in catch error:", e2);
      }
    }
    try {
      const tableName = role === "trainer" ? "trainer" : "customer";
      const { data: roleRow, error: roleErr } = await supabase
        .from(tableName)
        .select("is_active")
        .eq("id", userId)
        .maybeSingle();

      if (!roleErr && roleRow && roleRow.is_active === false) {
        // Sign out supaya sesi tidak jalan
        await supabase.auth.signOut();

        const err: any = new Error("INACTIVE_ACCOUNT");
        err.code = "INACTIVE_ACCOUNT";
        err.role = role;
        throw err; // BIARKAN NAIK KE CALLER
      }
    } catch (e: any) {
      // Kalau error-nya INACTIVE_ACCOUNT → teruskan ke caller
      if (e?.code === "INACTIVE_ACCOUNT" || e?.message === "INACTIVE_ACCOUNT") {
        throw e;
      }

      // Selain itu baru dianggap error biasa (misal network / query error)
      console.log("[routeByRole] check is_active error:", e);
    }

    // Pastikan tabel role spesifik (trainer / customer) ready
    try {
      void ensureRoleRecord(userId, role);
    } catch (e) {
      console.log("[routeByRole] ensureRoleRecord err:", e);
    }

    // Cek apakah profil sudah lengkap (minimal phone & gender)
    // Jika belum, arahkan ke halaman profil completion (step 2)
    try {
      const { data: profCheck } = await supabase
        .from("profiles")
        .select("phone, gender")
        .eq("id", userId)
        .maybeSingle();
      if (!profCheck?.phone || !profCheck?.gender) {
        console.log("[routeByRole] Profile incomplete, redirecting to completion");
        return `/signup?role=${role}&from=oauth`;
      }
    } catch (e) {
      console.log("[routeByRole] Profile completion check error:", e);
    }

    return role === "trainer" ? "/trainer" : "/customer";
  }

  const handleLoginWithApple = async () => {
    setErrorText(null);
    setShowResend(false);

    try {
      setLoading(true);

      // =======================
      // iOS → Native Apple Sign In
      // =======================
      if (Platform.OS === "ios") {
        try {
          const credential = await AppleAuthentication.signInAsync({
            requestedScopes: [
              AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
              AppleAuthentication.AppleAuthenticationScope.EMAIL,
            ],
          });

          if (!credential.identityToken) {
            throw new Error("Tidak ada identityToken dari Apple.");
          }

          // Login ke Supabase pakai idToken dari Apple
          const {
            data: signData,
            error: signErr,
          } = await supabase.auth.signInWithIdToken({
            provider: "apple",
            token: credential.identityToken,
          });

          if (signErr) {
            await logErrorToServer({
              error: signErr,
              tag: "Login:Apple:signInWithIdToken",
            });
            setErrorText("Gagal login dengan Apple.");
            return;
          }

          console.log(credential);

          // Optionally simpan nama (Apple hanya kirim sekali di first sign-in)
          if (credential.fullName) {
            const parts: string[] = [];
            if (credential.fullName.givenName) parts.push(credential.fullName.givenName);
            if (credential.fullName.middleName) parts.push(credential.fullName.middleName);
            if (credential.fullName.familyName) parts.push(credential.fullName.familyName);

            const fullName = parts.join(" ");

            try {
              await supabase.auth.updateUser({
                data: {
                  full_name: fullName || undefined,
                  given_name: credential.fullName.givenName ?? undefined,
                  family_name: credential.fullName.familyName ?? undefined,
                },
              });
            } catch (e) {
              console.log("[Apple] updateUser ignore error:", e);
            }
          }

          // Ambil user & routeByRole
          const { data: userData, error: userErr } = await supabase.auth.getUser();
          if (userErr || !userData.user) {
            await logErrorToServer({
              error: userErr ?? new Error("User kosong setelah Apple signInWithIdToken"),
              tag: "Login:Apple:getUser",
            });
            setErrorText("Gagal mendapatkan data user.");
            return;
          }

          const user = userData.user;
          console.log("[Apple OAuth] signed in user:", user.id);

          await keepOnlyActiveUserSlice();

          // from='oauth' supaya kalau belum punya role → /signup/role?from=oauth
          const path = await routeByRole(user.id, "customer", "oauth", "apple");
          safeNavigate(path);
          return;
        } catch (e: any) {
          if (e?.code === "ERR_REQUEST_CANCELED") {
            setErrorText("Login dengan Apple dibatalkan.");
            return;
          }
          await logErrorToServer({
            error: e,
            tag: "Login:Apple:nativeSignIn(catch)",
          });
          setErrorText(e?.message ?? "Terjadi kesalahan saat login dengan Apple.");
          return;
        } finally {
          setLoading(false);
        }
      }

      // =======================
      // Non-iOS → fallback OAuth (web / android)
      // =======================
      const redirectTo = emailRedirectTo;

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "apple",
        options: {
          redirectTo,
          skipBrowserRedirect: Platform.OS !== "web",
        },
      });

      if (error) {
        await logErrorToServer({
          error,
          tag: "Login:handleLoginWithApple(signInWithOAuth)",
        });
        setErrorText("Gagal memulai login dengan Apple. Coba lagi.");
        return;
      }

      if (Platform.OS === "web") {
        if (data?.url) {
          window.location.href = data.url;
        } else {
          setErrorText("Tidak dapat membuka halaman login Apple.");
        }
        return;
      }

      if (!data?.url) {
        setErrorText("Tidak dapat membuka halaman login Apple.");
        return;
      }

      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);

      if (result.type !== "success" || !result.url) {
        if (result.type === "dismiss") {
          setErrorText("Login dengan Apple dibatalkan.");
        } else {
          setErrorText("Login dengan Apple tidak selesai.");
        }
        return;
      }

      console.log("[Apple OAuth] final URL:", result.url);

      const parsed = parseSupabaseAuthUrl(result.url);

      if (parsed.error) {
        setErrorText(parsed.error_description || parsed.error);
        return;
      }

      let { access_token, refresh_token, code } = parsed;

      if (!access_token && !refresh_token && code) {
        console.log("[Apple OAuth] exchangeCodeForSession with code:", code);
        const { data: exData, error: exErr } =
          await supabase.auth.exchangeCodeForSession(code);

        if (exErr) {
          await logErrorToServer({
            error: exErr,
            tag: "Login:Apple:exchangeCodeForSession",
          });
          setErrorText("Gagal menukarkan code login Apple.");
          return;
        }

        access_token = exData.session?.access_token ?? undefined;
        refresh_token = exData.session?.refresh_token ?? undefined;
      }

      if (!access_token || !refresh_token) {
        setErrorText("Callback Apple tidak mengandung token login.");
        return;
      }

      const { error: setErr } = await supabase.auth.setSession({
        access_token,
        refresh_token,
      });

      if (setErr) {
        await logErrorToServer({
          error: setErr,
          tag: "Login:Apple:setSession",
        });
        setErrorText("Gagal mengatur sesi login Apple.");
        return;
      }

      const { data: userData, error: userErr } = await supabase.auth.getUser();
      if (userErr || !userData.user) {
        await logErrorToServer({
          error: userErr ?? new Error("User kosong setelah Apple setSession"),
          tag: "Login:Apple:getUser",
        });
        setErrorText("Gagal mendapatkan data user.");
        return;
      }

      const user = userData.user;
      console.log("[Apple OAuth] signed in user (non-iOS):", user.id);

      await keepOnlyActiveUserSlice();

      const path = await routeByRole(user.id, "customer", "oauth", "apple");
      safeNavigate(path);
    } catch (e: any) {
      if (e?.code === "INACTIVE_ACCOUNT" || e?.message === "INACTIVE_ACCOUNT") {
        setErrorText("Akun kamu sudah dinonaktifkan. Silakan hubungi support MyCoach untuk re-aktivasi.");
        return;
      }
      await logErrorToServer({
        error: e,
        tag: "Login:handleLoginWithApple(outerCatch)",
      });
      setErrorText(e?.message ?? "Terjadi kesalahan saat login dengan Apple.");
    } finally {
      setLoading(false);
    }
  };



  const handleLoginWithGoogle = async () => {
    setErrorText(null);
    setShowResend(false);

    try {
      setLoading(true);

      const redirectTo = emailRedirectTo; // "my-coach://callback" di native

      // Mulai flow OAuth Google via Supabase
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          skipBrowserRedirect: Platform.OS !== "web", // web biarkan normal
          queryParams: {
            access_type: "offline",
            prompt: "consent",
          },
        },
      });

      if (error) {
        logErrorToServer({
          error,
          tag: "Login:handleLoginWithGoogle(signInWithOAuth)",
        });
        setErrorText("Gagal memulai login dengan Google. Coba lagi.");
        return;
      }

      // ==== Web: pakai redirect biasa ====
      if (Platform.OS === "web") {
        if (data?.url) {
          // biarkan browser handle redirect
          window.location.href = data.url;
        } else {
          setErrorText("Tidak dapat membuka halaman login Google.");
        }
        return;
      }

      // ==== Native (Android/iOS): pakai WebBrowser ====
      if (!data?.url) {
        setErrorText("Tidak dapat membuka halaman login Google.");
        return;
      }

      const result = await WebBrowser.openAuthSessionAsync(
        data.url,
        redirectTo
      );

      if (result.type !== "success" || !result.url) {
        if (result.type === "dismiss") {
          setErrorText("Login dengan Google dibatalkan.");
        } else {
          setErrorText("Login dengan Google tidak selesai.");
        }
        return;
      }

      console.log("[Google OAuth] final URL:", result.url);

      // Parse URL callback dari Supabase
      const parsed = parseSupabaseAuthUrl(result.url);

      if (parsed.error) {
        setErrorText(parsed.error_description || parsed.error);
        return;
      }

      let { access_token, refresh_token, code } = parsed;

      // Flow: ?code=... → exchangeCodeForSession (kalau Supabase kirim code saja)
      if (!access_token && !refresh_token && code) {
        console.log("[Google OAuth] exchangeCodeForSession with code:", code);
        const { data: exData, error: exErr } =
          await supabase.auth.exchangeCodeForSession(code);
        if (exErr) {
          await logErrorToServer({
            error: exErr,
            tag: "Login:Google:exchangeCodeForSession",
          });
          setErrorText("Gagal menukarkan code login Google.");
          return;
        }
        access_token = exData.session?.access_token ?? undefined;
        refresh_token = exData.session?.refresh_token ?? undefined;
      }

      if (!access_token || !refresh_token) {
        setErrorText("Callback Google tidak mengandung token login.");
        return;
      }

      // Set session Supabase
      const { error: setErr } = await supabase.auth.setSession({
        access_token,
        refresh_token,
      });

      if (setErr) {
        await logErrorToServer({
          error: setErr,
          tag: "Login:Google:setSession",
        });
        setErrorText("Gagal mengatur sesi login Google.");
        return;
      }

      // Ambil user & route by role
      const { data: userData, error: userErr } = await supabase.auth.getUser();
      if (userErr || !userData.user) {
        await logErrorToServer({
          error: userErr ?? new Error("User kosong setelah Google setSession"),
          tag: "Login:Google:getUser",
        });
        setErrorText("Gagal mendapatkan data user.");
        return;
      }

      const user = userData.user;
      console.log("[Google OAuth] signed in user:", user.id);

      await keepOnlyActiveUserSlice();

      // ⚠️ Di sini source='oauth' → kalau belum ada role, diarahkan ke /signup/role?from=oauth
      const path = await routeByRole(user.id, "customer", "oauth", "google");
      safeNavigate(path);
    } catch (e: any) {
      if (e?.code === "INACTIVE_ACCOUNT" || e?.message === "INACTIVE_ACCOUNT") {
        setErrorText("Akun kamu sudah dinonaktifkan. Silakan hubungi support MyCoach untuk re-aktivasi.");
        return;
      }
      await logErrorToServer({
        error: e,
        tag: "Login:handleLoginWithGoogle(catch)",
      });
      setErrorText(e?.message ?? "Terjadi kesalahan saat login dengan Google.");
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async () => {
    setErrorText(null);
    setShowResend(false);

    if (!email.trim() || !password) {
      setErrorText("Email & password wajib diisi.");
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        const m = String(error.message || "").toLowerCase();

        // ---- klasifikasi pesan yang lebih akurat ----
        // beberapa variasi pesan dari GoTrue
        const notConfirmed =
          m.includes("email not confirmed") ||
          m.includes("confirm your email") ||
          m.includes("email needs to be confirmed") ||
          m.includes("email not verified");

        const invalidCreds =
          m.includes("invalid login credentials") ||
          m.includes("invalid email or password") ||
          m.includes("invalid credentials") ||
          m.includes("invalid password");

        if (notConfirmed) {
          setErrorText("Email belum terverifikasi.");
          setShowResend(true);
          return;
        }
        if (invalidCreds) {
          setErrorText("Salah email/password.");
          return;
        }

        logErrorToServer({
          error: error,
          tag: "Login:handleLogin"
        });
        return;
      }

      const user = data.user;
      if (!user) {
        throw new Error("User tidak ditemukan.")
      };
      if (!user.email_confirmed_at) {
        setErrorText("Email belum terverifikasi. Klik tombol di bawah untuk kirim ulang link.");
        setShowResend(true);
        return;
      }
      console.log("[handleLogin] signed in user:", user.id);

      await keepOnlyActiveUserSlice();

      const path = await routeByRole(user.id);
      safeNavigate(path);
      return;
    } catch (e: any) {
      if (e?.code === "INACTIVE_ACCOUNT" || e?.message === "INACTIVE_ACCOUNT") {
        setErrorText("Akun kamu sudah dinonaktifkan. Silakan hubungi support MyCoach untuk re-aktivasi.");
        return;
      }

      const msg = String(e?.message ?? "").toLowerCase();
      const likelyUnverified =
        e?.status === 400 ||
        msg.includes("invalid login credentials") ||
        msg.includes("email not confirmed");

      if (likelyUnverified) {
        setErrorText("Email belum terverifikasi atau password salah. Jika belum verifikasi, kirim ulang link di bawah.");
        setShowResend(true);
      } else {
        setErrorText(e?.message ?? "Gagal login. Coba lagi.");
      }
    } finally {
      setLoading(false);
    }
  };

  async function loadShadowRT(): Promise<string | null> {
    try {
      const raw = await SecureStore.getItemAsync("sb_rt_shadow_v1");
      if (!raw) return null;
      const obj = raw.trim().startsWith("{") ? JSON.parse(raw) : { rt: raw };
      return typeof obj.rt === "string" && obj.rt.length > 0 ? obj.rt : null;
    } catch { return null; }
  }

  /** Login via biometrik menggunakan refresh_token tersimpan */
  const handleBiometric = async () => {
    setErrorText(null);
    try {
      const available = await isBiometricAvailable();
      if (!available) {
        setErrorText("Biometrik tidak tersedia / belum diaktifkan di perangkat ini.");
        return;
      }

      const ok = await promptBiometricOnce(`Login dengan ${bioLabel}`);
      if (!ok.success) return;

      setLoading(true);
      let refreshToken = await loadBiometricRefreshToken(); // baca PROTECTED dulu
      if (!refreshToken) {
        setErrorText(`Tidak menemukan token ${bioLabel}. Aktifkan kembali di Settings.`);
        setBioReady(false);
        return;
      }

      let res = await supabase.auth.refreshSession({ refresh_token: refreshToken });
      if (res.error) {
        const msg = String(res.error.message || "").toLowerCase();
        // Jika PROTECTED gagal (basi), coba SHADOW
        if (msg.includes("invalid refresh token") || msg.includes("not found")) {
          const shadow = await loadShadowRT();
          if (shadow && shadow !== refreshToken) {
            res = await supabase.auth.refreshSession({ refresh_token: shadow });
            if (!res.error) {
              // sukses dengan SHADOW → sinkronkan keduanya agar fresh
              const newRt = res.data.session?.refresh_token;
              if (newRt) {
                await setBiometricRefreshTokenSilentlyIfEnabled(newRt);
                await setBiometricProtectedTokenSilently(newRt);
              }
            }
          }
        }
      }
      if (res.error) throw res.error;

      // lanjut verifikasi, routeByRole, safe navigate seperti sebelumnya…
      const ures = await supabase.auth.getUser();
      const user = ures.data.user;
      if (!user) throw new Error("Gagal mendapatkan user setelah refresh session.");
      if (!user.email_confirmed_at) {
        setErrorText("Email belum terverifikasi. Coba login biasa atau kirim ulang link verifikasi.");
        setShowResend(true);
        return;
      }

      await keepOnlyActiveUserSlice();

      const path = await routeByRole(user.id);
      setLoading(false);
      registerPushToken().catch(() => {});
      Promise.resolve().then(() => router.replace(path));
    } catch (e: any) {
      if (e?.code === "INACTIVE_ACCOUNT" || e?.message === "INACTIVE_ACCOUNT") {
        setErrorText("Akun kamu sudah dinonaktifkan. Silakan hubungi support MyCoach untuk re-aktivasi.");
        setBioReady(false);
        return;
      }
      const msg = String(e?.message ?? "").toLowerCase();
      if (msg.includes("invalid refresh token") || msg.includes("not found")) {
        setErrorText(`Token ${bioLabel} sudah tidak berlaku. Nonaktifkan lalu aktifkan ulang di Settings.`);
        setBioReady(false);
      } else {
        setErrorText(e?.message ?? "Gagal login via biometrik.");
      }
    } finally {
      setLoading(false);
    }
  };


  return (
    <LinearGradient colors={themeColors.gradient} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }}>
        {/* Floating Theme Toggle Row */}
        <View className="w-full flex-row justify-end px-6 pt-2">
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={toggleTheme}
            className="rounded-full p-2.5 border"
            style={{
              backgroundColor: theme === "light" ? "rgba(240, 240, 240, 0.9)" : "rgba(30, 30, 30, 0.8)",
              borderColor: theme === "light" ? "rgba(0, 0, 0, 0.1)" : "rgba(255, 255, 255, 0.1)",
            }}
          >
            {theme === "light" ? (
              <MoonIcon size={wp("5%")} color="#D6B24E" />
            ) : (
              <SunIcon size={wp("5%")} color="#D6B24E" />
            )}
          </TouchableOpacity>
        </View>

        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "center" }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <View className="justify-center items-center" style={{ paddingHorizontal: wp("7%"), paddingVertical: hp("2%") }}>
              {/* Logo */}
              <AnimatedContainer style={h}>
                <View className="items-center" style={{ marginBottom: hp("4%") }}>
                  <LogoMark size={wp("25%")} />
                </View>
              </AnimatedContainer>

              {/* Error inline */}
              {errorText && (
                <Text className="text-red-500 mb-2 text-center" style={{ width: wp("85%") }}>
                  {errorText}
                </Text>
              )}

              {showResend && (
                <TouchableOpacity
                  onPress={handleResend}
                  disabled={loading || !email.trim()}
                  style={{ width: wp("85%"), alignSelf: "center", marginBottom: 8 }}
                  activeOpacity={0.8}
                >
                  <View
                    style={{
                      paddingVertical: 10,
                      borderRadius: 9999,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: "#C79B44",
                      opacity: loading ? 0.7 : 1,
                    }}
                  >
                    <Text className="text-white font-semibold">Kirim Ulang Email Verifikasi</Text>
                  </View>
                </TouchableOpacity>
              )}

              {/* Email */}
              <AnimatedContainer style={f1}>
                <TextInput
                  placeholder="Enter your email"
                  placeholderTextColor={theme === "light" ? "#7C7257" : "#d3c49c"}
                  className={`border ${theme === "light" ? "bg-[#F3F4F6] border-[#E5E7EB] text-[#1F2937]" : "bg-[#1C1B1B] border-[#C79B44] text-[#F3E8C9]"}`}
                  style={{
                    borderRadius: wp("3%"),
                    paddingHorizontal: wp("4%"),
                    paddingVertical: hp("1.8%"),
                    fontSize: RFValue(15),
                    marginBottom: hp("2%"),
                    width: wp("85%"),
                  }}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  value={email}
                  onChangeText={setEmail}
                  returnKeyType="next"
                />
              </AnimatedContainer>

              {/* Password */}
              <AnimatedContainer style={f2}>
                <View className="relative w-[100%]">
                  <TextInput
                    placeholder="Enter your password"
                    placeholderTextColor={theme === "light" ? "#7C7257" : "#d3c49c"}
                    secureTextEntry={!visible}
                    className={`border ${theme === "light" ? "bg-[#F3F4F6] border-[#E5E7EB] text-[#1F2937]" : "bg-[#1C1B1B] border-[#C79B44] text-[#F3E8C9]"}`}
                    style={{
                      borderRadius: wp("3%"),
                      paddingHorizontal: wp("4%"),
                      paddingVertical: hp("1.8%"),
                      fontSize: RFValue(15),
                      marginBottom: hp("1%"),
                      width: "100%",
                    }}
                    value={password}
                    onChangeText={setPassword}
                    returnKeyType="go"
                    onSubmitEditing={handleLogin}
                  />
                  <TouchableOpacity
                    className="absolute right-4 top-5"
                    onPress={() => setVisible((prev) => !prev)}
                  >
                    {visible ? (
                      <EyeIcon size={RFValue(20)} color={theme === "light" ? "#7C7257" : "#E5C880"} />
                    ) : (
                      <EyeOffIcon size={RFValue(20)} color={theme === "light" ? "#7C7257" : "#E5C880"} />
                    )}
                  </TouchableOpacity>
                </View>

                <TouchableOpacity onPress={() => router.push("/forgotpassword")}>
                  <Text
                    className={`text-right ${theme === "light" ? "text-[#92700E]" : "text-[#E5C880]"}`}
                    style={{ fontSize: RFValue(12), width: wp("85%") }}
                  >
                    Forgot Password?
                  </Text>
                </TouchableOpacity>
              </AnimatedContainer>

              {/* Button + Fingerprint icon */}
              <AnimatedContainer style={btn}>
                <View className="flex-row items-center" style={{ marginTop: hp("3%"), gap: wp("2%") }}>
                  <TouchableOpacity activeOpacity={0.9} onPress={handleLogin} disabled={loading}>
                    <LinearGradient
                      colors={["#FFD700", "#DAA520", "#B8860B"]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={{
                        alignItems: "center",
                        width: wp("85%"),
                        paddingVertical: hp("1.8%"),
                        borderRadius: wp("8%"),
                        shadowColor: "#000",
                        shadowOffset: { width: 0, height: 2 },
                        shadowOpacity: 0.25,
                        shadowRadius: 3.5,
                        elevation: 5,
                        opacity: loading ? 0.7 : 1,
                      }}
                    >
                      <Text className="text-white font-semibold" style={{ fontSize: RFValue(15) }}>
                        {loading ? "LOADING..." : "LOGIN"}
                      </Text>
                    </LinearGradient>
                  </TouchableOpacity>
                </View>
                {/* Divider OR */}
                <View
                  style={{
                    marginTop: hp("3%"),
                    width: wp("85%"),
                    flexDirection: "row",
                    alignItems: "center",
                    alignSelf: "center",
                  }}
                >
                  <View style={{ flex: 1, height: 1, backgroundColor: theme === "light" ? "#D1D5DB" : "#3F3F3F" }} />
                  <Text
                    style={{
                      marginHorizontal: 10,
                      color: theme === "light" ? "#92700E" : "#C79B44",
                      fontSize: RFValue(12),
                      letterSpacing: 1,
                    }}
                  >
                    OR
                  </Text>
                  <View style={{ flex: 1, height: 1, backgroundColor: theme === "light" ? "#D1D5DB" : "#3F3F3F" }} />
                </View>

                {Platform.OS === "android" && (
                  <View style={{ marginTop: hp("2%"), width: wp("85%"), alignSelf: "center" }}>
                    <TouchableOpacity
                      activeOpacity={0.9}
                      onPress={handleLoginWithGoogle}
                      disabled={loading}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "center",
                        paddingVertical: hp("1.6%"),
                        borderRadius: wp("8%"),
                        borderWidth: 1,
                        borderColor: theme === "light" ? "#D1D5DB" : "#C79B44",
                        backgroundColor: theme === "light" ? "#FFFFFF" : "#1C1B1B",
                        opacity: loading ? 0.7 : 1,
                      }}
                    >
                      {/* Google Logo representation */}
                      <View
                        style={{
                          width: 22,
                          height: 22,
                          borderRadius: 11,
                          backgroundColor: "#FFF",
                          alignItems: "center",
                          justifyContent: "center",
                          marginRight: 8,
                        }}
                      >
                        <Text style={{ fontWeight: "bold", color: "#4285F4", fontSize: 14 }}>G</Text>
                      </View>

                      <Text
                        style={{
                          color: theme === "light" ? "#374151" : "#F3E8C9",
                          fontSize: RFValue(14),
                          fontWeight: "600",
                        }}
                      >
                        Continue with Google
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
                {Platform.OS === "ios" && (
                  <View
                    style={{
                      marginTop: hp("1.5%"),
                      width: wp("85%"),
                      alignSelf: "center",
                    }}
                  >
                    <TouchableOpacity
                      activeOpacity={0.9}
                      onPress={handleLoginWithApple}
                      disabled={loading}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "center",
                        paddingVertical: hp("1.6%"),
                        borderRadius: wp("8%"),
                        borderWidth: 1,
                        borderColor: theme === "light" ? "#1F2937" : "#C79B44",
                        backgroundColor: "#000",
                        opacity: loading ? 0.7 : 1,
                      }}
                    >
                      {/* Apple Logo representation */}
                      <View
                        style={{
                          width: 22,
                          height: 22,
                          borderRadius: 11,
                          backgroundColor: "#000",
                          alignItems: "center",
                          justifyContent: "center",
                          marginRight: 8,
                        }}
                      >
                        <Text style={{ color: "#FFF", fontSize: 18 }}></Text>
                      </View>

                      <Text
                        style={{
                          color: "#F3E8C9",
                          fontSize: RFValue(14),
                          fontWeight: "600",
                        }}
                      >
                        Continue with Apple
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </AnimatedContainer>

              {/* Footer */}
              <View className="items-center" style={{ marginTop: hp("5%") }}>
                <Text className={theme === "light" ? "text-[#6B7280] text-center" : "text-gray-400 text-center"} style={{ fontSize: RFValue(12) }}>
                  Don’t have an account?{" "}
                  <Text onPress={() => router.replace("/signup/role")} className={theme === "light" ? "text-[#92700E] font-semibold" : "text-[#E5C880] font-semibold"}>Register here</Text>
                </Text>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
}
