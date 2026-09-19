//app/(auth)/signup/role.tsx
import React, { useEffect, useState } from "react";
import { View, TouchableOpacity, Text, ActivityIndicator, StatusBar } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { GroupIcon as UserGroupIcon } from "@lib/icons";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { RFValue } from "react-native-responsive-fontsize";
import { supabase } from "@lib/supabase";
import { ensureRoleRecord } from "@lib/profile";
import { logErrorToServer } from "@lib/errorLogger";
import { C, F } from "@components/auth/AuthTokens";
import { BackIcon, WeightlifterIcon } from "@components/auth/icons";
import { safeBack } from "@lib/auth/safeBack";

type AppRole = "customer" | "trainer";

const ROLE_CARDS: {
  role: AppRole;
  title: string;
  description: string;
  icon: React.ComponentType<{ size?: number; color?: string }>;
}[] = [
  {
    role: "customer",
    title: "MEMBERS",
    description: "Find and book professional coaches, join training sessions, and track your coaching journey",
    icon: WeightlifterIcon,
  },
  {
    role: "trainer",
    title: "COACH",
    description: "Offer your coaching services, manage bookings, and build your client base",
    icon: UserGroupIcon,
  },
];

export default function RoleSelect() {
  const router = useRouter();
  const params = useLocalSearchParams<{ from?: string; provider?: string }>();
  const from = params.from;
  const provider =
    params.provider === "apple" || params.provider === "google" ? params.provider : undefined;
  const isOAuthProfileCompletionFlow = from === "oauth";
  const isExistingUserFlow = from === "login" || from === "boot";

  const [submittingRole, setSubmittingRole] = useState<AppRole | null>(null);
  const [selectedRole, setSelectedRole] = useState<AppRole | null>(null);

  // expo-router lazy-bundles routes — navigasi pertama ke rute yang belum
  // pernah dibuka di sesi ini (mis. trainer-quiz) bisa sempat nyasar ke rute
  // tetangga yang bundle-nya sudah termuat (mis. /signup index) sebelum bundle
  // targetnya siap. Warm-up di sini supaya tap pertama langsung benar.
  useEffect(() => {
    router.prefetch("/signup/trainer-quiz");
    router.prefetch("/signup");
  }, []);

  const goSignupFlow = (role: AppRole) => {
    if (role === "trainer") {
      router.push({
        pathname: "/signup/trainer-quiz",
        params: {
          ...(isOAuthProfileCompletionFlow ? { from: "oauth" } : {}),
          ...(provider ? { provider } : {}),
        },
      });
      return;
    }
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
        goSignupFlow(picked);
        return;
      }

      const user = data.user;

      const { data: existingProfile } = await supabase
        .from("profiles")
        .select("phone, gender")
        .eq("id", user.id)
        .maybeSingle();

      if (!existingProfile?.phone || !existingProfile?.gender) {
        router.replace({
          pathname: "/signup",
          params: { role: picked, from: "oauth" },
        });
        return;
      }

      const meta: any = user.user_metadata || {};
      const rawEmail = user.email ?? meta.email ?? meta.user_email ?? meta.mail ?? null;
      const fullName = meta.full_name ?? meta.name ?? meta.user_name ?? meta.given_name ?? null;
      const avatar_url = meta.avatar_url ?? meta.picture ?? null;

      try {
        const { error: updMetaErr } = await supabase.auth.updateUser({
          data: { ...meta, role: picked },
        });
        if (updMetaErr) {
          await logErrorToServer({ error: updMetaErr, tag: "RoleSelect:updateUserRole(existingUser)" });
        }
      } catch (e) { /* ignore */ }

      let safeEmail = rawEmail;
      if (rawEmail) {
        // RPC tanpa parameter (memeriksa email akun ini sendiri) — profiles milik user lain
        // tidak lagi bisa dibaca langsung oleh client.
        const { data: emailTaken, error: emailCheckErr } = await supabase.rpc("email_taken_by_other");

        if (emailCheckErr) {
          await logErrorToServer({ error: emailCheckErr, tag: "RoleSelect:checkProfilesByEmail" });
        }
        if (emailTaken === true) {
          safeEmail = null;
        }
      }

      const { error: upsertErr } = await supabase.from("profiles").upsert(
        { id: user.id, email: safeEmail, role: picked, full_name: fullName, avatar_url },
        { onConflict: "id" }
      );
      if (upsertErr) {
        await logErrorToServer({ error: upsertErr, tag: "RoleSelect:profilesUpsert(existingUser)" });
      }

      try {
        void ensureRoleRecord(user.id, picked);
      } catch (e) { /* ignore */ }

      router.replace(picked === "trainer" ? "/trainer" : "/customer");
    } catch (e: any) {
      await logErrorToServer({ error: e, tag: "RoleSelect:handleExistingUserRole(catch)" });
      router.replace("/sign-in");
    } finally {
      setSubmittingRole(null);
    }
  };

  // Figma: memilih kartu hanya menandai pilihan; perpindahan layar terjadi
  // lewat tombol "Next" di bawah, bukan langsung saat kartu ditap.
  const onPickRole = (role: AppRole) => {
    setSelectedRole(role);
  };

  const onNext = () => {
    if (!selectedRole || submittingRole) return;
    if (isExistingUserFlow) {
      void handleExistingUserRole(selectedRole);
    } else {
      goSignupFlow(selectedRole);
    }
  };

  const isBusy = (role: AppRole) => submittingRole === role;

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
            Select Sign Up
          </Text>
        </View>

        <View style={{ paddingHorizontal: wp("7%"), paddingTop: hp("3%"), gap: hp("2%") }}>
          {ROLE_CARDS.map(({ role, title, description, icon: Icon }) => {
            const busy = isBusy(role);
            const isSelected = selectedRole === role;
            return (
              <TouchableOpacity
                key={role}
                onPress={() => onPickRole(role)}
                activeOpacity={0.85}
                disabled={!!submittingRole}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  backgroundColor: C.surface,
                  borderWidth: 1,
                  borderColor: isSelected ? C.primary : C.border,
                  borderRadius: 16,
                  padding: wp("5%"),
                  opacity: submittingRole && !busy ? 0.5 : 1,
                }}
              >
                <View style={{ marginRight: wp("4%") }}>
                  {busy ? (
                    <ActivityIndicator color={C.primary} />
                  ) : (
                    <Icon size={RFValue(40)} color={isSelected ? C.primary : C.textSecondary} />
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      fontFamily: F.heading,
                      fontSize: RFValue(20),
                      color: isSelected ? C.primary : C.textPrimary,
                      letterSpacing: 0.5,
                      marginBottom: 4,
                    }}
                  >
                    {title}
                  </Text>
                  <Text style={{ fontFamily: F.body, fontSize: RFValue(12), color: C.textSecondary, lineHeight: RFValue(12) * 1.5 }}>
                    {description}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={{ flex: 1 }} />

        <View style={{ paddingHorizontal: wp("7%"), paddingBottom: hp("3%") }}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={onNext}
            disabled={!selectedRole || !!submittingRole}
            style={{
              backgroundColor: C.primary,
              borderRadius: 12,
              paddingVertical: hp("1.8%"),
              alignItems: "center",
              justifyContent: "center",
              opacity: !selectedRole || submittingRole ? 0.4 : 1,
            }}
          >
            {submittingRole ? (
              <ActivityIndicator color={C.bg} />
            ) : (
              <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(14), color: C.bg }}>
                Next
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </View>
  );
}
