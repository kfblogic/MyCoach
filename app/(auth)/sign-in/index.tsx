import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Platform,
  ScrollView,
  StatusBar,
} from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import AutoRotatingBackground from "@components/auth/AutoRotatingBackground";
import { AnimatedContainer, useFadeSlide } from "@ui/Ani";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { RFValue } from "react-native-responsive-fontsize";
import { supabase } from "@lib/supabase";
import { registerPushToken } from "@lib/auth/registerPushToken";
import { guardAccountStatus } from "@lib/auth/accountStatus";
import { logErrorToServer } from "@lib/errorLogger";
import { keepOnlyActiveUserSlice } from "@lib/verify/verify-slice";
import * as WebBrowser from "expo-web-browser";
import { parseSupabaseAuthUrl } from "@lib/auth/parseSupabaseAuthUrl";
import { ensureRoleRecord } from "@lib/profile";
import * as AppleAuthentication from "expo-apple-authentication";
import { C, F } from "@components/auth/AuthTokens";
import { useTranslation } from "@lib/i18n/useTranslation";
import { GoogleIcon } from "@components/auth/icons";
import { Ionicons } from "@expo/vector-icons";

export default function SignIn() {
  const { t } = useTranslation();
  const f1 = useFadeSlide(60, 14, 400);
  const btn = useFadeSlide(180, 20, 400);

  const [loading, setLoading] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const emailRedirectTo = useMemo(() => {
    if (Platform.OS === "web") {
      return (typeof window !== "undefined" ? window.location.origin : "") + "/callback";
    }
    return "my-coach://callback";
  }, []);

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

    // Blokir/suspend/hapus dari panel admin dicek sebelum role diselesaikan,
    // supaya akun yang dimatikan tidak sempat masuk ke panel mana pun.
    const blockedPath = await guardAccountStatus(userId);
    if (blockedPath) return blockedPath;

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
        .from("profiles").select("gender, birth_date").eq("id", userId).maybeSingle();
      // Hanya lempar ke wizard kalau akun ini BARU SAJA dibuat (belum sempat
      // menyelesaikan wizard registrasi) — bukan setiap kali gender/birth_date
      // kosong. Tanpa syarat "baru", akun lama yang aktif tapi kebetulan field
      // ini kosong akan selalu dilempar balik ke wizard setiap sign in, bukan
      // ke dashboard mereka (ditemukan di S1 QA lewat akun customer aktif).
      const createdAt = user.created_at ? new Date(user.created_at).getTime() : 0;
      const isBrandNewAccount = createdAt > 0 && Date.now() - createdAt < 10 * 60 * 1000;
      if (isBrandNewAccount && (!profCheck?.gender || !profCheck?.birth_date)) {
        return `/signup?role=${role}&from=oauth`;
      }
    } catch (e) { /* ignore */ }

    return role === "trainer" ? "/trainer" : "/customer";
  }

  const handleLoginWithApple = async () => {
    setErrorText(null);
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

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <AutoRotatingBackground intervalMs={2000} />
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
      <LinearGradient
        colors={["rgba(10,10,10,0.35)", "rgba(10,10,10,0.55)", C.bg]}
        locations={[0, 0.45, 0.92]}
        style={{ flex: 1 }}
      >
        <SafeAreaView style={{ flex: 1 }}>
          <ScrollView
            contentContainerStyle={{ flexGrow: 1, justifyContent: "flex-end" }}
            showsVerticalScrollIndicator={false}
            bounces={false}
          >
            <View style={{ paddingHorizontal: wp("7%"), paddingBottom: hp("4%") }}>
              <AnimatedContainer style={f1}>
                <View style={{ marginBottom: hp("2.4%") }}>
                  <Text style={{ fontFamily: F.heading, fontSize: RFValue(26), color: C.textPrimary, letterSpacing: 1, marginBottom: 4 }}>
                    {t("cAuth", "welcomeBack")}
                  </Text>
                  <Text style={{ fontFamily: F.body, fontSize: RFValue(12), color: C.textSecondary, lineHeight: RFValue(12) * 1.5 }}>
                    {t("cAuth", "signInSubtitle")}
                  </Text>
                </View>
              </AnimatedContainer>

              {errorText && (
                <View style={{ backgroundColor: "#302423", borderRadius: 10, padding: 10, marginBottom: 14, borderLeftWidth: 3, borderLeftColor: C.error }}>
                  <Text style={{ fontFamily: F.body, fontSize: RFValue(11), color: C.error }}>{errorText}</Text>
                </View>
              )}

              <AnimatedContainer style={btn}>
                <TouchableOpacity
                  activeOpacity={0.85} onPress={handleLoginWithGoogle} disabled={loading}
                  style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", paddingVertical: hp("1.6%"), borderRadius: 14, borderWidth: 1, borderColor: C.border, backgroundColor: "rgba(28,28,28,0.55)", marginBottom: hp("1.2%"), opacity: loading ? 0.7 : 1 }}
                >
                  <GoogleIcon size={18} />
                  <Text style={{ fontFamily: F.body, fontSize: RFValue(13), color: C.textPrimary, marginLeft: 10, fontWeight: "600" }}>
                    {t("cAuth", "signInGoogle")}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.85} onPress={handleLoginWithApple} disabled={loading}
                  style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", paddingVertical: hp("1.6%"), borderRadius: 14, borderWidth: 1, borderColor: C.border, backgroundColor: "#000", marginBottom: hp("1.2%"), opacity: loading ? 0.7 : 1 }}
                >
                  <Ionicons name="logo-apple" size={18} color="#FFF" style={{ marginRight: 8 }} />
                  <Text style={{ fontFamily: F.body, fontSize: RFValue(13), color: "#FFFFFF", fontWeight: "600" }}>
                    {t("cAuth", "signInApple")}
                  </Text>
                </TouchableOpacity>
              </AnimatedContainer>
            </View>
          </ScrollView>
        </SafeAreaView>
      </LinearGradient>
    </View>
  );
}
