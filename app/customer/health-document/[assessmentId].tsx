// app/customer/health-document/[assessmentId].tsx — Figma_Customer/Profile/Health Assesment-1.png
// Detail 1 assessment: meta (Valid Until / Completed in / Assesed by) + 5 section
// collapsible (Goals, PAR-Q, Lifestyle, Body Measurement, Physical) + Download PDF.
import React, { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Image, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { useFocusEffect, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { heightPercentageToDP as hp } from "react-native-responsive-screen";

import HeaderActions, { useHeaderContentTop } from "@ui/BackChatHeader";
import { CategoryLoader } from "@ui/CategoryLoader";
import { showAppAlert } from "@ui/AppAlert";
import { supabase } from "@lib/supabase";
import { logErrorToServer } from "@lib/errorLogger";
import { buildHealthReportHtml } from "@lib/health/healthReportHtml";
import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import { svgIcon } from "@lib/icons";
import {
  goalsRows,
  parqRows,
  lifestyleRows,
  bodyRows,
  physicalRows,
  type HealthRow,
} from "@lib/health/healthRows";
import {
  formatShortDate,
  loadAssessmentById,
  validUntil,
  type Assessment,
} from "@lib/health/customerAssessments";

import GoalsSvg from "@icons/goals.svg";
import HealthSvg from "@icons/health.svg";
import RunSvg from "@icons/run.svg";
import BodyScaleSvg from "@icons/body-scale.svg";
import BodyScanSvg from "@icons/body-scan.svg";
import ChevronUpSvg from "@icons/chevron-up.svg";
import ChevronDownSvg from "@icons/chevron-down.svg";
import DownloadSvg from "@icons/download.svg";

const GoalsIcon = svgIcon(GoalsSvg);
const HealthIcon = svgIcon(HealthSvg);
const LifestyleIcon = svgIcon(RunSvg);
const BodyIcon = svgIcon(BodyScaleSvg);
const PhysicalIcon = svgIcon(BodyScanSvg);
const ChevronUpIcon = svgIcon(ChevronUpSvg);
const ChevronDownIcon = svgIcon(ChevronDownSvg);
const DownloadIcon = svgIcon(DownloadSvg);

const H_PAD = cw(4.3);

type Section = {
  key: string;
  title: string;
  Icon: React.FC<{ size?: number; color?: string }>;
  rows: HealthRow[];
};

export default function CustomerHealthAssessmentDetail() {
  const { assessmentId } = useLocalSearchParams<{ assessmentId: string }>();
  const headerTop = useHeaderContentTop();
  const insets = useSafeAreaInsets();

  const [item, setItem] = useState<Assessment | null>(null);
  const [loading, setLoading] = useState(true);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data: auth } = await supabase.auth.getUser();
      const uid = auth.user?.id;
      if (!uid || !assessmentId) return;
      setItem(await loadAssessmentById(uid, String(assessmentId)));
    } catch (e) {
      logErrorToServer({ error: e, tag: "CustomerHealthAssessmentDetail:load" });
    } finally {
      setLoading(false);
    }
  }, [assessmentId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const sections: Section[] = useMemo(
    () => [
      { key: "goals", title: "Goals", Icon: GoalsIcon, rows: goalsRows(item?.goals_data) },
      { key: "parq", title: "Health Screening (PAR-Q)", Icon: HealthIcon, rows: parqRows(item?.parq_data) },
      { key: "lifestyle", title: "Lifestyle", Icon: LifestyleIcon, rows: lifestyleRows(item?.lifestyle_data) },
      { key: "body", title: "Body Measurement", Icon: BodyIcon, rows: bodyRows(item?.body_measurement_data) },
      { key: "physical", title: "Physical", Icon: PhysicalIcon, rows: physicalRows(item?.physical_data) },
    ],
    [item]
  );

  const hasData = sections.some((s) => s.rows.length > 0);

  const handleDownloadPdf = useCallback(async () => {
    if (!item) return;
    setBusy(true);
    try {
      const { data: auth } = await supabase.auth.getUser();
      const { data: prof } = await supabase
        .from("profiles_public")
        .select("full_name")
        .eq("id", auth.user?.id ?? "")
        .maybeSingle();

      // expo-print/expo-sharing modul native — di-import saat dipakai supaya binary
      // yang belum di-rebuild tidak meledak begitu layar dibuka.
      const Print = await import("expo-print");
      const Sharing = await import("expo-sharing");

      const html = buildHealthReportHtml({
        customerName: prof?.full_name ?? "Member",
        assessedBy: item.trainerName ?? null,
        assessedAt: item.assessedAt ?? null,
        validUntil: validUntil(item.assessedAt)?.toISOString() ?? null,
        sections: sections.map((s) => ({ title: s.title, rows: s.rows })),
      });

      const { uri } = await Print.printToFileAsync({ html });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: "application/pdf", UTI: "com.adobe.pdf" });
      } else {
        showAppAlert({ type: "success", title: "PDF dibuat", message: uri });
      }
    } catch (e: any) {
      logErrorToServer({ error: e, tag: "CustomerHealthAssessmentDetail:pdf" });
      showAppAlert({
        type: "error",
        title: "Gagal membuat PDF",
        message: String(e?.message ?? "").includes("ExpoPrint")
          ? "Fitur PDF butuh aplikasi versi terbaru (rebuild native)."
          : e?.message ?? "Coba lagi.",
      });
    } finally {
      setBusy(false);
    }
  }, [item, sections]);

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <HeaderActions backTo="back" title="Health Assessment" hideChat forceDark />
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <CategoryLoader label="Memuat detail…" />
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <HeaderActions backTo="back" title="Health Assessment" hideChat forceDark />

      <ScrollView
        contentContainerStyle={{ paddingTop: headerTop, paddingBottom: hp("3%") }}
        showsVerticalScrollIndicator={false}
      >
        {/* Meta */}
        <View style={{ paddingHorizontal: H_PAD, paddingBottom: cw(4) }}>
          <Text style={{ fontFamily: F.body, fontSize: cw(3.2), color: C.textSecondary }}>Valid Until</Text>
          <Text style={{ fontFamily: F.body, fontSize: cw(3.6), color: C.textPrimary, marginTop: cw(1.2) }}>
            {formatShortDate(validUntil(item?.assessedAt))}
          </Text>

          <View style={{ flexDirection: "row", gap: cw(3), marginTop: cw(4) }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.body, fontSize: cw(3.2), color: C.textSecondary }}>Completed in</Text>
              <Text style={{ fontFamily: F.body, fontSize: cw(3.6), color: C.textPrimary, marginTop: cw(1.2) }}>
                {formatShortDate(item?.assessedAt)}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.body, fontSize: cw(3.2), color: C.textSecondary }}>Assesed by</Text>
              {item?.trainerName ? (
                <View style={{ flexDirection: "row", alignItems: "center", gap: cw(1.8), marginTop: cw(1.2) }}>
                  {item.trainerAvatar ? (
                    <Image
                      source={{ uri: item.trainerAvatar }}
                      style={{ width: cw(5), height: cw(5), borderRadius: cw(2.5), backgroundColor: C.surfaceAlt }}
                    />
                  ) : (
                    <View style={{ width: cw(5), height: cw(5), borderRadius: cw(2.5), backgroundColor: C.surfaceAlt }} />
                  )}
                  <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.body, fontSize: cw(3.5), color: C.textPrimary }}>
                    {item.trainerName}
                  </Text>
                </View>
              ) : (
                <Text style={{ fontFamily: F.body, fontSize: cw(3.6), color: C.textPrimary, marginTop: cw(1.2) }}>
                  Diisi sendiri
                </Text>
              )}
            </View>
          </View>
        </View>

        <View style={{ height: 1, backgroundColor: C.border }} />

        <View style={{ paddingHorizontal: H_PAD, paddingTop: hp("2%") }}>
          {!hasData ? (
            <Text
              style={{
                fontFamily: F.body,
                fontSize: cw(3.4),
                color: C.textSecondary,
                textAlign: "center",
                marginTop: hp("6%"),
              }}
            >
              Assessment ini belum berisi data.
            </Text>
          ) : (
            sections
              .filter((s) => s.rows.length > 0)
              .map((s) => {
                const open = !collapsed[s.key];
                return (
                  <View
                    key={s.key}
                    style={{
                      backgroundColor: C.surface,
                      borderRadius: cw(3.2),
                      padding: cw(4),
                      marginBottom: hp("1.4%"),
                    }}
                  >
                    <TouchableOpacity
                      activeOpacity={0.85}
                      onPress={() => setCollapsed((c) => ({ ...c, [s.key]: open }))}
                      style={{ flexDirection: "row", alignItems: "center", gap: cw(2.4) }}
                    >
                      <s.Icon size={cw(4.8)} color={C.textPrimary} />
                      <Text style={{ flex: 1, fontFamily: F.bodyMedium, fontSize: cw(3.9), color: C.textPrimary }}>
                        {s.title}
                      </Text>
                      {open ? (
                        <ChevronUpIcon size={cw(4.2)} color={C.textSecondary} />
                      ) : (
                        <ChevronDownIcon size={cw(4.2)} color={C.textSecondary} />
                      )}
                    </TouchableOpacity>

                    {open ? (
                      <View
                        style={{
                          flexDirection: "row",
                          flexWrap: "wrap",
                          marginTop: cw(3),
                          rowGap: cw(3),
                        }}
                      >
                        {s.rows.map((r, i) => (
                          <View key={`${r.label}-${i}`} style={{ width: "50%", paddingRight: cw(2) }}>
                            <Text style={{ fontFamily: F.body, fontSize: cw(3.1), color: C.textSecondary }}>
                              {r.label}
                            </Text>
                            <Text
                              style={{
                                fontFamily: F.body,
                                fontSize: cw(3.5),
                                color: r.risk ? C.primary : C.textPrimary,
                                marginTop: cw(1),
                              }}
                            >
                              {r.value}
                            </Text>
                          </View>
                        ))}
                      </View>
                    ) : null}
                  </View>
                );
              })
          )}
        </View>
      </ScrollView>

      {hasData ? (
        <View style={{ paddingHorizontal: H_PAD, paddingBottom: insets.bottom + cw(3), paddingTop: cw(2) }}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={handleDownloadPdf}
            disabled={busy}
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: cw(2.4),
              backgroundColor: C.primary,
              borderRadius: cw(3.2),
              paddingVertical: cw(4),
              opacity: busy ? 0.7 : 1,
            }}
          >
            {busy ? (
              <ActivityIndicator color={C.bg} />
            ) : (
              <>
                <DownloadIcon size={cw(4.6)} color={C.bg} />
                <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(4), color: C.bg }}>Download PDF</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      ) : null}
    </View>
  );
}
