import React, { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
} from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { LogoMark } from "@ui/LogoMark";
import { AnimatedContainer, useFadeSlide } from "@ui/Ani";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { RFValue } from "react-native-responsive-fontsize";
import { supabase } from "@lib/supabase";
import { useFocusEffect } from "expo-router";
import { registerPushToken } from "@lib/auth/registerPushToken";
import { logErrorToServer } from "@lib/errorLogger";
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

// Figma Design Tokens
const C = {
  bg: "#0A0A0A",
  surface: "#1C1C1C",
  surfaceAlt: "#262626",
  border: "#404040",
  borderFocus: "#EFD36A",
  primary: "#EFD36A",
  primaryHover: "#C7B058",
  textPrimary: "#FFFFFF",
  textSecondary: "#9E9E9E",
  textMuted: "#757575",
  placeholder: "#757575",
  error: "#E56D61",
  success: "#2AC659",
  link: "#EFD36A",
  divider: "#262626",
};

const F = {
  heading: "Bebas Neue",
  body: "Open Sauce One",
};

const EyeIcon = ({ size = 20, color = C.textMuted }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M1.5 12s3.5-6.5 10.5-6.5S22.5 12 22.5 12s-3.5 6.5-10.5 6.5S1.5 12 1.5 12z"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path d="M12 15a3 3 0 100-6 3 3 0 000 6z" fill={color} />
  </Svg>
);

const EyeOffIcon = ({ size = 20, color = C.textMuted }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M3 3l18 18" stroke={color} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
    <Path
      d="M10.5 10.5A3 3 0 0113.5 13.5M9.3 5.6A10.45 10.45 0 0112 5.5C19 5.5 22.5 12 22.5 12a11.17 11.17 0 01-4.67 4.67M5.63 5.63A10.86 10.86 0 001.5 12s3.5 6.5 10.5 6.5a10.9 10.9 0 004.37-.87"
      stroke={color}
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const FingerIcon = ({ size = 22, color = C.primary }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 1C8.5 1 5.5 3.5 5.5 7v5M12 1c3.5 0 6.5 2.5 6.5 6v5M8 12a4 4 0 008 0V7a4 4 0 00-8 0v5zM12 16v5M9 21h6"
      stroke={color}
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const GoogleIcon = ({ size = 18 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
    <Path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
    <Path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
    <Path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
  </Svg>
);

export default function SignIn() {
  const h = useFadeSlide(0, 10, 350);
  const f1 = useFadeSlide(60, 14, 400);
  const f2 = useFadeSlide(120, 16, 400);
  const btn = useFadeSlide(180, 20, 400);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [showResend, setShowResend] = useState(false);
  const [emailFocused, setEmailFocused] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);

  const [bioAvailable, setBioAvailable] = useState(false);
  const [bioReady, setBioReady] = useState(false);
  const [bioKind, setBioKind] = useState<"face" | "fingerprint" | "iris" | "unknown">("unknown");
  const bioLabel = kindToLabel(bioKind);

  const emailRedirectTo = useMemo(() => {
    if (Platform.OS === "web") {
      return (typeof window !== "undefined" ? window.location.origin : "") + "/callback";
    }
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
        logErrorToServer({ error, tag: "SignIn:handleResend" });
        return;
      }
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
          (v) => { clearTimeout(t); resolve(v); },
          (e) => { clearTimeout(t); reject(e); }
        );
      });
    }

    let role: "customer" | "trainer" = fallbackRole;

    const { data: ures, error: uErr } = await supabase.auth.getUser();
    if (uErr || !ures.user) return "/sign-in";

    const user = ures.user;
    const meta: any = user.user_metadata || {};
    const metaRole: "customer" | "trainer" | null =
      meta.role === "customer" || meta.role === "trainer" ? meta.role : null;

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
        logErrorToServer({ error: profRes.error, tag: "SignIn:routeByRole(profiles)" });
        throw profRes.error;
      }

      const profileRow = profRes.data as any | null;

      if (!profileRow) {
        let detectedRole: "trainer" | "customer" | null = null;
        if (!metaRole) {
          try {
            const [tRes, cRes] = await Promise.all([
              supabase.from("trainer").select("id").eq("id", userId).maybeSingle(),
              supabase.from("customer").select("id").eq("id", userId).maybeSingle(),
            ]);
            if (tRes.data?.id) detectedRole = "trainer";
            else if (cRes.data?.id) detectedRole = "customer";
          } catch (e) { /* ignore */ }
        }

        if (!metaRole && !detectedRole) return signupRolePath();

        role = (metaRole ?? detectedRole)!;

        if (!metaRole) {
          try {
            await supabase.auth.updateUser({ data: { ...meta, role } });
          } catch (e) { /* ignore */ }
        }

        await supabase.from("profiles").upsert({
          id: userId, role,
          email: user.email ?? meta.email ?? null,
          full_name: meta.full_name ?? meta.name ?? null,
          avatar_url: meta.avatar_url ?? meta.picture ?? null,
          phone: meta.phone ?? null,
          gender: meta.gender ?? null,
        }, { onConflict: "id" });
      } else {
        const profileRole = profileRow.role as "customer" | "trainer" | null;
        const hasProfileRole = profileRole === "trainer" || profileRole === "customer";

        if (hasProfileRole) {
          role = profileRole!;
          const needsSync =
            (!profileRow.province && meta.province) ||
            (!profileRow.city && meta.city) ||
            (!profileRow.phone && meta.phone) ||
            (!profileRow.gender && meta.gender);
          if (needsSync) {
            await supabase.from("profiles").update({
              phone: profileRow.phone ?? meta.phone ?? null,
              gender: profileRow.gender ?? meta.gender ?? null,
              province: profileRow.province ?? meta.province ?? null,
              city: profileRow.city ?? meta.city ?? null,
            }).eq("id", userId);
          }
        } else if (metaRole) {
          role = metaRole;
          await supabase.from("profiles").update({
            role,
            email: profileRow.email ?? user.email ?? null,
            full_name: profileRow.full_name ?? meta.full_name ?? null,
          }).eq("id", userId);
        } else {
          return signupRolePath();
        }
      }
    } catch (e: any) {
      if (!metaRole) return signupRolePath();
      role = metaRole;
      try {
        await supabase.from("profiles").upsert({
          id: userId, role,
          email: user.email ?? meta.email ?? null,
          full_name: meta.full_name ?? meta.name ?? null,
        }, { onConflict: "id" });
      } catch (e2) { /* ignore */ }
    }

    try {
      const tableName = role === "trainer" ? "trainer" : "customer";
      const { data: roleRow, error: roleErr } = await supabase
        .from(tableName).select("is_active").eq("id", userId).maybeSingle();
      if (!roleErr && roleRow && roleRow.is_active === false) {
        await supabase.auth.signOut();
        const err: any = new Error("INACTIVE_ACCOUNT");
        err.code = "INACTIVE_ACCOUNT";
        err.role = role;
        throw err;
      }
    } catch (e: any) {
      if (e?.code === "INACTIVE_ACCOUNT" || e?.message === "INACTIVE_ACCOUNT") throw e;
    }

    try { void ensureRoleRecord(userId, role); } catch (e) { /* ignore */ }

    try {
      const { data: profCheck } = await supabase
        .from("profiles").select("phone, gender").eq("id", userId).maybeSingle();
      if (!profCheck?.phone || !profCheck?.gender) {
        return `/signup?role=${role}&from=oauth`;
      }
    } catch (e) { /* ignore */ }

    return role === "trainer" ? "/trainer" : "/customer";
  }

  const handleLoginWithApple = async () => {
    setErrorText(null);
    setShowResend(false);
    try {
      setLoading(true);
      if (Platform.OS === "ios") {
        try {
          const credential = await AppleAuthentication.signInAsync({
            requestedScopes: [
              AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
              AppleAuthentication.AppleAuthenticationScope.EMAIL,
            ],
          });
          if (!credential.identityToken) throw new Error("Tidak ada identityToken dari Apple.");
          const { data: signData, error: signErr } = await supabase.auth.signInWithIdToken({
            provider: "apple",
            token: credential.identityToken,
          });
          if (signErr) {
            await logErrorToServer({ error: signErr, tag: "SignIn:Apple:signInWithIdToken" });
            setErrorText("Gagal login dengan Apple.");
            return;
          }
          if (credential.fullName) {
            const parts: string[] = [];
            if (credential.fullName.givenName) parts.push(credential.fullName.givenName);
            if (credential.fullName.familyName) parts.push(credential.fullName.familyName);
            const fullName = parts.join(" ");
            try {
              await supabase.auth.updateUser({ data: { full_name: fullName || undefined } });
            } catch (e) { /* ignore */ }
          }
          const { data: userData, error: userErr } = await supabase.auth.getUser();
          if (userErr || !userData.user) {
            setErrorText("Gagal mendapatkan data user.");
            return;
          }
          await keepOnlyActiveUserSlice();
          const path = await routeByRole(userData.user.id, "customer", "oauth", "apple");
          safeNavigate(path);
          return;
        } catch (e: any) {
          if (e?.code === "ERR_REQUEST_CANCELED") { setErrorText("Login dengan Apple dibatalkan."); return; }
          setErrorText(e?.message ?? "Terjadi kesalahan saat login dengan Apple.");
          return;
        } finally { setLoading(false); }
      }

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "apple",
        options: { redirectTo: emailRedirectTo, skipBrowserRedirect: Platform.OS !== "web" },
      });
      if (error) { setErrorText("Gagal memulai login dengan Apple."); return; }
      if (Platform.OS === "web") { if (data?.url) window.location.href = data.url; return; }
      if (!data?.url) { setErrorText("Tidak dapat membuka halaman login Apple."); return; }

      const result = await WebBrowser.openAuthSessionAsync(data.url, emailRedirectTo);
      if (result.type !== "success" || !result.url) {
        setErrorText(result.type === "dismiss" ? "Login dengan Apple dibatalkan." : "Login dengan Apple tidak selesai.");
        return;
      }
      const parsed = parseSupabaseAuthUrl(result.url);
      if (parsed.error) { setErrorText(parsed.error_description || parsed.error); return; }
      let { access_token, refresh_token, code } = parsed;
      if (!access_token && !refresh_token && code) {
        const { data: exData, error: exErr } = await supabase.auth.exchangeCodeForSession(code);
        if (exErr) { setErrorText("Gagal menukarkan code login Apple."); return; }
        access_token = exData.session?.access_token ?? undefined;
        refresh_token = exData.session?.refresh_token ?? undefined;
      }
      if (!access_token || !refresh_token) { setErrorText("Callback Apple tidak mengandung token."); return; }
      const { error: setErr } = await supabase.auth.setSession({ access_token, refresh_token });
      if (setErr) { setErrorText("Gagal mengatur sesi login Apple."); return; }
      const { data: userData, error: userErr } = await supabase.auth.getUser();
      if (userErr || !userData.user) { setErrorText("Gagal mendapatkan data user."); return; }
      await keepOnlyActiveUserSlice();
      const path = await routeByRole(userData.user.id, "customer", "oauth", "apple");
      safeNavigate(path);
    } catch (e: any) {
      if (e?.code === "INACTIVE_ACCOUNT" || e?.message === "INACTIVE_ACCOUNT") {
        setErrorText("Akun kamu sudah dinonaktifkan. Silakan hubungi support MyCoach.");
        return;
      }
      setErrorText(e?.message ?? "Terjadi kesalahan saat login dengan Apple.");
    } finally { setLoading(false); }
  };

  const handleLoginWithGoogle = async () => {
    setErrorText(null);
    setShowResend(false);
    try {
      setLoading(true);
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: emailRedirectTo,
          skipBrowserRedirect: Platform.OS !== "web",
          queryParams: { access_type: "offline", prompt: "consent" },
        },
      });
      if (error) { setErrorText("Gagal memulai login dengan Google."); return; }
      if (Platform.OS === "web") { if (data?.url) window.location.href = data.url; return; }
      if (!data?.url) { setErrorText("Tidak dapat membuka halaman login Google."); return; }

      const result = await WebBrowser.openAuthSessionAsync(data.url, emailRedirectTo);
      if (result.type !== "success" || !result.url) {
        setErrorText(result.type === "dismiss" ? "Login dengan Google dibatalkan." : "Login dengan Google tidak selesai.");
        return;
      }
      const parsed = parseSupabaseAuthUrl(result.url);
      if (parsed.error) { setErrorText(parsed.error_description || parsed.error); return; }
      let { access_token, refresh_token, code } = parsed;
      if (!access_token && !refresh_token && code) {
        const { data: exData, error: exErr } = await supabase.auth.exchangeCodeForSession(code);
        if (exErr) { setErrorText("Gagal menukarkan code login Google."); return; }
        access_token = exData.session?.access_token ?? undefined;
        refresh_token = exData.session?.refresh_token ?? undefined;
      }
      if (!access_token || !refresh_token) { setErrorText("Callback Google tidak mengandung token."); return; }
      const { error: setErr } = await supabase.auth.setSession({ access_token, refresh_token });
      if (setErr) { setErrorText("Gagal mengatur sesi login Google."); return; }
      const { data: userData, error: userErr } = await supabase.auth.getUser();
      if (userErr || !userData.user) { setErrorText("Gagal mendapatkan data user."); return; }
      await keepOnlyActiveUserSlice();
      const path = await routeByRole(userData.user.id, "customer", "oauth", "google");
      safeNavigate(path);
    } catch (e: any) {
      if (e?.code === "INACTIVE_ACCOUNT" || e?.message === "INACTIVE_ACCOUNT") {
        setErrorText("Akun kamu sudah dinonaktifkan. Silakan hubungi support MyCoach.");
        return;
      }
      await logErrorToServer({ error: e, tag: "SignIn:handleLoginWithGoogle" });
      setErrorText(e?.message ?? "Terjadi kesalahan saat login dengan Google.");
    } finally { setLoading(false); }
  };

  const handleLogin = async () => {
    setErrorText(null);
    setShowResend(false);
    if (!email.trim() || !password) { setErrorText("Email & password wajib diisi."); return; }
    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        const m = String(error.message || "").toLowerCase();
        const notConfirmed = m.includes("email not confirmed") || m.includes("confirm your email") || m.includes("email not verified");
        const invalidCreds = m.includes("invalid login credentials") || m.includes("invalid email or password") || m.includes("invalid credentials");
        if (notConfirmed) { setErrorText("Email belum terverifikasi."); setShowResend(true); return; }
        if (invalidCreds) { setErrorText("Salah email/password."); return; }
        logErrorToServer({ error, tag: "SignIn:handleLogin" });
        return;
      }
      const user = data.user;
      if (!user) throw new Error("User tidak ditemukan.");
      if (!user.email_confirmed_at) { setErrorText("Email belum terverifikasi."); setShowResend(true); return; }
      await keepOnlyActiveUserSlice();
      const path = await routeByRole(user.id);
      safeNavigate(path);
    } catch (e: any) {
      if (e?.code === "INACTIVE_ACCOUNT" || e?.message === "INACTIVE_ACCOUNT") {
        setErrorText("Akun kamu sudah dinonaktifkan. Silakan hubungi support MyCoach.");
        return;
      }
      const msg = String(e?.message ?? "").toLowerCase();
      if (msg.includes("invalid login credentials") || msg.includes("email not confirmed")) {
        setErrorText("Email belum terverifikasi atau password salah.");
        setShowResend(true);
      } else {
        setErrorText(e?.message ?? "Gagal login. Coba lagi.");
      }
    } finally { setLoading(false); }
  };

  async function loadShadowRT(): Promise<string | null> {
    try {
      const raw = await SecureStore.getItemAsync("sb_rt_shadow_v1");
      if (!raw) return null;
      const obj = raw.trim().startsWith("{") ? JSON.parse(raw) : { rt: raw };
      return typeof obj.rt === "string" && obj.rt.length > 0 ? obj.rt : null;
    } catch { return null; }
  }

  const handleBiometric = async () => {
    setErrorText(null);
    try {
      const available = await isBiometricAvailable();
      if (!available) { setErrorText("Biometrik tidak tersedia di perangkat ini."); return; }
      const ok = await promptBiometricOnce(`Login dengan ${bioLabel}`);
      if (!ok.success) return;
      setLoading(true);
      let refreshToken = await loadBiometricRefreshToken();
      if (!refreshToken) { setErrorText(`Tidak menemukan token ${bioLabel}. Aktifkan kembali di Settings.`); setBioReady(false); return; }
      let res = await supabase.auth.refreshSession({ refresh_token: refreshToken });
      if (res.error) {
        const msg = String(res.error.message || "").toLowerCase();
        if (msg.includes("invalid refresh token") || msg.includes("not found")) {
          const shadow = await loadShadowRT();
          if (shadow && shadow !== refreshToken) {
            res = await supabase.auth.refreshSession({ refresh_token: shadow });
            if (!res.error) {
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
      const ures = await supabase.auth.getUser();
      const user = ures.data.user;
      if (!user) throw new Error("Gagal mendapatkan user setelah refresh session.");
      if (!user.email_confirmed_at) { setErrorText("Email belum terverifikasi."); setShowResend(true); return; }
      await keepOnlyActiveUserSlice();
      const path = await routeByRole(user.id);
      setLoading(false);
      registerPushToken().catch(() => {});
      Promise.resolve().then(() => router.replace(path));
    } catch (e: any) {
      if (e?.code === "INACTIVE_ACCOUNT" || e?.message === "INACTIVE_ACCOUNT") {
        setErrorText("Akun kamu sudah dinonaktifkan. Silakan hubungi support MyCoach.");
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
    } finally { setLoading(false); }
  };

  const inputStyle = (focused: boolean) => ({
    backgroundColor: C.surface,
    borderColor: focused ? C.borderFocus : C.border,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: wp("4%"),
    paddingVertical: hp("1.8%"),
    fontSize: RFValue(14),
    fontFamily: F.body,
    color: C.textPrimary,
    width: "100%" as const,
  });

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />
      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={{ flex: 1 }}
        >
          <ScrollView
            contentContainerStyle={{ flexGrow: 1 }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <View
              style={{
                flex: 1,
                paddingHorizontal: wp("7%"),
                paddingTop: hp("4%"),
                paddingBottom: hp("4%"),
              }}
            >
              {/* Logo */}
              <AnimatedContainer style={h}>
                <View style={{ alignItems: "center", marginBottom: hp("4%") }}>
                  <LogoMark size={wp("22%")} />
                </View>
              </AnimatedContainer>

              {/* Title */}
              <AnimatedContainer style={f1}>
                <View style={{ marginBottom: hp("4%") }}>
                  <Text
                    style={{
                      fontFamily: F.heading,
                      fontSize: RFValue(28),
                      color: C.textPrimary,
                      letterSpacing: 1,
                      marginBottom: 4,
                    }}
                  >
                    MASUK
                  </Text>
                  <Text
                    style={{
                      fontFamily: F.body,
                      fontSize: RFValue(13),
                      color: C.textSecondary,
                      lineHeight: RFValue(13) * 1.5,
                    }}
                  >
                    Selamat datang kembali di MyCoach
                  </Text>
                </View>
              </AnimatedContainer>

              {/* Error */}
              {errorText && (
                <View
                  style={{
                    backgroundColor: "#302423",
                    borderRadius: 10,
                    padding: 12,
                    marginBottom: 14,
                    borderLeftWidth: 3,
                    borderLeftColor: C.error,
                  }}
                >
                  <Text style={{ fontFamily: F.body, fontSize: RFValue(12), color: C.error }}>
                    {errorText}
                  </Text>
                </View>
              )}

              {showResend && (
                <TouchableOpacity
                  onPress={handleResend}
                  disabled={loading || !email.trim()}
                  style={{ marginBottom: 12 }}
                  activeOpacity={0.8}
                >
                  <View
                    style={{
                      paddingVertical: 10,
                      borderRadius: 10,
                      alignItems: "center",
                      borderWidth: 1,
                      borderColor: C.primaryHover,
                      opacity: loading ? 0.7 : 1,
                    }}
                  >
                    <Text style={{ fontFamily: F.body, fontSize: RFValue(12), color: C.primary, fontWeight: "600" }}>
                      Kirim Ulang Email Verifikasi
                    </Text>
                  </View>
                </TouchableOpacity>
              )}

              {/* Email Input */}
              <AnimatedContainer style={f1}>
                <View style={{ marginBottom: hp("1.5%") }}>
                  <Text style={{ fontFamily: F.body, fontSize: RFValue(11), color: C.textSecondary, marginBottom: 6, fontWeight: "500" }}>
                    Email
                  </Text>
                  <TextInput
                    placeholder="contoh@email.com"
                    placeholderTextColor={C.placeholder}
                    style={inputStyle(emailFocused)}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    value={email}
                    onChangeText={setEmail}
                    onFocus={() => setEmailFocused(true)}
                    onBlur={() => setEmailFocused(false)}
                    returnKeyType="next"
                  />
                </View>
              </AnimatedContainer>

              {/* Password Input */}
              <AnimatedContainer style={f2}>
                <View style={{ marginBottom: hp("0.5%") }}>
                  <Text style={{ fontFamily: F.body, fontSize: RFValue(11), color: C.textSecondary, marginBottom: 6, fontWeight: "500" }}>
                    Password
                  </Text>
                  <View style={{ position: "relative" }}>
                    <TextInput
                      placeholder="Masukkan password"
                      placeholderTextColor={C.placeholder}
                      secureTextEntry={!visible}
                      style={inputStyle(passwordFocused)}
                      value={password}
                      onChangeText={setPassword}
                      onFocus={() => setPasswordFocused(true)}
                      onBlur={() => setPasswordFocused(false)}
                      returnKeyType="go"
                      onSubmitEditing={handleLogin}
                    />
                    <TouchableOpacity
                      style={{ position: "absolute", right: wp("4%"), top: "30%" }}
                      onPress={() => setVisible((v) => !v)}
                    >
                      {visible ? <EyeIcon /> : <EyeOffIcon />}
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Forgot Password */}
                <TouchableOpacity
                  onPress={() => router.push("/forgotpassword")}
                  style={{ alignSelf: "flex-end", marginTop: 8, marginBottom: hp("3%") }}
                >
                  <Text style={{ fontFamily: F.body, fontSize: RFValue(12), color: C.link }}>
                    Lupa password?
                  </Text>
                </TouchableOpacity>
              </AnimatedContainer>

              {/* Login Button */}
              <AnimatedContainer style={btn}>
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={handleLogin}
                  disabled={loading}
                  style={{
                    backgroundColor: loading ? C.primaryHover : C.primary,
                    borderRadius: 12,
                    paddingVertical: hp("1.8%"),
                    alignItems: "center",
                    justifyContent: "center",
                    marginBottom: hp("2%"),
                    opacity: loading ? 0.8 : 1,
                  }}
                >
                  <Text
                    style={{
                      fontFamily: F.body,
                      fontSize: RFValue(14),
                      fontWeight: "700",
                      color: "#1C1C1C",
                      letterSpacing: 0.5,
                    }}
                  >
                    {loading ? "Memuat..." : "Masuk"}
                  </Text>
                </TouchableOpacity>

                {/* Biometric */}
                {bioAvailable && bioReady && (
                  <TouchableOpacity
                    onPress={handleBiometric}
                    disabled={loading}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "center",
                      paddingVertical: hp("1.6%"),
                      borderRadius: 12,
                      borderWidth: 1,
                      borderColor: C.border,
                      marginBottom: hp("2%"),
                    }}
                  >
                    <FingerIcon size={18} color={C.primary} />
                    <Text style={{ fontFamily: F.body, fontSize: RFValue(13), color: C.textPrimary, marginLeft: 8 }}>
                      Masuk dengan {bioLabel}
                    </Text>
                  </TouchableOpacity>
                )}

                {/* Divider */}
                <View style={{ flexDirection: "row", alignItems: "center", marginVertical: hp("2%") }}>
                  <View style={{ flex: 1, height: 1, backgroundColor: C.divider }} />
                  <Text style={{ fontFamily: F.body, fontSize: RFValue(11), color: C.textMuted, marginHorizontal: 14, letterSpacing: 1 }}>
                    ATAU
                  </Text>
                  <View style={{ flex: 1, height: 1, backgroundColor: C.divider }} />
                </View>

                {/* Google */}
                {Platform.OS === "android" && (
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={handleLoginWithGoogle}
                    disabled={loading}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "center",
                      paddingVertical: hp("1.6%"),
                      borderRadius: 12,
                      borderWidth: 1,
                      borderColor: C.border,
                      backgroundColor: C.surface,
                      marginBottom: hp("1.2%"),
                      opacity: loading ? 0.7 : 1,
                    }}
                  >
                    <GoogleIcon size={18} />
                    <Text style={{ fontFamily: F.body, fontSize: RFValue(13), color: C.textPrimary, marginLeft: 10, fontWeight: "500" }}>
                      Lanjutkan dengan Google
                    </Text>
                  </TouchableOpacity>
                )}

                {/* Apple */}
                {Platform.OS === "ios" && (
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={handleLoginWithApple}
                    disabled={loading}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "center",
                      paddingVertical: hp("1.6%"),
                      borderRadius: 12,
                      borderWidth: 1,
                      borderColor: C.border,
                      backgroundColor: "#000",
                      marginBottom: hp("1.2%"),
                      opacity: loading ? 0.7 : 1,
                    }}
                  >
                    <Text style={{ color: "#FFF", fontSize: 18, marginRight: 8 }}></Text>
                    <Text style={{ fontFamily: F.body, fontSize: RFValue(13), color: "#FFFFFF", fontWeight: "500" }}>
                      Lanjutkan dengan Apple
                    </Text>
                  </TouchableOpacity>
                )}
              </AnimatedContainer>

              {/* Footer */}
              <View style={{ alignItems: "center", marginTop: hp("4%") }}>
                <Text style={{ fontFamily: F.body, fontSize: RFValue(12), color: C.textSecondary }}>
                  Belum punya akun?{" "}
                  <Text
                    onPress={() => router.replace("/signup/role")}
                    style={{ color: C.link, fontWeight: "600" }}
                  >
                    Daftar sekarang
                  </Text>
                </Text>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}
