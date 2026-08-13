// app/customer/health-document/index.tsx — Figma_Customer/Profile/Health Assesment.png
// Ringkasan: 1 kartu "Active Assessment" + daftar "History". Detail lengkapnya
// pindah ke [assessmentId].tsx (Health Assesment-1.png).
import React, { useCallback, useState } from "react";
import { Image, RefreshControl, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { heightPercentageToDP as hp } from "react-native-responsive-screen";

import HeaderActions, { useHeaderContentTop } from "@ui/BackChatHeader";
import { CategoryLoader } from "@ui/CategoryLoader";
import { supabase } from "@lib/supabase";
import { logErrorToServer } from "@lib/errorLogger";
import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import { svgIcon } from "@lib/icons";
import {
  ACTIVE_ID,
  formatShortDate,
  isExpired,
  loadActiveAssessment,
  loadAssessmentHistory,
  validUntil,
  type Assessment,
} from "@lib/health/customerAssessments";

import ChevronRightSvg from "@icons/chevron-right.svg";
import AssessmentSvg from "@icons/assesment.svg";

const ChevronIcon = svgIcon(ChevronRightSvg);
const EmptyIcon = svgIcon(AssessmentSvg);

const H_PAD = cw(4.3);

function CoachRow({ item }: { item: Assessment }) {
  // Assessment bisa diisi customer sendiri lewat Goals Setting — tidak ada coach
  // yang bisa ditampilkan, jadi jangan render avatar kosong + tanda "-".
  if (!item.trainerName) {
    return (
      <Text style={{ fontFamily: F.body, fontSize: cw(3.5), color: C.textPrimary, marginTop: cw(1.4) }}>
        Diisi sendiri
      </Text>
    );
  }
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: cw(1.8), marginTop: cw(1.4) }}>
      {item.trainerAvatar ? (
        <Image
          source={{ uri: item.trainerAvatar }}
          style={{ width: cw(5), height: cw(5), borderRadius: cw(2.5), backgroundColor: C.surfaceAlt }}
        />
      ) : (
        <View style={{ width: cw(5), height: cw(5), borderRadius: cw(2.5), backgroundColor: C.surfaceAlt }} />
      )}
      <Text numberOfLines={1} style={{ fontFamily: F.body, fontSize: cw(3.5), color: C.textPrimary }}>
        {item.trainerName}
      </Text>
    </View>
  );
}

function MetaCol({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={{ fontFamily: F.body, fontSize: cw(3.2), color: C.textSecondary }}>{label}</Text>
      <Text style={{ fontFamily: F.body, fontSize: cw(3.5), color: C.textPrimary, marginTop: cw(1.4) }}>{value}</Text>
    </View>
  );
}

export default function CustomerHealthAssessmentList() {
  const headerTop = useHeaderContentTop();
  const [active, setActive] = useState<Assessment | null>(null);
  const [history, setHistory] = useState<Assessment[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data: auth } = await supabase.auth.getUser();
      const uid = auth.user?.id;
      if (!uid) return;
      const [a, h] = await Promise.all([loadActiveAssessment(uid), loadAssessmentHistory(uid)]);
      setActive(a);
      setHistory(h);
    } catch (e) {
      logErrorToServer({ error: e, tag: "CustomerHealthAssessmentList:load" });
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const activeValid = validUntil(active?.assessedAt);
  const expired = isExpired(active?.assessedAt);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <HeaderActions backTo="back" title="Health Assessment" hideChat forceDark />

      {loading ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <CategoryLoader label="Memuat health assessment…" />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: H_PAD, paddingTop: headerTop, paddingBottom: hp("6%") }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} colors={[C.primary]} />
          }
        >
          {active ? (
            <>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: cw(2) }}>
                <Text style={{ fontFamily: F.bodyMedium, fontSize: cw(4), color: C.textPrimary }}>Active Assessment</Text>
                <View
                  style={{
                    backgroundColor: expired ? C.errorSurface : C.primarySurface,
                    borderRadius: cw(2),
                    paddingHorizontal: cw(3),
                    paddingVertical: cw(1.8),
                  }}
                >
                  <Text style={{ fontFamily: F.body, fontSize: cw(3.1), color: expired ? C.error : C.primary }}>
                    {expired ? "Expired " : "Valid until "}
                    {formatShortDate(activeValid)}
                  </Text>
                </View>
              </View>

              <View
                style={{
                  backgroundColor: C.surface,
                  borderRadius: cw(3.2),
                  padding: cw(4),
                  marginTop: hp("1.4%"),
                }}
              >
                <View style={{ flexDirection: "row", gap: cw(3) }}>
                  <MetaCol label="Completed in" value={formatShortDate(active.assessedAt)} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: F.body, fontSize: cw(3.2), color: C.textSecondary }}>Coach</Text>
                    <CoachRow item={active} />
                  </View>
                </View>

                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => router.push(`/customer/health-document/${ACTIVE_ID}`)}
                  style={{
                    alignSelf: "flex-end",
                    backgroundColor: C.primary,
                    borderRadius: cw(2.4),
                    paddingHorizontal: cw(6),
                    paddingVertical: cw(2.6),
                    marginTop: hp("2%"),
                  }}
                >
                  <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.6), color: C.bg }}>Detail</Text>
                </TouchableOpacity>
              </View>
            </>
          ) : (
            <View style={{ alignItems: "center", paddingVertical: hp("8%") }}>
              <EmptyIcon size={cw(14)} color={C.textMuted} />
              <Text
                style={{
                  fontFamily: F.bodyMedium,
                  fontSize: cw(4),
                  color: C.textPrimary,
                  marginTop: cw(4),
                  textAlign: "center",
                }}
              >
                Belum ada health assessment
              </Text>
              <Text
                style={{
                  fontFamily: F.body,
                  fontSize: cw(3.3),
                  color: C.textSecondary,
                  marginTop: cw(2),
                  textAlign: "center",
                  lineHeight: cw(5),
                }}
              >
                Coach akan mengisi assessment ini bersamamu di sesi pertama.
              </Text>
            </View>
          )}

          {history.length > 0 ? (
            <>
              <Text
                style={{
                  fontFamily: F.bodyMedium,
                  fontSize: cw(4),
                  color: C.textPrimary,
                  marginTop: hp("3%"),
                  marginBottom: hp("1.4%"),
                }}
              >
                History
              </Text>

              {history.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  activeOpacity={0.85}
                  onPress={() => router.push(`/customer/health-document/${item.id}`)}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: cw(3),
                    backgroundColor: C.surface,
                    borderRadius: cw(3.2),
                    padding: cw(4),
                    marginBottom: hp("1.4%"),
                  }}
                >
                  <MetaCol label="Valid Until" value={formatShortDate(validUntil(item.assessedAt))} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: F.body, fontSize: cw(3.2), color: C.textSecondary }}>Coach</Text>
                    <CoachRow item={item} />
                  </View>
                  <ChevronIcon size={cw(4.2)} color={C.textSecondary} />
                </TouchableOpacity>
              ))}
            </>
          ) : null}
        </ScrollView>
      )}
    </View>
  );
}
