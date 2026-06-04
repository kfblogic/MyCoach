import React, { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Platform,
  KeyboardAvoidingView,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { LogoMark } from "@ui/LogoMark";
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
import { ArrowLeftIcon } from "react-native-heroicons/solid";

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
    const disabled = loading || loadingOAuth;

    const buttonStyle = {
      height: hp("5.6%"),
      borderRadius: wp("2.1%"),
      borderWidth: 1,
      borderColor: "rgba(255,255,255,0.16)",
      backgroundColor: "rgba(255,255,255,0.045)",
      flexDirection: "row" as const,
      alignItems: "center" as const,
      justifyContent: "center" as const,
      opacity: disabled ? 0.62 : 1,
    };

    if (isIOS) {
      return (
        <TouchableOpacity
          activeOpacity={0.86}
          onPress={handleAppleSignUp}
          disabled={disabled}
          style={buttonStyle}
        >
          <Text
            style={{
              color: "#FFFFFF",
              fontSize: RFValue(18),
              marginRight: wp("2%"),
            }}
          >
            
          </Text>

          <Text
            style={{
              color: "#FFFFFF",
              fontSize: RFValue(13),
              fontWeight: "600",
            }}
          >
            Continue with Apple
          </Text>
        </TouchableOpacity>
      );
    }

    if (isAndroid) {
      return (
        <TouchableOpacity
          activeOpacity={0.86}
          onPress={handleGoogleSignUp}
          disabled={disabled}
          style={buttonStyle}
        >
          <View
            style={{
              width: 20,
              height: 20,
              borderRadius: 999,
              backgroundColor: "#FFFFFF",
              alignItems: "center",
              justifyContent: "center",
              marginRight: wp("2%"),
            }}
          >
            <Text
              style={{
                color: "#4285F4",
                fontSize: RFValue(12),
                fontWeight: "800",
              }}
            >
              G
            </Text>
          </View>

          <Text
            style={{
              color: "#FFFFFF",
              fontSize: RFValue(13),
              fontWeight: "600",
            }}
          >
            Continue with Google
          </Text>
        </TouchableOpacity>
      );
    }

    return (
      <View style={{ gap: hp("1%") }}>
        <TouchableOpacity
          activeOpacity={0.86}
          onPress={handleGoogleSignUp}
          disabled={disabled}
          style={buttonStyle}
        >
          <View
            style={{
              width: 20,
              height: 20,
              borderRadius: 999,
              backgroundColor: "#FFFFFF",
              alignItems: "center",
              justifyContent: "center",
              marginRight: wp("2%"),
            }}
          >
            <Text
              style={{
                color: "#4285F4",
                fontSize: RFValue(12),
                fontWeight: "800",
              }}
            >
              G
            </Text>
          </View>

          <Text
            style={{
              color: "#FFFFFF",
              fontSize: RFValue(13),
              fontWeight: "600",
            }}
          >
            Continue with Google
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.86}
          onPress={handleAppleSignUp}
          disabled={disabled}
          style={buttonStyle}
        >
          <Text
            style={{
              color: "#FFFFFF",
              fontSize: RFValue(18),
              marginRight: wp("2%"),
            }}
          >
            
          </Text>

          <Text
            style={{
              color: "#FFFFFF",
              fontSize: RFValue(13),
              fontWeight: "600",
            }}
          >
            Continue with Apple
          </Text>
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: "#050504" }}>
      {/* Same ambient background as login */}
      <LinearGradient
        pointerEvents="none"
        colors={["#1A1508", "#0E0C07", "#070605", "#030303"]}
        locations={[0, 0.34, 0.7, 1]}
        start={{ x: 0.08, y: 0 }}
        end={{ x: 0.82, y: 1 }}
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          bottom: 0,
        }}
      />

      <LinearGradient
        pointerEvents="none"
        colors={[
          "rgba(232,199,90,0.12)",
          "rgba(232,199,90,0.035)",
          "rgba(232,199,90,0)",
        ]}
        locations={[0, 0.42, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.82, y: 0.72 }}
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          bottom: 0,
        }}
      />

      <LinearGradient
        pointerEvents="none"
        colors={[
          "rgba(0,0,0,0)",
          "rgba(0,0,0,0.28)",
          "rgba(0,0,0,0.92)",
        ]}
        locations={[0, 0.58, 1]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          bottom: 0,
        }}
      />

      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={{ flex: 1 }}
        >
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              flexGrow: 1,
              paddingHorizontal: wp("6%"),
              paddingTop: hp("1.2%"),
              paddingBottom: hp("3%"),
            }}
          >
            {/* Small logo top-left, back button top-right */}
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <LogoMark size={wp("10.5%")} />

              <TouchableOpacity
                activeOpacity={0.78}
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
                    return;
                  }

                  router.back();
                }}
                style={{
                  width: wp("9.5%"),
                  height: wp("9.5%"),
                  maxWidth: 42,
                  maxHeight: 42,
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: "rgba(255,255,255,0.14)",
                  backgroundColor: "rgba(255,255,255,0.045)",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <ArrowLeftIcon
                  size={wp("4.8%")}
                  color="rgba(255,255,255,0.76)"
                />
              </TouchableOpacity>
            </View>

            <View style={{ marginTop: hp("4.6%") }}>
              <Text
                style={{
                  color: "#FFFFFF",
                  fontSize: RFValue(27),
                  lineHeight: RFValue(33),
                  fontWeight: "800",
                  letterSpacing: -0.8,
                }}
              >
                {step === 1
                  ? "Create your MyCoach account"
                  : "Complete your profile"}
              </Text>

              <Text
                style={{
                  color: "rgba(255,255,255,0.48)",
                  fontSize: RFValue(12.5),
                  lineHeight: RFValue(18),
                  marginTop: hp("0.7%"),
                }}
              >
                {step === 1
                  ? `Daftar sebagai ${effectiveRole === "trainer" ? "trainer" : "customer"} untuk mulai menggunakan MyCoach.`
                  : "Lengkapi informasi dasar agar pengalaman kamu lebih personal."}
              </Text>

              {/* Compact progress */}
              <View
                style={{
                  marginTop: hp("1.8%"),
                  marginBottom: hp("2%"),
                  flexDirection: "row",
                  gap: wp("2%"),
                }}
              >
                <View
                  style={{
                    flex: 1,
                    height: 2,
                    borderRadius: 999,
                    backgroundColor: "#E8C75A",
                  }}
                />

                <View
                  style={{
                    flex: 1,
                    height: 2,
                    borderRadius: 999,
                    backgroundColor:
                      step === 2
                        ? "#E8C75A"
                        : "rgba(255,255,255,0.12)",
                  }}
                />
              </View>

              {errorText ? (
                <View
                  style={{
                    marginBottom: hp("1.2%"),
                    paddingHorizontal: wp("3.2%"),
                    paddingVertical: hp("0.9%"),
                    borderRadius: wp("2.2%"),
                    borderWidth: 1,
                    borderColor: "rgba(248,113,113,0.28)",
                    backgroundColor: "rgba(248,113,113,0.07)",
                  }}
                >
                  <Text
                    style={{
                      color: "#FCA5A5",
                      fontSize: RFValue(11.5),
                      lineHeight: RFValue(16),
                    }}
                  >
                    {errorText}
                  </Text>
                </View>
              ) : null}

              {successText ? (
                <View
                  style={{
                    marginBottom: hp("1.2%"),
                    paddingHorizontal: wp("3.2%"),
                    paddingVertical: hp("0.9%"),
                    borderRadius: wp("2.2%"),
                    borderWidth: 1,
                    borderColor: "rgba(52,211,153,0.28)",
                    backgroundColor: "rgba(52,211,153,0.07)",
                  }}
                >
                  <Text
                    style={{
                      color: "#6EE7B7",
                      fontSize: RFValue(11.5),
                      lineHeight: RFValue(16),
                    }}
                  >
                    {successText}
                  </Text>
                </View>
              ) : null}

              {step === 1 ? (
                <>
                  <TextInput
                    placeholder="Email address"
                    placeholderTextColor="rgba(255,255,255,0.38)"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    value={email}
                    onChangeText={setEmail}
                    returnKeyType="next"
                    style={{
                      width: "100%",
                      height: hp("5.9%"),
                      borderRadius: wp("2.1%"),
                      borderWidth: 1,
                      borderColor: "rgba(255,255,255,0.24)",
                      backgroundColor: "rgba(18,17,15,0.76)",
                      color: "#FFFFFF",
                      paddingHorizontal: wp("4%"),
                      fontSize: RFValue(14.5),
                      marginBottom: hp("1.1%"),
                    }}
                  />

                  <View
                    style={{
                      position: "relative",
                      marginBottom: hp("1.1%"),
                    }}
                  >
                    <TextInput
                      placeholder="Password"
                      placeholderTextColor="rgba(255,255,255,0.38)"
                      secureTextEntry={!showPassword}
                      value={password}
                      onChangeText={setPassword}
                      returnKeyType="next"
                      style={{
                        width: "100%",
                        height: hp("5.9%"),
                        borderRadius: wp("2.1%"),
                        borderWidth: 1,
                        borderColor: "rgba(255,255,255,0.24)",
                        backgroundColor: "rgba(18,17,15,0.76)",
                        color: "#FFFFFF",
                        paddingLeft: wp("4%"),
                        paddingRight: wp("13%"),
                        fontSize: RFValue(14.5),
                      }}
                    />

                    <TouchableOpacity
                      onPress={() => setShowPassword((prev) => !prev)}
                      activeOpacity={0.76}
                      style={{
                        position: "absolute",
                        right: wp("3.5%"),
                        top: 0,
                        bottom: 0,
                        justifyContent: "center",
                      }}
                    >
                      {showPassword ? (
                        <EyeIcon
                          size={RFValue(19)}
                          color="rgba(255,255,255,0.54)"
                        />
                      ) : (
                        <EyeOffIcon
                          size={RFValue(19)}
                          color="rgba(255,255,255,0.54)"
                        />
                      )}
                    </TouchableOpacity>
                  </View>

                  <View style={{ position: "relative" }}>
                    <TextInput
                      placeholder="Confirm password"
                      placeholderTextColor="rgba(255,255,255,0.38)"
                      secureTextEntry={!showConfirm}
                      value={confirmPassword}
                      onChangeText={setConfirmPassword}
                      returnKeyType="done"
                      onSubmitEditing={goToStep2}
                      style={{
                        width: "100%",
                        height: hp("5.9%"),
                        borderRadius: wp("2.1%"),
                        borderWidth: 1,
                        borderColor: "rgba(255,255,255,0.24)",
                        backgroundColor: "rgba(18,17,15,0.76)",
                        color: "#FFFFFF",
                        paddingLeft: wp("4%"),
                        paddingRight: wp("13%"),
                        fontSize: RFValue(14.5),
                      }}
                    />

                    <TouchableOpacity
                      onPress={() => setShowConfirm((prev) => !prev)}
                      activeOpacity={0.76}
                      style={{
                        position: "absolute",
                        right: wp("3.5%"),
                        top: 0,
                        bottom: 0,
                        justifyContent: "center",
                      }}
                    >
                      {showConfirm ? (
                        <EyeIcon
                          size={RFValue(19)}
                          color="rgba(255,255,255,0.54)"
                        />
                      ) : (
                        <EyeOffIcon
                          size={RFValue(19)}
                          color="rgba(255,255,255,0.54)"
                        />
                      )}
                    </TouchableOpacity>
                  </View>

                  <TouchableOpacity
                    activeOpacity={0.88}
                    onPress={goToStep2}
                    disabled={loading || loadingOAuth}
                    style={{
                      marginTop: hp("2.2%"),
                      borderRadius: wp("2.1%"),
                      overflow: "hidden",
                      shadowColor: "#D5B356",
                      shadowOpacity: 0.2,
                      shadowRadius: 12,
                      shadowOffset: { width: 0, height: 6 },
                      elevation: 4,
                      opacity: loading || loadingOAuth ? 0.65 : 1,
                    }}
                  >
                    <LinearGradient
                      colors={["#E7CA66", "#D5B356", "#B88B37"]}
                      locations={[0, 0.5, 1]}
                      start={{ x: 0.5, y: 0 }}
                      end={{ x: 0.5, y: 1 }}
                      style={{
                        height: hp("5.9%"),
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Text
                        style={{
                          color: "#15130C",
                          fontSize: RFValue(14.5),
                          fontWeight: "700",
                        }}
                      >
                        Continue
                      </Text>
                    </LinearGradient>
                  </TouchableOpacity>

                  <View
                    style={{
                      marginTop: hp("2.2%"),
                      flexDirection: "row",
                      alignItems: "center",
                    }}
                  >
                    <View
                      style={{
                        flex: 1,
                        height: 1,
                        backgroundColor: "rgba(255,255,255,0.09)",
                      }}
                    />
                    <Text
                      style={{
                        marginHorizontal: wp("3%"),
                        color: "rgba(255,255,255,0.30)",
                        fontSize: RFValue(10.5),
                      }}
                    >
                      ATAU
                    </Text>
                    <View
                      style={{
                        flex: 1,
                        height: 1,
                        backgroundColor: "rgba(255,255,255,0.09)",
                      }}
                    />
                  </View>

                  <View style={{ marginTop: hp("1.4%") }}>
                    {OAuthButtons()}
                  </View>
                </>
              ) : (
                <>
                  <TextInput
                    placeholder="Full name"
                    placeholderTextColor="rgba(255,255,255,0.38)"
                    value={fullName}
                    onChangeText={setFullName}
                    returnKeyType="next"
                    style={{
                      width: "100%",
                      height: hp("5.9%"),
                      borderRadius: wp("2.1%"),
                      borderWidth: 1,
                      borderColor: "rgba(255,255,255,0.24)",
                      backgroundColor: "rgba(18,17,15,0.76)",
                      color: "#FFFFFF",
                      paddingHorizontal: wp("4%"),
                      fontSize: RFValue(14.5),
                      marginBottom: hp("1.1%"),
                    }}
                  />

                  <View
                    style={{
                      marginBottom: hp("1.1%"),
                    }}
                  >
                    <AddressHierarchyPicker
                      value={addressParts}
                      onChange={setAddressParts}
                    />
                  </View>

                  <TextInput
                    placeholder="Nomor handphone"
                    placeholderTextColor="rgba(255,255,255,0.38)"
                    keyboardType="phone-pad"
                    value={phone}
                    onChangeText={setPhone}
                    returnKeyType="next"
                    style={{
                      width: "100%",
                      height: hp("5.9%"),
                      borderRadius: wp("2.1%"),
                      borderWidth: 1,
                      borderColor: "rgba(255,255,255,0.24)",
                      backgroundColor: "rgba(18,17,15,0.76)",
                      color: "#FFFFFF",
                      paddingHorizontal: wp("4%"),
                      fontSize: RFValue(14.5),
                      marginBottom: hp("1.2%"),
                    }}
                  />

                  <Text
                    style={{
                      color: "rgba(255,255,255,0.52)",
                      fontSize: RFValue(12),
                      marginBottom: hp("0.7%"),
                    }}
                  >
                    Gender
                  </Text>

                  <View
                    style={{
                      flexDirection: "row",
                      gap: wp("2.4%"),
                    }}
                  >
                    {genderOptions.map((item) => {
                      const active = gender === item.value;

                      return (
                        <TouchableOpacity
                          key={item.value}
                          activeOpacity={0.82}
                          onPress={() => setGender(item.value)}
                          style={{
                            flex: 1,
                            height: hp("5.3%"),
                            borderRadius: wp("2.1%"),
                            borderWidth: 1,
                            borderColor: active
                              ? "rgba(232,199,90,0.52)"
                              : "rgba(255,255,255,0.16)",
                            backgroundColor: active
                              ? "rgba(232,199,90,0.11)"
                              : "rgba(255,255,255,0.04)",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <Text
                            style={{
                              color: active
                                ? "#E8C75A"
                                : "rgba(255,255,255,0.68)",
                              fontSize: RFValue(12.5),
                              fontWeight: "600",
                            }}
                          >
                            {item.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <View
                    style={{
                      marginTop: hp("1.2%"),
                      paddingHorizontal: wp("3.2%"),
                      paddingVertical: hp("1%"),
                      borderRadius: wp("2.1%"),
                      borderWidth: 1,
                      borderColor: "rgba(255,255,255,0.12)",
                      backgroundColor: "rgba(255,255,255,0.035)",
                    }}
                  >
                    <Text
                      style={{
                        color: "rgba(255,255,255,0.52)",
                        fontSize: RFValue(11.5),
                      }}
                      numberOfLines={1}
                    >
                      Email: {email.trim() || "-"}
                    </Text>
                  </View>

                  <TouchableOpacity
                    activeOpacity={0.88}
                    onPress={handleFinalStep}
                    disabled={loading || loadingOAuth}
                    style={{
                      marginTop: hp("2.2%"),
                      borderRadius: wp("2.1%"),
                      overflow: "hidden",
                      shadowColor: "#D5B356",
                      shadowOpacity: 0.2,
                      shadowRadius: 12,
                      shadowOffset: { width: 0, height: 6 },
                      elevation: 4,
                      opacity: loading || loadingOAuth ? 0.65 : 1,
                    }}
                  >
                    <LinearGradient
                      colors={["#E7CA66", "#D5B356", "#B88B37"]}
                      locations={[0, 0.5, 1]}
                      start={{ x: 0.5, y: 0 }}
                      end={{ x: 0.5, y: 1 }}
                      style={{
                        height: hp("5.9%"),
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      {loading || loadingOAuth ? (
                        <ActivityIndicator color="#15130C" />
                      ) : (
                        <Text
                          style={{
                            color: "#15130C",
                            fontSize: RFValue(14.5),
                            fontWeight: "700",
                          }}
                        >
                          {signupMode === "manual"
                            ? "Create account"
                            : "Save profile"}
                        </Text>
                      )}
                    </LinearGradient>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.76}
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
                      alignSelf: "flex-start",
                      marginTop: hp("1.2%"),
                      paddingVertical: hp("0.5%"),
                    }}
                  >
                    <Text
                      style={{
                        color: "rgba(255,255,255,0.68)",
                        fontSize: RFValue(12),
                      }}
                    >
                      Back
                    </Text>
                  </TouchableOpacity>
                </>
              )}
            </View>

            <View
              style={{
                marginTop: "auto",
                paddingTop: hp("3%"),
              }}
            >
              <Text
                style={{
                  color: "rgba(255,255,255,0.42)",
                  fontSize: RFValue(11.5),
                }}
              >
                Have an account?{" "}
                <Text
                  onPress={() => router.replace("/login")}
                  style={{
                    color: "#E8C75A",
                    fontWeight: "600",
                  }}
                >
                  Log in
                </Text>
              </Text>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}
