import React, { useMemo } from "react";
import { View, Text, TouchableOpacity, StatusBar } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { RFValue } from "react-native-responsive-fontsize";
import { supabase } from "@lib/supabase";
import { C, F } from "@components/auth/AuthTokens";
import { LockSquareIcon, WarningIcon } from "@lib/icons";

type Status = "blocked" | "suspended" | "deleted";

const COPY: Record<Status, { title: string; body: string }> = {
  blocked: {
    title: "Akun Diblokir",
    body: "Akun kamu diblokir oleh admin MyCoach. Kamu tidak bisa masuk sampai blokir dicabut.",
  },
  suspended: {
    title: "Akun Ditangguhkan",
    body: "Akses akun kamu ditangguhkan sementara oleh admin MyCoach.",
  },
  deleted: {
    title: "Akun Dihapus",
    body: "Akun kamu telah dihapus oleh admin MyCoach. Data pelatihan yang sudah berjalan tetap tersimpan di sistem.",
  },
};

/**
 * Layar terminal saat admin memblokir, menangguhkan, atau menghapus akun.
 * Dicapai dari gerbang boot (app/index.tsx) dan dari Sign In.
 */
export default function AccountBlocked() {
  const params = useLocalSearchParams<{ status?: string; reason?: string; until?: string }>();

  const status: Status = useMemo(() => {
    const s = params.status;
    return s === "suspended" || s === "deleted" ? s : "blocked";
  }, [params.status]);

  const untilLabel = useMemo(() => {
    if (!params.until) return null;
    const d = new Date(params.until);
    if (Number.isNaN(d.getTime())) return null;
    return d.toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short" });
  }, [params.until]);

  const copy = COPY[status];
  const Glyph = status === "suspended" ? WarningIcon : LockSquareIcon;

  async function backToSignIn() {
    // Akun suspended sengaja tidak di-sign-out otomatis supaya layar ini bisa
    // menampilkan sisa masa tangguhnya. Keluar dari sini baru mencabut sesinya.
    await supabase.auth.signOut().catch(() => {});
    router.replace("/sign-in");
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />

      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          paddingHorizontal: wp("8%"),
        }}
      >
        <View
          style={{
            width: wp("22%"),
            height: wp("22%"),
            borderRadius: wp("11%"),
            backgroundColor: status === "suspended" ? C.primarySurface : C.errorSurface,
            alignItems: "center",
            justifyContent: "center",
            marginBottom: hp("3%"),
          }}
        >
          <Glyph size={wp("10%")} color={status === "suspended" ? C.primary : C.error} />
        </View>

        <Text
          style={{
            fontFamily: F.heading,
            fontSize: RFValue(26),
            color: C.textPrimary,
            textAlign: "center",
            marginBottom: hp("1.2%"),
          }}
        >
          {copy.title}
        </Text>

        <Text
          style={{
            fontFamily: F.body,
            fontSize: RFValue(13),
            lineHeight: RFValue(20),
            color: C.textSecondary,
            textAlign: "center",
          }}
        >
          {copy.body}
        </Text>

        {untilLabel && (
          <View
            style={{
              marginTop: hp("2.5%"),
              paddingVertical: hp("1.4%"),
              paddingHorizontal: wp("5%"),
              borderRadius: wp("3%"),
              backgroundColor: C.surface,
              borderWidth: 1,
              borderColor: C.border,
            }}
          >
            <Text
              style={{
                fontFamily: F.body,
                fontSize: RFValue(11),
                color: C.textMuted,
                textAlign: "center",
              }}
            >
              Berlaku sampai
            </Text>
            <Text
              style={{
                fontFamily: F.bodySemiBold,
                fontSize: RFValue(13),
                color: C.primary,
                textAlign: "center",
                marginTop: 2,
              }}
            >
              {untilLabel}
            </Text>
          </View>
        )}

        {params.reason ? (
          <View
            style={{
              marginTop: hp("2.5%"),
              padding: wp("4%"),
              borderRadius: wp("3%"),
              backgroundColor: C.surface,
              borderWidth: 1,
              borderColor: C.border,
              width: "100%",
            }}
          >
            <Text style={{ fontFamily: F.body, fontSize: RFValue(11), color: C.textMuted }}>
              Alasan
            </Text>
            <Text
              style={{
                fontFamily: F.body,
                fontSize: RFValue(12),
                lineHeight: RFValue(19),
                color: C.textPrimary,
                marginTop: 4,
              }}
            >
              {params.reason}
            </Text>
          </View>
        ) : null}

        <Text
          style={{
            fontFamily: F.body,
            fontSize: RFValue(11),
            color: C.textMuted,
            textAlign: "center",
            marginTop: hp("3%"),
          }}
        >
          Hubungi dukungan MyCoach kalau kamu merasa ini keliru.
        </Text>

        <TouchableOpacity
          onPress={backToSignIn}
          activeOpacity={0.85}
          style={{
            marginTop: hp("4%"),
            width: "100%",
            paddingVertical: hp("1.8%"),
            borderRadius: wp("3%"),
            borderWidth: 1,
            borderColor: C.primary,
            alignItems: "center",
          }}
        >
          <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(13), color: C.primary }}>
            Kembali ke Sign In
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
