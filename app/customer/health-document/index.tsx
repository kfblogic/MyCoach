// app/customer/health-document/index.tsx
import React, { useCallback, useEffect, useRef, useState } from "react";
import { View, Text, ScrollView, ActivityIndicator, RefreshControl } from "react-native";
import GradientPage from "@ui/GradientPage";
import BackHeader from "@ui/BackHeader";
import { useFocusEffect } from "expo-router";
import {
  HeartIcon, ClipboardDocumentListIcon, ExclamationTriangleIcon, CheckCircleIcon,
} from "react-native-heroicons/solid";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { TouchableOpacity } from "react-native";
import { supabase } from "@lib/supabase";
import { showAppAlert } from "@ui/AppAlert";
import { buildHealthReportHtml } from "@lib/health/healthReportHtml";
import { useTheme } from "@hooks/useTheme";
import { logErrorToServer } from "@lib/errorLogger";
import {
  type HealthRow, type HealthProfile,
  goalsRows, parqRows, lifestyleRows, bodyRows, physicalRows, formatHealthDate as formatUpdated,
} from "@lib/health/healthRows";

// Defined outside component — prevents new ref on every parent re-render
const SectionTitle = ({
  icon, title, count, textColor,
}: {
  icon: React.ReactNode; title: string; count: number; textColor: string;
}) => (
  <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 6, marginBottom: 10 }}>
    {icon}
    <Text style={{ color: textColor, fontWeight: "800", fontSize: wp("4%") }}>{title}</Text>
    <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, backgroundColor: "#E7CA6620" }}>
      <Text style={{ color: "#C79B44", fontSize: 11, fontWeight: "700" }}>{count}</Text>
    </View>
  </View>
);

export default function CustomerHealthDocument() {
  const { theme, colors } = useTheme();
  const isLight = theme === "light";
  const [health, setHealth] = useState<HealthProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const mountedRef = useRef(true);
  useEffect(() => { return () => { mountedRef.current = false; }; }, []);

  const load = useCallback(async () => {
    try {
      const { data: auth } = await supabase.auth.getUser();
      const uid = auth.user?.id;
      if (!uid) {
        if (mountedRef.current) setHealth(null);
        return;
      }
      const { data, error } = await supabase
        .from("customer_health_profiles")
        .select("goals_data, parq_data, lifestyle_data, body_measurement_data, physical_data, filled_by_trainer_name, updated_at")
        .eq("customer_id", uid)
        .maybeSingle();
      if (error) {
        logErrorToServer({ error, tag: "CustomerHealthDocument:load" });
        return;
      }
      if (mountedRef.current) setHealth((data ?? null) as HealthProfile | null);
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const gRows = goalsRows(health?.goals_data);
  const pqRows = parqRows(health?.parq_data);
  const lsRows = lifestyleRows(health?.lifestyle_data);
  const bmRows = bodyRows(health?.body_measurement_data);
  const phRows = physicalRows(health?.physical_data);
  const riskRows = [...pqRows, ...phRows].filter((r) => r.risk);
  const hasData = gRows.length > 0 || pqRows.length > 0 || lsRows.length > 0 || bmRows.length > 0 || phRows.length > 0;

  const [busy, setBusy] = useState<null | "pdf" | "email">(null);

  /** Susun laporan dari baris yang sama yang dirender di layar ini. */
  const buildHtml = useCallback(
    (customerName: string) =>
      buildHealthReportHtml({
        customerName,
        assessedBy: health?.filled_by_trainer_name ?? null,
        assessedAt: health?.updated_at ?? null,
        // Berlaku 2 bulan sejak pengisian — sama dengan aturan "Valid Until"
        // di ringkasan Health Assessment sisi trainer.
        validUntil: health?.updated_at
          ? new Date(new Date(health.updated_at).getTime() + 60 * 24 * 60 * 60 * 1000).toISOString()
          : null,
        sections: [
          { title: "Goals", rows: gRows },
          { title: "Health Screening (PAR-Q)", rows: pqRows },
          { title: "Lifestyle", rows: lsRows },
          { title: "Body Measurement", rows: bmRows },
          { title: "Physical", rows: phRows },
        ],
      }),
    [health, gRows, pqRows, lsRows, bmRows, phRows]
  );

  const handleDownloadPdf = useCallback(async () => {
    setBusy("pdf");
    try {
      const { data: auth } = await supabase.auth.getUser();
      const { data: prof } = await supabase
        .from("profiles")
        .select("full_name")
        .eq("id", auth.user?.id ?? "")
        .maybeSingle();

      // Dimuat saat dipakai saja: expo-print/expo-sharing modul native, jadi
      // di binary yang belum di-rebuild import statis akan meledak saat layar
      // dibuka, bukan saat tombol ditekan.
      const Print = await import("expo-print");
      const Sharing = await import("expo-sharing");

      const { uri } = await Print.printToFileAsync({
        html: buildHtml(prof?.full_name ?? "Member"),
      });

      if (await Sharing.isAvailableAsync()) {
        // Lewat share sheet supaya user bisa menyimpan ke Files/Drive sendiri;
        // menulis langsung ke folder Download butuh izin penyimpanan tambahan.
        await Sharing.shareAsync(uri, { mimeType: "application/pdf", UTI: "com.adobe.pdf" });
      } else {
        showAppAlert({ type: "success", title: "PDF dibuat", message: uri });
      }
    } catch (e: any) {
      logErrorToServer({ error: e, tag: "HealthDocument:pdf" });
      showAppAlert({
        type: "error",
        title: "Gagal membuat PDF",
        message: String(e?.message ?? "").includes("ExpoPrint")
          ? "Fitur PDF butuh aplikasi versi terbaru (rebuild native). Sementara pakai \"Kirim ke Email\"."
          : e?.message ?? "Coba lagi.",
      });
    } finally {
      setBusy(null);
    }
  }, [buildHtml]);

  const handleEmail = useCallback(async () => {
    setBusy("email");
    try {
      const { data: auth } = await supabase.auth.getUser();
      const email = auth.user?.email;
      if (!email) throw new Error("Email akun tidak ditemukan.");

      const { data: prof } = await supabase
        .from("profiles")
        .select("full_name")
        .eq("id", auth.user?.id ?? "")
        .maybeSingle();

      const { error } = await supabase.functions.invoke("send-health-assessment", {
        body: { html: buildHtml(prof?.full_name ?? "Member") },
      });
      if (error) throw error;

      showAppAlert({
        type: "success",
        title: "Terkirim",
        message: `Hasil Health Assessment dikirim ke ${email}.`,
      });
    } catch (e: any) {
      logErrorToServer({ error: e, tag: "HealthDocument:email" });
      showAppAlert({
        type: "error",
        title: "Gagal mengirim email",
        message: e?.message ?? "Layanan email belum aktif.",
      });
    } finally {
      setBusy(null);
    }
  }, [buildHtml]);


  const cardStyle = {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
  } as const;

  return (
    <GradientPage>
      <BackHeader title="Dokumen Kesehatan" backTo="back" />

      {loading ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator color="#E7CA66" />
          <Text style={{ color: colors.subtext, marginTop: 10, fontSize: 12 }}>Memuat dokumen kesehatan...</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: wp("5%"), paddingBottom: hp("5%") }}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#E7CA66" />}
        >
          {/* Info meta */}
          <View style={{ marginTop: 6, marginBottom: 14 }}>
            <Text style={{ color: colors.subtext, fontSize: 12, lineHeight: 18 }}>
              Ringkasan Health Assessment Anda (Goals, PAR-Q, Lifestyle, Body Measurement, Physical). Dokumen ini tetap tersedia selama pelatihan berjalan maupun setelah selesai.
            </Text>
            {health?.updated_at && (
              <Text style={{ color: colors.placeholder, fontSize: 11, marginTop: 6 }}>
                Diperbarui: {formatUpdated(health.updated_at)}
                {health?.filled_by_trainer_name ? ` • oleh ${health.filled_by_trainer_name}` : ""}
              </Text>
            )}
          </View>

          {hasData && (
            <View style={{ flexDirection: "row", gap: 10, marginBottom: 14 }}>
              <TouchableOpacity
                activeOpacity={0.85}
                disabled={busy !== null}
                onPress={handleDownloadPdf}
                style={{
                  flex: 1, borderRadius: 12, paddingVertical: 13, alignItems: "center",
                  backgroundColor: "#E7CA66", opacity: busy ? 0.6 : 1,
                }}
              >
                <Text style={{ color: "#0A0A0A", fontWeight: "700", fontSize: 13 }}>
                  {busy === "pdf" ? "Menyiapkan..." : "Download PDF"}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                disabled={busy !== null}
                onPress={handleEmail}
                style={{
                  flex: 1, borderRadius: 12, paddingVertical: 13, alignItems: "center",
                  borderWidth: 1, borderColor: "#E7CA66", opacity: busy ? 0.6 : 1,
                }}
              >
                <Text style={{ color: "#E7CA66", fontWeight: "700", fontSize: 13 }}>
                  {busy === "email" ? "Mengirim..." : "Kirim ke Email"}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {!hasData ? (
            <View style={{ alignItems: "center", padding: 28, borderRadius: 20, borderWidth: 1, borderStyle: "dashed", borderColor: colors.border, backgroundColor: colors.surface }}>
              <View style={{ width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center", backgroundColor: isLight ? "#F3F4F6" : "#1A1A1A", borderWidth: 1, borderColor: "#E7CA6640", marginBottom: 12 }}>
                <HeartIcon size={28} color="#E7CA66" />
              </View>
              <Text style={{ color: colors.subtext, fontWeight: "700", fontSize: 14 }}>Belum Ada Dokumen</Text>
              <Text style={{ color: colors.placeholder, fontSize: 12, textAlign: "center", marginTop: 6, lineHeight: 18 }}>
                Dokumen Health Assessment akan muncul setelah Anda atau trainer mengisinya saat sesi pertama.
              </Text>
            </View>
          ) : (
            <>
              {/* Risiko */}
              {riskRows.length > 0 && (
                <View style={{ ...cardStyle, backgroundColor: "#F59E0B12", borderColor: "#F59E0B40" }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 }}>
                    <ExclamationTriangleIcon size={16} color="#F59E0B" />
                    <Text style={{ color: "#F59E0B", fontWeight: "800", fontSize: 13 }}>Perlu Perhatian ({riskRows.length})</Text>
                  </View>
                  {riskRows.map((r, i) => (
                    <Text key={i} style={{ color: isLight ? "#92400E" : "#FDE68A", fontSize: 12, lineHeight: 17, marginBottom: 4 }}>
                      • {r.label}: {r.value}
                    </Text>
                  ))}
                </View>
              )}

              {/* Goals */}
              {gRows.length > 0 && (
                <>
                  <SectionTitle icon={<HeartIcon size={18} color="#E7CA66" />} title="Goals" count={gRows.length} textColor={colors.text} />
                  {gRows.map((r, i) => (
                    <View key={i} style={cardStyle}>
                      <Text style={{ color: colors.subtext, fontSize: 11, lineHeight: 16, marginBottom: 4 }}>{r.label}</Text>
                      <Text style={{ color: colors.text, fontSize: 13, fontWeight: "600" }}>{r.value}</Text>
                    </View>
                  ))}
                </>
              )}

              {/* PAR-Q */}
              {pqRows.length > 0 && (
                <>
                  <SectionTitle icon={<HeartIcon size={18} color="#E7CA66" />} title="Health Screening (PAR-Q)" count={pqRows.length} textColor={colors.text} />
                  {pqRows.map((r, i) => (
                    <View key={i} style={cardStyle}>
                      <Text style={{ color: colors.text, fontSize: 12, lineHeight: 18, marginBottom: 8 }}>{r.label}</Text>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, backgroundColor: (r.risk ? "#F59E0B" : "#22c55e") + "18", borderWidth: 1, borderColor: (r.risk ? "#F59E0B" : "#22c55e") + "50" }}>
                        {r.risk ? <ExclamationTriangleIcon size={12} color="#F59E0B" /> : <CheckCircleIcon size={12} color="#22c55e" />}
                        <Text style={{ color: r.risk ? "#F59E0B" : "#22c55e", fontSize: 11, fontWeight: "700" }}>{r.value}</Text>
                      </View>
                    </View>
                  ))}
                </>
              )}

              {/* Lifestyle */}
              {lsRows.length > 0 && (
                <>
                  <SectionTitle icon={<ClipboardDocumentListIcon size={18} color="#E7CA66" />} title="Lifestyle" count={lsRows.length} textColor={colors.text} />
                  {lsRows.map((r, i) => (
                    <View key={i} style={cardStyle}>
                      <Text style={{ color: colors.subtext, fontSize: 11, lineHeight: 16, marginBottom: 4 }}>{r.label}</Text>
                      <Text style={{ color: colors.text, fontSize: 13, fontWeight: "600" }}>{r.value}</Text>
                    </View>
                  ))}
                </>
              )}

              {/* Body Measurement */}
              {bmRows.length > 0 && (
                <>
                  <SectionTitle icon={<ClipboardDocumentListIcon size={18} color="#E7CA66" />} title="Body Measurement" count={bmRows.length} textColor={colors.text} />
                  {bmRows.map((r, i) => (
                    <View key={i} style={cardStyle}>
                      <Text style={{ color: colors.subtext, fontSize: 11, lineHeight: 16, marginBottom: 4 }}>{r.label}</Text>
                      <Text style={{ color: colors.text, fontSize: 13, fontWeight: "600" }}>{r.value}</Text>
                    </View>
                  ))}
                </>
              )}

              {/* Physical */}
              {phRows.length > 0 && (
                <>
                  <SectionTitle icon={<ClipboardDocumentListIcon size={18} color="#E7CA66" />} title="Physical" count={phRows.length} textColor={colors.text} />
                  {phRows.map((r, i) => (
                    <View key={i} style={cardStyle}>
                      <Text style={{ color: colors.subtext, fontSize: 11, lineHeight: 16, marginBottom: 4 }}>{r.label}</Text>
                      <Text style={{ color: r.risk ? "#F59E0B" : colors.text, fontSize: 13, fontWeight: "600" }}>{r.value}</Text>
                    </View>
                  ))}
                </>
              )}
            </>
          )}
        </ScrollView>
      )}
    </GradientPage>
  );
}
