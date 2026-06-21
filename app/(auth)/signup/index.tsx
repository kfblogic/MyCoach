import React, { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Platform,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import * as AppleAuthentication from "expo-apple-authentication";
import * as Notifications from "expo-notifications";
import { RFValue } from "react-native-responsive-fontsize";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import Svg, { Path } from "react-native-svg";

import { supabase } from "@lib/supabase";
import { parseSupabaseAuthUrl } from "@lib/auth/parseSupabaseAuthUrl";
import { logErrorToServer } from "@lib/errorLogger";
import { keepOnlyActiveUserSlice } from "@lib/verify/verify-slice";
import { ensureRoleRecord } from "@lib/profile";
import AddressHierarchyPicker, {
  AddressParts,
} from "@components/address-hierarchy-picker";
import { useTheme } from "@hooks/useTheme";
import { SunIcon, MoonIcon, ArrowLeftIcon } from "react-native-heroicons/solid";

type AppRole = "customer" | "trainer";
type SignupMode = "manual" | "google" | "apple";
type GenderValue = "male" | "female";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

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

export default function SignUpCustomer() {
<<<<<<< HEAD
=======
  const { theme, toggleTheme, colors: themeColors } = useTheme();
>>>>>>> fb92c287dde103f434ba6f25723544c23882ef0f
  const {
    role: roleParam,
    from,
    provider,
  } = useLocalSearchParams<{ role?: string; from?: string; provider?: string }>();
  const selectedRole: AppRole = roleParam === "trainer" ? "trainer" : "customer";
  const isOAuthProfileCompletionFlow = from === "oauth";

  const emailRedirectTo = useMemo(() => {
    if (Platform.OS === "web") {
      return (typeof window !== "undefined" ? window.location.origin : "") + "/callback";
    }
    return "my-coach://callback";
  }, []);

  const effectiveRole = useMemo<AppRole>(
    () => (roleParam === "trainer" ? "trainer" : "customer"),
    [roleParam]
  );

  const isIOS = Platform.OS === "ios";
  const isAndroid = Platform.OS === "android";

  const genderOptions: { label: string; value: GenderValue }[] = [
    { label: "Male", value: "male" },
    { label: "Female", value: "female" },
  ];

  const [step, setStep] = useState<1 | 2>(1);
  const [signupMode, setSignupMode] = useState<SignupMode>("manual");

  const [loading, setLoading] = useState(false);
  const [loadingOAuth, setLoadingOAuth] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [errorText, setErrorText] = useState<string | null>(null);
  const [successText, setSuccessText] = useState<string | null>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [gender, setGender] = useState<GenderValue | "">("");

  const [addressParts, setAddressParts] = useState<AddressParts>({
    country: "Indonesia",
    provinceId: "",
    provinceName: "",
    cityId: "",
    cityName: "",
    districtId: "",
    districtName: "",
    villageId: "",
    villageName: "",
    postalCode: "",
    addressDetail: "",
    formattedAddress: "",
  });

  const clearMessages = () => {
    setErrorText(null);
    setSuccessText(null);
  };

  const sendSuccessNotification = async (title: string, body: string) => {
    try {
      const { status } = await Notifications.getPermissionsAsync();
      if (status !== "granted") {
        return;
      }
      await Notifications.scheduleNotificationAsync({
        content: {
          title,
          body,
        },
        trigger: null, // tampilkan segera
      });
    } catch (e) {
      console.log("Error scheduling notification", e);
    }
  };

  const validateStep1 = () => {
    if (!email.trim() || !password || !confirmPassword) {
      return "Email, password, dan konfirmasi password wajib diisi.";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return "Format email tidak valid.";
    }
    if (password.length < 6) {
      return "Password minimal 6 karakter.";
    }
    if (password !== confirmPassword) {
      return "Konfirmasi password tidak cocok.";
    }
    return null;
  };

  const validateStep2 = () => {
    const missing = [];
    if (!fullName.trim()) missing.push("Full name");
    if (!addressParts.provinceId || !addressParts.cityId || !addressParts.districtId) {
      missing.push("Alamat bertingkat");
    }
    if (!addressParts.addressDetail.trim()) missing.push("Alamat detail");
    if (!phone.trim()) missing.push("Nomor handphone");
    if (!gender) missing.push("Gender");

    if (missing.length > 0) {
      if (missing.length === 1) {
        return `${missing[0]} wajib diisi.`;
      }
      const last = missing.pop();
      return `${missing.join(", ")} dan ${last} wajib diisi.`;
    }
    return null;
  };

  const hydrateProfileFromUser = async (user: any) => {
    const meta: any = user?.user_metadata || {};

    const { data: profile } = await supabase
      .from("profiles")
      .select(
        "full_name, phone, gender, email, country, province, city, district, village, postal_code, address_detail"
      )
      .eq("id", user.id)
      .maybeSingle();

    setEmail(user.email ?? meta.email ?? meta.user_email ?? meta.mail ?? profile?.email ?? "");
    setFullName(profile?.full_name ?? meta.full_name ?? meta.name ?? meta.user_name ?? meta.given_name ?? "");
    setPhone(profile?.phone ?? meta.phone ?? "");
    setGender((profile?.gender ?? meta.gender ?? "") as GenderValue | "");

    setAddressParts({
      country: profile?.country ?? meta.country ?? "Indonesia",
      provinceId: "",
      provinceName: profile?.province ?? meta.province ?? "",
      cityId: "",
      cityName: profile?.city ?? meta.city ?? "",
      districtId: "",
      districtName: profile?.district ?? meta.district ?? "",
      villageId: "",
      villageName: profile?.village ?? meta.village ?? "",
      postalCode: profile?.postal_code ?? meta.postal_code ?? "",
      addressDetail: profile?.address_detail ?? meta.address_detail ?? "",
      formattedAddress: [
        profile?.address_detail ?? meta.address_detail,
        profile?.village ?? meta.village,
        profile?.district ?? meta.district,
        profile?.city ?? meta.city,
        profile?.province ?? meta.province,
        profile?.country ?? meta.country ?? "Indonesia",
        (profile?.postal_code ?? meta.postal_code) ? `Kode Pos ${profile?.postal_code ?? meta.postal_code}` : "",
      ]
        .filter(Boolean)
        .join(", "),
    });
  };

  const inferOAuthProvider = (user: any): SignupMode => {
    if (provider === "apple" || provider === "google") {
      return provider;
    }

    const identities = Array.isArray(user?.identities) ? user.identities : [];
    const providerFromIdentity = identities
      .map((item: any) => item?.provider)
      .find((item: any) => item === "apple" || item === "google");

    if (providerFromIdentity === "apple" || providerFromIdentity === "google") {
      return providerFromIdentity;
    }

    const appProvider = user?.app_metadata?.provider;
    if (appProvider === "apple" || appProvider === "google") {
      return appProvider;
    }

    return "google";
  };

  useEffect(() => {
    if (!isOAuthProfileCompletionFlow) return;

    let cancelled = false;

    (async () => {
      clearMessages();

      try {
        setLoadingOAuth(true);

        const { data: userData, error: userErr } = await supabase.auth.getUser();
        if (userErr || !userData.user) {
          await logErrorToServer({
            error: userErr ?? new Error("User kosong saat melengkapi OAuth signup"),
            tag: "signup:oauthCompletion:getUser",
          });
          if (!cancelled) {
            setErrorText("Sesi login tidak ditemukan. Silakan login ulang.");
          }
          return;
        }

        if (cancelled) return;

        await hydrateProfileFromUser(userData.user);

        if (!cancelled) {
          setSignupMode(inferOAuthProvider(userData.user));
          setStep(2);
        }
      } catch (e: any) {
        await logErrorToServer({
          error: e,
          tag: "signup:oauthCompletion:catch",
        });
        if (!cancelled) {
          setErrorText(e?.message ?? "Terjadi kesalahan saat memuat data OAuth.");
        }
      } finally {
        if (!cancelled) {
          setLoadingOAuth(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isOAuthProfileCompletionFlow, provider]);

  const syncProfile = async (user: any) => {
    const meta: any = user?.user_metadata || {};
    console.log(addressParts);

    const payload = {
      id: user.id,
      email: user.email ?? meta.email ?? (email.trim() || null),
      full_name: fullName.trim(),
      phone: phone.trim() || null,
      gender: gender || null,
      role: selectedRole,
      country: addressParts.country || "Indonesia",
      province: addressParts.provinceName || null,
      city: addressParts.cityName || null,
      district: addressParts.districtName || null,
      village: addressParts.villageName || null,
      postal_code: addressParts.postalCode || null,
      address_detail: addressParts.addressDetail.trim() || null,
      address: addressParts.formattedAddress || null,
      avatar_url: meta.avatar_url ?? meta.picture ?? null,
    };

    const { error: upsertErr } = await supabase
      .from("profiles")
      .upsert(payload, { onConflict: "id" });

    if (upsertErr) {
      await logErrorToServer({
        error: upsertErr,
        tag: "signup:profilesUpsert",
      });
      throw upsertErr;
    }

    try {
      await supabase.auth.updateUser({
        data: {
          full_name: payload.full_name ?? undefined,
          phone: payload.phone ?? undefined,
          gender: payload.gender ?? undefined,
          address: payload.address ?? undefined,
          country: payload.country ?? undefined,
          province: payload.province ?? undefined,
          city: payload.city ?? undefined,
          district: payload.district ?? undefined,
          village: payload.village ?? undefined,
          postal_code: payload.postal_code ?? undefined,
          address_detail: payload.address_detail ?? undefined,
          role: selectedRole,
        },
      });
    } catch (e) {
      console.log("[signup] updateUser ignored:", e);
    }

    await keepOnlyActiveUserSlice();
    try {
      void ensureRoleRecord(user.id, selectedRole);
    } catch (e) {
      console.log("[signup] ensureRoleRecord err:", e);
    }
  };

  const goToStep2 = () => {
    clearMessages();
    const v = validateStep1();
    if (v) {
      setErrorText(v);
      return;
    }
    setSignupMode("manual");
    setStep(2);
  };

  const handleManualSignUp = async () => {
    clearMessages();

    const v2 = validateStep2();
    if (v2) {
      setErrorText(v2);
      return;
    }

    const v1 = validateStep1();
    if (v1) {
      setErrorText(v1);
      return;
    }

    try {
      setLoading(true);

      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo,
          data: {
            full_name: fullName.trim(),
            phone: phone.trim(),
            gender,
            role: selectedRole,
            signup_mode: "manual",
            country: addressParts.country || "Indonesia",
            province: addressParts.provinceName || "",
            city: addressParts.cityName || "",
            district: addressParts.districtName || "",
            village: addressParts.villageName || "",
            postal_code: addressParts.postalCode || "",
            address_detail: addressParts.addressDetail || "",
            address: addressParts.formattedAddress || "",
          },
        },
      });

      if (signUpError) {
        const msg = (signUpError.message || "").toLowerCase();

        if (
          signUpError.code === "user_already_exists" ||
          msg.includes("already registered") ||
          msg.includes("already exists")
        ) {
          setErrorText("Email sudah terdaftar. Silakan login atau gunakan email lain.");
          return;
        }

        throw signUpError;
      }

      if (data.session) {
        const { data: userData, error: userErr } = await supabase.auth.getUser();
        if (!userErr && userData.user) {
          await syncProfile(userData.user);
        }

        await sendSuccessNotification("Pendaftaran Berhasil!", "Selamat datang di MyCoach. Akun kamu sudah aktif.");

        router.replace(selectedRole === "trainer" ? "/trainer" : "/customer");
        return;
      }

      setSuccessText(
        "Registrasi berhasil. Silakan cek email dan klik link verifikasi untuk mengaktifkan akun."
      );

      await sendSuccessNotification("Pendaftaran Berhasil!", "Silakan cek email untuk memverifikasi akun kamu.");

      setTimeout(() => {
        router.replace("/login");
      }, 1600);
    } catch (err: any) {
      await logErrorToServer({
        error: err,
        tag: "signup:handleManualSignUp",
      });
      setErrorText(err?.message ?? "Terjadi kesalahan saat registrasi.");
    } finally {
      setLoading(false);
    }
  };

  const finishOAuthSignup = async (providerTag: "google" | "apple") => {
    clearMessages();

    try {
      setLoadingOAuth(true);

      const { data: userData, error: userErr } = await supabase.auth.getUser();
      if (userErr || !userData.user) {
        await logErrorToServer({
          error: userErr ?? new Error(`${providerTag}: user kosong setelah OAuth`),
          tag: `signup:${providerTag}:getUser`,
        });
        setErrorText("Gagal mengambil data user dari OAuth.");
        return;
      }

      const user = userData.user;
      await hydrateProfileFromUser(user);

      setSignupMode(providerTag);
      setStep(2);
    } catch (e: any) {
      await logErrorToServer({
        error: e,
        tag: `signup:${providerTag}:finishOAuthSignup`,
      });
      setErrorText(e?.message ?? `Terjadi kesalahan saat sign up dengan ${providerTag}.`);
    } finally {
      setLoadingOAuth(false);
    }
  };

  const handleGoogleSignUp = async () => {
    clearMessages();

    try {
      setLoadingOAuth(true);

      const redirectTo = emailRedirectTo;

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          skipBrowserRedirect: Platform.OS !== "web",
          queryParams: {
            access_type: "offline",
            prompt: "consent",
          },
        },
      });

      if (error) {
        await logErrorToServer({ error, tag: "signup:google:signInWithOAuth" });
        setErrorText("Gagal memulai sign up dengan Google.");
        return;
      }

      if (Platform.OS === "web") {
        if (data?.url) {
          window.location.href = data.url;
        } else {
          setErrorText("Tidak dapat membuka halaman Google.");
        }
        return;
      }

      if (!data?.url) {
        setErrorText("Tidak dapat membuka halaman Google.");
        return;
      }

      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);

      if (result.type !== "success" || !result.url) {
        setErrorText(
          result.type === "dismiss"
            ? "Sign up dengan Google dibatalkan."
            : "Sign up dengan Google tidak selesai."
        );
        return;
      }

      const parsed = parseSupabaseAuthUrl(result.url);
      if (parsed.error) {
        setErrorText(parsed.error_description || parsed.error);
        return;
      }

      let { access_token, refresh_token, code } = parsed;

      if (!access_token && !refresh_token && code) {
        const { data: exData, error: exErr } =
          await supabase.auth.exchangeCodeForSession(code);
        if (exErr) {
          await logErrorToServer({
            error: exErr,
            tag: "signup:google:exchangeCodeForSession",
          });
          setErrorText("Gagal menukarkan code Google.");
          return;
        }
        access_token = exData.session?.access_token ?? undefined;
        refresh_token = exData.session?.refresh_token ?? undefined;
      }

      if (!access_token || !refresh_token) {
        setErrorText("Callback Google tidak mengandung token login.");
        return;
      }

      const { error: setErr } = await supabase.auth.setSession({
        access_token,
        refresh_token,
      });

      if (setErr) {
        await logErrorToServer({ error: setErr, tag: "signup:google:setSession" });
        setErrorText("Gagal mengatur sesi Google.");
        return;
      }

      await finishOAuthSignup("google");
    } catch (e: any) {
      await logErrorToServer({
        error: e,
        tag: "signup:handleGoogleSignUp",
      });
      setErrorText(e?.message ?? "Terjadi kesalahan saat sign up dengan Google.");
    } finally {
      setLoadingOAuth(false);
    }
  };

  const handleAppleSignUp = async () => {
    clearMessages();

    try {
      setLoadingOAuth(true);

      if (Platform.OS === "ios") {
        const credential = await AppleAuthentication.signInAsync({
          requestedScopes: [
            AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
            AppleAuthentication.AppleAuthenticationScope.EMAIL,
          ],
        });

        if (!credential.identityToken) {
          throw new Error("Tidak ada identityToken dari Apple.");
        }

        const { error: signErr } = await supabase.auth.signInWithIdToken({
          provider: "apple",
          token: credential.identityToken,
        });

        if (signErr) {
          await logErrorToServer({ error: signErr, tag: "signup:apple:signInWithIdToken" });
          setErrorText("Gagal sign up dengan Apple.");
          return;
        }

        if (credential.fullName) {
          const parts: string[] = [];
          if (credential.fullName.givenName) parts.push(credential.fullName.givenName);
          if (credential.fullName.middleName) parts.push(credential.fullName.middleName);
          if (credential.fullName.familyName) parts.push(credential.fullName.familyName);

          const fullNameFromApple = parts.join(" ");

          try {
            await supabase.auth.updateUser({
              data: {
                full_name: fullNameFromApple || undefined,
                given_name: credential.fullName.givenName ?? undefined,
                family_name: credential.fullName.familyName ?? undefined,
                signup_mode: "apple",
              },
            });
          } catch (e) {
            console.log("[signup] Apple updateUser ignored:", e);
          }
        }

        await finishOAuthSignup("apple");
        return;
      }

      const redirectTo = emailRedirectTo;

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "apple",
        options: {
          redirectTo,
          skipBrowserRedirect: Platform.OS !== "web",
        },
      });

      if (error) {
        await logErrorToServer({ error, tag: "signup:apple:signInWithOAuth" });
        setErrorText("Gagal memulai sign up dengan Apple.");
        return;
      }

      if (Platform.OS === "web") {
        if (data?.url) {
          window.location.href = data.url;
        } else {
          setErrorText("Tidak dapat membuka halaman Apple.");
        }
        return;
      }

      if (!data?.url) {
        setErrorText("Tidak dapat membuka halaman Apple.");
        return;
      }

      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);

      if (result.type !== "success" || !result.url) {
        setErrorText(
          result.type === "dismiss"
            ? "Sign up dengan Apple dibatalkan."
            : "Sign up dengan Apple tidak selesai."
        );
        return;
      }

      const parsed = parseSupabaseAuthUrl(result.url);
      if (parsed.error) {
        setErrorText(parsed.error_description || parsed.error);
        return;
      }

      let { access_token, refresh_token, code } = parsed;

      if (!access_token && !refresh_token && code) {
        const { data: exData, error: exErr } =
          await supabase.auth.exchangeCodeForSession(code);
        if (exErr) {
          await logErrorToServer({
            error: exErr,
            tag: "signup:apple:exchangeCodeForSession",
          });
          setErrorText("Gagal menukarkan code Apple.");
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
        await logErrorToServer({ error: setErr, tag: "signup:apple:setSession" });
        setErrorText("Gagal mengatur sesi Apple.");
        return;
      }

      await finishOAuthSignup("apple");
    } catch (e: any) {
      await logErrorToServer({
        error: e,
        tag: "signup:handleAppleSignUp",
      });
      setErrorText(e?.message ?? "Terjadi kesalahan saat sign up dengan Apple.");
    } finally {
      setLoadingOAuth(false);
    }
  };

  const handleFinalStep = async () => {
    if (signupMode === "manual") {
      await handleManualSignUp();
      return;
    }

    clearMessages();

    const v2 = validateStep2();
    if (v2) {
      setErrorText(v2);
      return;
    }

    try {
      setLoadingOAuth(true);

      const { data: userData, error: userErr } = await supabase.auth.getUser();
      if (userErr || !userData.user) {
        await logErrorToServer({
          error: userErr ?? new Error("User kosong di step profil OAuth"),
          tag: "signup:oAuthFinal:getUser",
        });
        setErrorText("Sesi login tidak ditemukan. Silakan login ulang.");
        return;
      }

      await syncProfile(userData.user);

      await sendSuccessNotification("Pendaftaran Berhasil!", "Profil kamu berhasil diperbarui.");

      router.replace(selectedRole === "trainer" ? "/trainer" : "/customer");
    } catch (e: any) {
      await logErrorToServer({
        error: e,
        tag: "signup:oAuthFinal:catch",
      });
      setErrorText(e?.message ?? "Terjadi kesalahan saat menyimpan profil.");
    } finally {
      setLoadingOAuth(false);
    }
  };

  const OAuthButtons = () => {
    if (isIOS) {
      return (
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={handleAppleSignUp}
          disabled={loading || loadingOAuth}
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            paddingVertical: hp("1.6%"),
            borderRadius: 30,
            borderWidth: 1,
            borderColor: theme === "light" ? "#1F2937" : "#C79B44",
            backgroundColor: "#000",
            opacity: loading ? 0.7 : 1,
          }}
        >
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

          <Text style={{
            color: "#F3E8C9",
            fontSize: RFValue(14),
            fontWeight: "600",
          }}>
            Continue with Apple
          </Text>
        </TouchableOpacity>
      );
    }

    if (isAndroid) {
      return (
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={handleGoogleSignUp}
          disabled={loading || loadingOAuth}
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            paddingVertical: hp("1.6%"),
            borderRadius: 30,
            borderWidth: 1,
            borderColor: theme === "light" ? "#D1D5DB" : "#C79B44",
            backgroundColor: theme === "light" ? "#F9FAFB" : "#1C1B1B",
            opacity: loading || loadingOAuth ? 0.7 : 1,
          }}
        >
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

          <Text style={{ color: theme === "light" ? "#1F2937" : "#F3E8C9", fontSize: RFValue(14), fontWeight: "600" }}>
            Continue with Google
          </Text>
        </TouchableOpacity>
      );
    }

    return (
      <>
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={handleGoogleSignUp}
          disabled={loading || loadingOAuth}
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            paddingVertical: hp("1.6%"),
            borderRadius: 30,
            borderWidth: 1,
            borderColor: theme === "light" ? "#D1D5DB" : "#C79B44",
            backgroundColor: theme === "light" ? "#F9FAFB" : "#1C1B1B",
            opacity: loading || loadingOAuth ? 0.7 : 1,
          }}
        >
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

          <Text style={{ color: theme === "light" ? "#1F2937" : "#F3E8C9", fontSize: RFValue(14), fontWeight: "600" }}>
            Continue with Google
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.9}
          onPress={handleAppleSignUp}
          disabled={loading || loadingOAuth}
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            paddingVertical: hp("1.6%"),
            borderRadius: 30,
            borderWidth: 1,
            borderColor: theme === "light" ? "#D1D5DB" : "#C79B44",
            backgroundColor: theme === "light" ? "#F9FAFB" : "#000",
            opacity: loading || loadingOAuth ? 0.7 : 1,
          }}
        >
          <View
            style={{
              width: 22,
              height: 22,
              borderRadius: 11,
              backgroundColor: theme === "light" ? "#F9FAFB" : "#000",
              alignItems: "center",
              justifyContent: "center",
              marginRight: 8,
            }}
          >
            <Text style={{ color: theme === "light" ? "#000" : "#FFF", fontSize: 18 }}></Text>
          </View>

          <Text style={{ color: theme === "light" ? "#1F2937" : "#F3E8C9", fontSize: RFValue(14), fontWeight: "600" }}>
            Continue with Apple
          </Text>
        </TouchableOpacity>
      </>
    );
  };

  return (
    <LinearGradient
      colors={themeColors.gradient}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
      style={{ flex: 1 }}
    >
      <SafeAreaView className="flex-1">
        {/* Top Header Row for Back & Switch */}
        <View className="w-full flex-row justify-between items-center px-6 pt-2">
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => {
              if (step === 2) {
                clearMessages();
                if (isOAuthProfileCompletionFlow) {
                  router.replace({
                    pathname: "/signup/role",
                    params: {
                      from: "oauth",
                      ...(provider ? { provider } : {}),
                    },
                  });
                  return;
                }
                setStep(1);
              } else {
                router.back();
              }
            }}
            className="rounded-full p-2.5 border"
            style={{
              backgroundColor: theme === "light" ? "rgba(240, 240, 240, 0.9)" : "rgba(30, 30, 30, 0.8)",
              borderColor: theme === "light" ? "rgba(0, 0, 0, 0.1)" : "rgba(255, 255, 255, 0.1)",
            }}
          >
            <ArrowLeftIcon size={wp("5%")} color="#D6B24E" />
          </TouchableOpacity>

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

        <ScrollView
          contentContainerStyle={{ paddingBottom: hp("3%") }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View className="flex-row items-center justify-center mb-6 mt-8">
            <View
              style={{
                width: wp("35%"),
                height: 3,
                backgroundColor: step >= 1 ? (theme === "light" ? "#0A0A0A" : "#ffffff") : (theme === "light" ? "#E5E7EB" : "#4C4C4C"),
                borderRadius: 5,
              }}
            />
            <View
              style={{
                width: wp("35%"),
                height: 3,
                backgroundColor: step >= 2 ? (theme === "light" ? "#0A0A0A" : "#ffffff") : (theme === "light" ? "#E5E7EB" : "#4C4C4C"),
                borderRadius: 5,
                marginLeft: 8,
              }}
            />
          </View>

          <View className="items-center mb-6">
            <Text className="text-center text-[#C79B44] font-bold" style={{ fontSize: RFValue(20) }}>
              Sign Up {effectiveRole === "trainer" ? "Trainer" : "Customer"}
            </Text>
            <Text className="text-center text-[#C79B44] mt-2" style={{ fontSize: RFValue(12) }}>
              Step {step} / 2
            </Text>
          </View>

          {errorText && (
            <View className="px-6 mb-3">
              <Text className="text-red-400">{errorText}</Text>
            </View>
          )}

          {successText && (
            <View className="px-6 mb-3">
              <Text className="text-emerald-400">{successText}</Text>
            </View>
          )}

          {step === 1 ? (
            <>
              <View style={{ paddingHorizontal: wp("10%"), gap: hp("1.2%") }}>
                <TextInput
                  placeholder="Email"
                  placeholderTextColor={theme === "light" ? "#7C7257" : "#d3c49c"}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  value={email}
                  onChangeText={setEmail}
                  className={`border border-[#C79B44] rounded-xl ${theme === "light" ? "bg-[#F3F4F6] text-[#0A0A0A]" : "bg-[#1C1B1B] text-[#F3E8C9]"}`}
                  style={{
                    fontSize: RFValue(14),
                    paddingVertical: hp("1.8%"),
                    paddingHorizontal: wp("4%"),
                  }}
                  returnKeyType="next"
                />

                <View className="relative">
                  <TextInput
                    placeholder="Password"
                    placeholderTextColor={theme === "light" ? "#7C7257" : "#d3c49c"}
                    secureTextEntry={!showPassword}
                    value={password}
                    onChangeText={setPassword}
                    className={`border border-[#C79B44] rounded-xl ${theme === "light" ? "bg-[#F3F4F6] text-[#0A0A0A]" : "bg-[#1C1B1B] text-[#F3E8C9]"}`}
                    style={{
                      fontSize: RFValue(14),
                      paddingVertical: hp("1.8%"),
                      paddingHorizontal: wp("4%"),
                    }}
                    returnKeyType="next"
                  />
                  <TouchableOpacity
                    onPress={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-[30%]"
                  >
                    {showPassword ? <EyeIcon /> : <EyeOffIcon />}
                  </TouchableOpacity>
                </View>

                <View className="relative">
                  <TextInput
                    placeholder="Confirm Password"
                    placeholderTextColor={theme === "light" ? "#7C7257" : "#d3c49c"}
                    secureTextEntry={!showConfirm}
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    className={`border border-[#C79B44] rounded-xl ${theme === "light" ? "bg-[#F3F4F6] text-[#0A0A0A]" : "bg-[#1C1B1B] text-[#F3E8C9]"}`}
                    style={{
                      fontSize: RFValue(14),
                      paddingVertical: hp("1.8%"),
                      paddingHorizontal: wp("4%"),
                    }}
                    returnKeyType="done"
                  />
                  <TouchableOpacity
                    onPress={() => setShowConfirm(!showConfirm)}
                    className="absolute right-4 top-[30%]"
                  >
                    {showConfirm ? <EyeIcon /> : <EyeOffIcon />}
                  </TouchableOpacity>
                </View>
              </View>

              <TouchableOpacity activeOpacity={0.9} onPress={goToStep2} disabled={loading || loadingOAuth}>
                <LinearGradient
                  colors={["#E7CA66", "#C79B44", "#B8860B"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={{
                    width: wp("80%"),
                    alignSelf: "center",
                    paddingVertical: hp("2%"),
                    borderRadius: 30,
                    marginTop: hp("4%"),
                    alignItems: "center",
                    justifyContent: "center",
                    shadowColor: "#000",
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: 0.25,
                    shadowRadius: 3.5,
                    elevation: 5,
                    opacity: loading || loadingOAuth ? 0.7 : 1,
                  }}
                >
                  <Text className="text-white font-bold" style={{ fontSize: RFValue(14), letterSpacing: 1 }}>
                    CONTINUE
                  </Text>
                </LinearGradient>
              </TouchableOpacity>

              <View
                style={{
                  marginTop: hp("3%"),
                  width: wp("80%"),
                  flexDirection: "row",
                  alignItems: "center",
                  alignSelf: "center",
                }}
              >
                <View style={{ flex: 1, height: 1, backgroundColor: "#3F3F3F" }} />
                <Text
                  style={{
                    marginHorizontal: 10,
                    color: "#C79B44",
                    fontSize: RFValue(12),
                    letterSpacing: 1,
                  }}
                >
                  OR
                </Text>
                <View style={{ flex: 1, height: 1, backgroundColor: "#3F3F3F" }} />
              </View>

              <View
                style={{
                  marginTop: hp("2%"),
                  width: wp("80%"),
                  alignSelf: "center",
                  gap: hp("1.2%"),
                }}
              >
                {OAuthButtons()}
              </View>
            </>
          ) : (
            <>
              <View style={{ paddingHorizontal: wp("10%"), gap: hp("1.2%") }}>
                <TextInput
                  placeholder="Full Name"
                  placeholderTextColor={theme === "light" ? "#7C7257" : "#d3c49c"}
                  value={fullName}
                  onChangeText={setFullName}
                  className={`border border-[#C79B44] rounded-xl ${theme === "light" ? "bg-[#F3F4F6] text-[#0A0A0A]" : "bg-[#1C1B1B] text-[#F3E8C9]"}`}
                  style={{
                    fontSize: RFValue(14),
                    paddingVertical: hp("1.8%"),
                    paddingHorizontal: wp("4%"),
                  }}
                  returnKeyType="next"
                />

                <AddressHierarchyPicker
                  value={addressParts}
                  onChange={setAddressParts}
                />

                <TextInput
                  placeholder="Nomor Handphone"
                  placeholderTextColor={theme === "light" ? "#7C7257" : "#d3c49c"}
                  keyboardType="phone-pad"
                  value={phone}
                  onChangeText={setPhone}
                  className={`border border-[#C79B44] rounded-xl ${theme === "light" ? "bg-[#F3F4F6] text-[#0A0A0A]" : "bg-[#1C1B1B] text-[#F3E8C9]"}`}
                  style={{
                    fontSize: RFValue(14),
                    paddingVertical: hp("1.8%"),
                    paddingHorizontal: wp("4%"),
                  }}
                  returnKeyType="next"
                />

                <View style={{ gap: 10, paddingVertical: hp("0.5%") }}>
                  <Text style={{ color: "#C79B44", fontSize: RFValue(13), marginBottom: 2 }}>
                    Gender
                  </Text>

                  <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap" }}>
                    {genderOptions.map((item) => {
                      const active = gender === item.value;
                      return (
                        <TouchableOpacity
                          key={item.value}
                          onPress={() => setGender(item.value)}
                          style={{
                            paddingVertical: 12,
                            paddingHorizontal: 16,
                            borderRadius: 16,
                            borderWidth: 1,
                            borderColor: active ? (theme === "light" ? "#C79B44" : "#E7CA66") : "#C79B44",
                            backgroundColor: active ? (theme === "light" ? "#FEF9C3" : "#2A2110") : (theme === "light" ? "#F9FAFB" : "#1C1B1B"),
                          }}
                        >
                          <Text
                            style={{
                              color: active ? (theme === "light" ? "#1A1A1A" : "#FFFFFF") : (theme === "light" ? "#4B5563" : "#F3E8C9"),
                              fontWeight: "600",
                            }}
                          >
                            {item.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>

                <View
                  style={{
                    marginTop: hp("1%"),
                    padding: 12,
                    borderRadius: 16,
                    borderWidth: 1,
                    borderColor: theme === "light" ? "#E5E7EB" : "#3F3F3F",
                    backgroundColor: theme === "light" ? "#F9FAFB" : "#111111",
                  }}
                >
                  <Text style={{ color: "#C79B44", fontSize: RFValue(12) }}>
                    Email: {email.trim() || "-"}
                  </Text>
                </View>
              </View>

              <TouchableOpacity activeOpacity={0.9} onPress={handleFinalStep} disabled={loading || loadingOAuth}>
                <LinearGradient
                  colors={["#E7CA66", "#C79B44", "#B8860B"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={{
                    width: wp("80%"),
                    alignSelf: "center",
                    paddingVertical: hp("2%"),
                    borderRadius: 30,
                    marginTop: hp("4%"),
                    alignItems: "center",
                    justifyContent: "center",
                    shadowColor: "#000",
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: 0.25,
                    shadowRadius: 3.5,
                    elevation: 5,
                    opacity: loading || loadingOAuth ? 0.7 : 1,
                  }}
                >
                  {loading || loadingOAuth ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text
                      className="text-white font-bold"
                      style={{ fontSize: RFValue(14), letterSpacing: 1 }}
                    >
                      {signupMode === "manual" ? "SIGN UP" : "SAVE PROFILE"}
                    </Text>
                  )}
                </LinearGradient>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  clearMessages();
                  if (isOAuthProfileCompletionFlow) {
                    router.replace({
                      pathname: "/signup/role",
                      params: {
                        from: "oauth",
                        ...(provider ? { provider } : {}),
                      },
                    });
                    return;
                  }
                  setStep(1);
                }}
                disabled={loading || loadingOAuth}
                style={{
                  alignSelf: "center",
                  marginTop: hp("2%"),
                  paddingVertical: 10,
                }}
              >
                <Text style={{ color: "#C79B44", textDecorationLine: "underline" }}>
                  Back
                </Text>
              </TouchableOpacity>
            </>
          )}

          <View className="items-center mt-4 mb-3">
            <Text className="text-[#C79B44]" style={{ fontSize: RFValue(12) }}>
              Have an account?{" "}
              <Text
                onPress={() => router.replace("/login")}
                className={`${theme === "light" ? "text-amber-800" : "text-[#E5C880]"} underline font-semibold`}
              >
                Log in
              </Text>
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}
