//app/(auth)/signup/role.tsx
import React, { useState } from "react";
import {
  View,
  TouchableOpacity,
  Text,
  useWindowDimensions,
  ActivityIndicator,
} from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { LogoMarkSmall } from "@ui/LogoMarkSmall";
import { AnimatedContainer, useFadeSlide } from "@ui/Ani";
import { UserIcon, UserGroupIcon } from "react-native-heroicons/solid";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import { RFValue } from "react-native-responsive-fontsize";
import { supabase } from "@lib/supabase";
import { ensureRoleRecord } from "@lib/profile";
import { logErrorToServer } from "@lib/errorLogger";

type AppRole = "customer" | "trainer";

export default function RoleSelect() {
  const router = useRouter();
  const params = useLocalSearchParams<{ from?: string; provider?: string }>();
  const from = params.from;
  const provider =
    params.provider === "apple" || params.provider === "google"
      ? params.provider
      : undefined;
  const isOAuthProfileCompletionFlow = from === "oauth";
  const isExistingUserFlow = from === "login" || from === "boot";

  const c1 = useFadeSlide(0, 28, 420);
  const c2 = useFadeSlide(80, 28, 420);
  const foot = useFadeSlide(180, 10, 360);
  const { width } = useWindowDimensions();
  const isTablet = width >= 768;

  const [submittingRole, setSubmittingRole] = useState<AppRole | null>(null);

  const goSignupFlow = (role: AppRole) => {
    router.push({
      pathname: "/signup",
      params: {
        role,
        ...(isOAuthProfileCompletionFlow ? { from: "oauth" } : {}),
        ...(provider ? { provider } : {}),
      },
    });
  };

  const handleExistingUserRole = async (picked: AppRole) => {
    try {
      setSubmittingRole(picked);

      const { data, error } = await supabase.auth.getUser();
      if (error || !data.user) {
        // Tidak ada user → fallback ke signup biasa
        console.log("[RoleSelect] no user, fallback to signup");
        goSignupFlow(picked);
        return;
      }

      const user = data.user;

      // 1) Cek apakah profil sudah lengkap (misal: phone dan gender sudah diisi)
      // Jika belum, arahkan ke step 2 untuk melengkapi profil TANPA meresmikan role-nya
      const { data: existingProfile } = await supabase
        .from("profiles")
        .select("phone, gender")
        .eq("id", user.id)
        .maybeSingle();

      if (!existingProfile?.phone || !existingProfile?.gender) {
        router.replace({
          pathname: "/signup",
          params: {
            role: picked,
            from: "oauth",
          },
        });
        return;
      }

      // --- JIKA PROFIL SUDAH LENGKAP (Kasus existing user yang role-nya null/kosong) ---
      const meta: any = user.user_metadata || {};

      const rawEmail =
        user.email ?? meta.email ?? meta.user_email ?? meta.mail ?? null;
      const fullName =
        meta.full_name ??
        meta.name ??
        meta.user_name ??
        meta.given_name ??
        null;
      const avatar_url =
        meta.avatar_url ??
        meta.picture ??
        null;

      // 2) Update metadata Supabase → simpan role di user_metadata
      try {
        const { error: updMetaErr } = await supabase.auth.updateUser({
          data: {
            ...meta,
            role: picked, // "trainer" | "customer"
          },
        });
        if (updMetaErr) {
          console.log("[RoleSelect] updateUser meta role error:", updMetaErr);
          await logErrorToServer({
            error: updMetaErr,
            tag: "RoleSelect:updateUserRole(existingUser)",
          });
        }
      } catch (e) {
        console.log("[RoleSelect] updateUser meta role catch:", e);
      }

      // 3) Cek dulu apakah email sudah dipakai user lain di profiles
      let safeEmail = rawEmail;

      if (rawEmail) {
        const { data: existingByEmail, error: emailCheckErr } = await supabase
          .from("profiles")
          .select("id")
          .eq("email", rawEmail)
          .maybeSingle();

        if (emailCheckErr) {
          console.log("[RoleSelect] check profiles by email error:", emailCheckErr);
          await logErrorToServer({
            error: emailCheckErr,
            tag: "RoleSelect:checkProfilesByEmail",
          });
        }

        if (existingByEmail && existingByEmail.id !== user.id) {
          // Email sudah dipakai user lain → kosongkan supaya tidak bentrok unique constraint
          console.log(
            "[RoleSelect] email already used by another profile, set email = null to avoid conflict"
          );
          safeEmail = null;
        }
      }

      // 4) Upsert ke profiles berbasis id
      const { error: upsertErr } = await supabase.from("profiles").upsert(
        {
          id: user.id,
          email: safeEmail,     // sudah dipastikan aman dari duplicate
          role: picked,
          full_name: fullName,
          avatar_url,
        },
        { onConflict: "id" }
      );

      if (upsertErr) {
        console.log("[RoleSelect] profiles upsert error:", upsertErr);
        await logErrorToServer({
          error: upsertErr,
          tag: "RoleSelect:profilesUpsert(existingUser)",
        });
        // jangan langsung throw, biarkan tetap lanjut redirect supaya user nggak ke-loop,
        // tapi log error buat dianalisis
      }

      // 5) Pastikan row role spesifik (trainer / customer) ada
      try {
        void ensureRoleRecord(user.id, picked);
      } catch (e) {
        console.log("[RoleSelect] ensureRoleRecord err:", e);
      }

      // 6) Redirect ke dashboard sesuai role
      router.replace(picked === "trainer" ? "/trainer" : "/customer");
    } catch (e: any) {
      await logErrorToServer({
        error: e,
        tag: "RoleSelect:handleExistingUserRole(catch)",
      });
      // kalau ada error besar, balikin ke login
      router.replace("/login");
    } finally {
      setSubmittingRole(null);
    }
  };


  const onPickRole = (role: AppRole) => {
    if (isExistingUserFlow) {
      void handleExistingUserRole(role);
    } else {
      goSignupFlow(role);
    }
  };

  const isBusy = (role: AppRole) => submittingRole === role;

  return (
    <LinearGradient
    colors={["#000000", "#1C1B1B", "#0D0D0D"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
      style={{ flex: 1 }} 
    >
      <View
        className="flex-1 justify-between"
        style={{
          paddingHorizontal: wp("6%"),
          paddingBottom: hp("6%"),
          paddingTop: hp("11%"),
        }}
      >
        {/* Progress Bar */}
        <View
          className="flex-row items-center justify-center"
          style={{
            marginBottom: hp("4%"),
            marginTop: hp("1%"),
          }}
        >
          <View
            className="rounded-full bg-white"
            style={{ width: wp("35%"), height: 3 }}
          />
          <View
            className="rounded-full bg-[#4C4C4C] opacity-60"
            style={{ width: wp("35%"), height: 3 }}
          />
        </View>

        {/* Role Options */}
        <View
          className="flex-row justify-around"
          style={{ marginTop: hp("1%") }}
        >
          {/* Customer */}
          <AnimatedContainer style={c1}>
            <TouchableOpacity
              onPress={() => onPickRole("customer")}
              activeOpacity={0.85}
              disabled={!!submittingRole}
              className="justify-center items-center"
              style={{
                // backgroundColor: "#0D0D0D",
                width: wp("35%"),
                height: wp("35%"),
                borderRadius: wp("5%"),
                shadowColor: "#000",
                shadowOffset: { width: 0, height: 3 },
                shadowOpacity: 0.4,
                shadowRadius: 6,
                elevation: 5,
                opacity: submittingRole && submittingRole !== "customer" ? 0.6 : 1,
              }}
            >
              <LinearGradient
      colors={["#E7CA66", "#C79B44", "#B8860B"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{
        width: "100%",
        height: "100%",
        justifyContent: "center",
        alignItems: "center",
        borderRadius: wp("5%"),
      }}
    >
              {isBusy("customer") ? (
                <ActivityIndicator color="#F3E8C9" />
              ) : (
                <>
                  <UserIcon size={RFValue(46)} color="#fff" />
                  <Text
                    className="text-white text-center font-medium"
                    style={{
                      fontSize: RFValue(13),
                      marginTop: hp("1%"),
                    }}
                  >
                    Customer
                  </Text>
                </>
              )}
              </LinearGradient>
            </TouchableOpacity>
          </AnimatedContainer>

          {/* Trainer */}
          <AnimatedContainer style={c2}>
            <TouchableOpacity
              onPress={() => onPickRole("trainer")}
              activeOpacity={0.85}
              disabled={!!submittingRole}
              className="justify-center items-center"
              style={{
                backgroundColor: "#7A6430",
                width: wp("35%"),
                height: wp("35%"),
                borderRadius: wp("5%"),
                shadowColor: "#000",
                shadowOffset: { width: 0, height: 3 },
                shadowOpacity: 0.4,
                shadowRadius: 6,
                elevation: 5,
                opacity: submittingRole && submittingRole !== "trainer" ? 0.6 : 1,
              }}
            >
              {isBusy("trainer") ? (
                <ActivityIndicator color="#F3E8C9" />
              ) : (
                <>
                  <UserGroupIcon size={RFValue(46)} color="#C79B44" />
                  <Text
                    className="text-white text-center font-medium"
                    style={{
                      fontSize: RFValue(13),
                      marginTop: hp("1%"),
                    }}
                  >
                    Coach
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </AnimatedContainer>
        </View>

        {/* Footer */}
        <AnimatedContainer style={foot}>
          <View className="items-center" style={{ marginBottom: hp("-1%") }}>
            <LogoMarkSmall size={wp(isTablet ? "5%" : "10%")} />
          </View>
        </AnimatedContainer>
      </View>
    </LinearGradient>
  );
}
