// app/customer/booking/health-questionnaire.tsx
import React, { useState, useRef, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Animated,
} from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { showAppAlert } from "@components/ui/AppAlert";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import { RFValue } from "react-native-responsive-fontsize";
// Ikon paket Figma; nama lama dipertahankan sebagai alias agar JSX tak berubah.
import {
  BackIconFigma as ArrowLeftIcon,
  WarningIcon as ExclamationTriangleIcon,
  CheckIcon as CheckCircleIcon,
  HealthIcon as HeartIcon,
  TodoIcon as ClipboardDocumentListIcon,
} from "@lib/icons";
import { SafeAreaView } from "react-native-safe-area-context";

// ─── PAR-Q ────────────────────────────────────────────────────────────────────
const PAR_Q = [
  "Apakah dokter pernah mengatakan Anda memiliki penyakit jantung dan hanya boleh melakukan aktivitas fisik yang direkomendasikan dokter?",
  "Apakah Anda pernah merasakan nyeri di dada saat melakukan aktivitas fisik?",
  "Apakah Anda pernah merasakan nyeri dada saat tidak melakukan aktivitas fisik dalam beberapa bulan terakhir?",
  "Apakah Anda pernah kehilangan kesadaran (pingsan) atau pusing yang menyebabkan Anda kehilangan keseimbangan?",
  "Apakah Anda memiliki masalah tulang atau sendi (seperti punggung, lutut, atau pinggul) yang bisa memburuk akibat aktivitas fisik?",
  "Apakah dokter Anda saat ini meresepkan obat untuk tekanan darah atau kondisi jantung Anda?",
  "Apakah Anda mengetahui alasan medis lain mengapa Anda tidak boleh melakukan aktivitas fisik?",
];

// ─── Lifestyle question types ─────────────────────────────────────────────────
type QType = "text" | "yesno" | "yesno_text" | "scale" | "days" | "low_med_high";

interface LifeQ {
  id: number;
  question: string;
  type: QType;
  placeholder?: string;
  required?: boolean;
}

const LIFESTYLE_QS: LifeQ[] = [
  {
    id: 1,
    type: "text",
    question: "Aktivitas olahraga apa yang saat ini Anda ikuti?",
    placeholder: "Contoh: lari, angkat beban, olahraga kelompok...",
  },
  {
    id: 2,
    type: "days",
    question: "Berapa hari dalam seminggu Anda berolahraga setidaknya 60 menit dengan intensitas sedang?",
    required: true,
  },
  {
    id: 3,
    type: "scale",
    question: "Skala 0–10: Seberapa penting tujuan kebugaran bagi Anda?",
    required: true,
  },
  {
    id: 4,
    type: "scale",
    question: "Skala 0–10: Seberapa sehat pola makan Anda secara keseluruhan?",
    required: true,
  },
  {
    id: 5,
    type: "yesno_text",
    question: "Apakah Anda mengikuti diet tertentu saat ini? Jika ya, diet apa dan untuk alasan apa?",
    placeholder: "Contoh: diet keto untuk menurunkan berat badan...",
  },
  {
    id: 6,
    type: "low_med_high",
    question: "Bagaimana Anda menilai asupan garam harian Anda?",
    required: true,
  },
  {
    id: 7,
    type: "low_med_high",
    question: "Bagaimana Anda menilai asupan gula harian Anda?",
    required: true,
  },
  {
    id: 8,
    type: "low_med_high",
    question: "Bagaimana Anda menilai asupan lemak harian Anda?",
    required: true,
  },
  {
    id: 9,
    type: "scale",
    question: "Skala 0–10: Seberapa efektif Anda mengendalikan godaan makanan cepat saji?",
    required: true,
  },
  {
    id: 10,
    type: "text",
    question: "Berapa banyak minuman beralkohol yang Anda konsumsi per minggu?",
    placeholder: "Contoh: tidak ada, 1-2 gelas per minggu...",
  },
  {
    id: 11,
    type: "yesno_text",
    question: "Apakah Anda mengonsumsi minuman berkafein (kopi, teh, soda, minuman energi)? Berapa banyak per minggu?",
    placeholder: "Contoh: 3-4 cangkir kopi per minggu...",
  },
  {
    id: 12,
    type: "yesno",
    question: "Apakah Anda merasa cukup tidur dan bangun dengan perasaan segar setiap hari?",
    required: true,
  },
  {
    id: 13,
    type: "scale",
    question: "Skala 0–10: Bagaimana Anda menilai tingkat stres rata-rata Anda?",
    required: true,
  },
  {
    id: 14,
    type: "text",
    question: "Teknik apa yang Anda gunakan untuk mengelola stres?",
    placeholder: "Contoh: meditasi, olahraga, jalan-jalan...",
  },
  {
    id: 15,
    type: "yesno",
    question: "Apakah Anda merokok tembakau atau menggunakan vaporizer/rokok elektrik?",
    required: true,
  },
  {
    id: 16,
    type: "yesno_text",
    question: "Jika Anda pernah mengalami cedera atau operasi, apakah rehabilitasinya selesai dengan benar dan mendapat izin dokter untuk beraktivitas?",
    placeholder: "Jelaskan riwayat cedera atau operasi Anda...",
  },
  {
    id: 17,
    type: "yesno_text",
    question: "Apakah Anda memiliki kondisi kesehatan kronis? (penyakit kardiovaskular, gangguan paru-paru, hipertensi, diabetes, atau kanker)",
    placeholder: "Mohon jelaskan kondisi Anda...",
  },
  {
    id: 18,
    type: "yesno_text",
    question: "Apakah Anda sedang mengonsumsi obat-obatan? Jika ya, apakah Anda telah mendapat izin dokter untuk beraktivitas fisik?",
    placeholder: "Sebutkan obat-obatan yang Anda konsumsi...",
  },
];

// ─── Color constants ───────────────────────────────────────────────────────────
const GOLD = "#C79B44";
const GOLD_LIGHT = "#E7CA66";
const BG = "#0D0D0D";
const CARD = "#1A1812";
const CARD2 = "#1F1E1A";
const TEXT = "#F3E8C9";
const TEXT_SUB = "#A89060";
const BORDER = "#2E2A1E";

// ─── Sub-components ────────────────────────────────────────────────────────────

const YesNoToggle = ({
  value,
  onChange,
}: {
  value: boolean | null;
  onChange: (v: boolean) => void;
}) => (
  <View style={{ flexDirection: "row", gap: 10, marginTop: 8 }}>
    {[
      { label: "Ya", val: true, activeColor: "#EF4444", activeBg: "#2D0A0A" },
      { label: "Tidak", val: false, activeColor: "#10B981", activeBg: "#052E16" },
    ].map((opt) => {
      const active = value === opt.val;
      return (
        <TouchableOpacity
          key={opt.label}
          onPress={() => onChange(opt.val)}
          style={{
            flex: 1,
            paddingVertical: 10,
            borderRadius: 12,
            borderWidth: 1.5,
            borderColor: active ? opt.activeColor : BORDER,
            backgroundColor: active ? opt.activeBg : CARD2,
            alignItems: "center",
          }}
        >
          <Text
            style={{
              color: active ? opt.activeColor : TEXT_SUB,
              fontWeight: "600",
              fontSize: RFValue(13),
            }}
          >
            {opt.label}
          </Text>
        </TouchableOpacity>
      );
    })}
  </View>
);

const ScalePicker = ({
  value,
  onChange,
}: {
  value: number | null;
  onChange: (v: number) => void;
}) => (
  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
    {Array.from({ length: 11 }, (_, i) => {
      const active = value === i;
      return (
        <TouchableOpacity
          key={i}
          onPress={() => onChange(i)}
          style={{
            width: 36,
            height: 36,
            borderRadius: 18,
            borderWidth: 1.5,
            borderColor: active ? GOLD_LIGHT : BORDER,
            backgroundColor: active ? "#2A2110" : CARD2,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text
            style={{
              color: active ? GOLD_LIGHT : TEXT_SUB,
              fontWeight: active ? "700" : "400",
              fontSize: RFValue(12),
            }}
          >
            {i}
          </Text>
        </TouchableOpacity>
      );
    })}
  </View>
);

const DayPicker = ({
  value,
  onChange,
}: {
  value: number | null;
  onChange: (v: number) => void;
}) => (
  <View style={{ flexDirection: "row", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
    {Array.from({ length: 8 }, (_, i) => {
      const active = value === i;
      return (
        <TouchableOpacity
          key={i}
          onPress={() => onChange(i)}
          style={{
            width: 40,
            height: 40,
            borderRadius: 12,
            borderWidth: 1.5,
            borderColor: active ? GOLD_LIGHT : BORDER,
            backgroundColor: active ? "#2A2110" : CARD2,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text
            style={{
              color: active ? GOLD_LIGHT : TEXT_SUB,
              fontWeight: active ? "700" : "400",
              fontSize: RFValue(13),
            }}
          >
            {i}
          </Text>
        </TouchableOpacity>
      );
    })}
  </View>
);

const LMHPicker = ({
  value,
  onChange,
}: {
  value: "Rendah" | "Sedang" | "Tinggi" | null;
  onChange: (v: "Rendah" | "Sedang" | "Tinggi") => void;
}) => (
  <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
    {(["Rendah", "Sedang", "Tinggi"] as const).map((opt) => {
      const active = value === opt;
      const colors: Record<string, string> = {
        Rendah: "#10B981",
        Sedang: "#F59E0B",
        Tinggi: "#EF4444",
      };
      const bgColors: Record<string, string> = {
        Rendah: "#052E16",
        Sedang: "#1A1200",
        Tinggi: "#2D0A0A",
      };
      return (
        <TouchableOpacity
          key={opt}
          onPress={() => onChange(opt)}
          style={{
            flex: 1,
            paddingVertical: 10,
            borderRadius: 12,
            borderWidth: 1.5,
            borderColor: active ? colors[opt] : BORDER,
            backgroundColor: active ? bgColors[opt] : CARD2,
            alignItems: "center",
          }}
        >
          <Text
            style={{
              color: active ? colors[opt] : TEXT_SUB,
              fontWeight: "600",
              fontSize: RFValue(12),
            }}
          >
            {opt}
          </Text>
        </TouchableOpacity>
      );
    })}
  </View>
);

// ─── Answer state types ────────────────────────────────────────────────────────
type ParqAnswers = (boolean | null)[];

interface LifeAnswers {
  [id: number]: {
    bool?: boolean | null;
    text?: string;
    num?: number | null;
    lmh?: "Rendah" | "Sedang" | "Tinggi" | null;
  };
}

// ─── Main screen ───────────────────────────────────────────────────────────────
export default function HealthQuestionnaire() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    coachId?: string;
    serviceCategoryId?: string;
    serviceCategoryName?: string;
    serviceDuration?: string;
    mode?: string;
    packageId?: string;
  }>();

  const [step, setStep] = useState<1 | 2>(1);
  const [parqAnswers, setParqAnswers] = useState<ParqAnswers>(
    Array(PAR_Q.length).fill(null)
  );
  const [lifeAnswers, setLifeAnswers] = useState<LifeAnswers>({});
  const [submitting, setSubmitting] = useState(false);

  const slideAnim = useRef(new Animated.Value(0)).current;

  const animateStep = () => {
    slideAnim.setValue(30);
    Animated.timing(slideAnim, {
      toValue: 0,
      duration: 300,
      useNativeDriver: true,
    }).start();
  };

  const parqHasYes = parqAnswers.some((a) => a === true);
  const parqAllAnswered = parqAnswers.every((a) => a !== null);

  const goToStep2 = () => {
    if (!parqAllAnswered) {
      showAppAlert({ type: "warning", title: "Belum Lengkap", message: "Harap jawab semua pertanyaan PAR-Q terlebih dahulu." });
      return;
    }
    setStep(2);
    animateStep();
  };

  const updateParq = (idx: number, val: boolean) => {
    setParqAnswers((prev) => {
      const next = [...prev];
      next[idx] = val;
      return next;
    });
  };

  const updateLife = useCallback(
    (id: number, patch: Partial<LifeAnswers[number]>) => {
      setLifeAnswers((prev) => ({
        ...prev,
        [id]: { ...(prev[id] ?? {}), ...patch },
      }));
    },
    []
  );

  const validateStep2 = (): string | null => {
    const required = LIFESTYLE_QS.filter((q) => q.required);
    for (const q of required) {
      const ans = lifeAnswers[q.id];
      if (q.type === "scale" || q.type === "days") {
        if (ans?.num == null) return `Harap isi: "${q.question.slice(0, 50)}..."`;
      }
      if (q.type === "yesno") {
        if (ans?.bool == null) return `Harap jawab: "${q.question.slice(0, 50)}..."`;
      }
      if (q.type === "low_med_high") {
        if (!ans?.lmh) return `Harap pilih: "${q.question.slice(0, 50)}..."`;
      }
    }
    return null;
  };

  const handleSubmit = async () => {
    const v = validateStep2();
    if (v) {
      showAppAlert({ type: "warning", title: "Belum Lengkap", message: v });
      return;
    }

    try {
      setSubmitting(true);
      const payload = {
        completedAt: new Date().toISOString(),
        parq: PAR_Q.map((q, i) => ({ question: q, answer: parqAnswers[i] ? "Ya" : "Tidak" })),
        lifestyle: LIFESTYLE_QS.map((q) => {
          const ans = lifeAnswers[q.id] ?? {};
          let answer: string = "-";
          if (q.type === "text") answer = ans.text || "-";
          else if (q.type === "yesno") answer = ans.bool === true ? "Ya" : ans.bool === false ? "Tidak" : "-";
          else if (q.type === "yesno_text") answer = ans.bool === true ? `Ya — ${ans.text || ""}` : ans.bool === false ? "Tidak" : "-";
          else if (q.type === "scale" || q.type === "days") answer = ans.num != null ? String(ans.num) : "-";
          else if (q.type === "low_med_high") answer = ans.lmh || "-";
          return { question: q.question, answer };
        }),
      };
      await AsyncStorage.setItem("health_questionnaire_latest", JSON.stringify(payload));
    } catch (_) {
      // non-blocking
    } finally {
      setSubmitting(false);
    }

    router.replace({
      pathname: "/customer/booking",
      params: {
        ...(params.coachId ? { coachId: params.coachId } : {}),
        ...(params.serviceCategoryId ? { serviceCategoryId: params.serviceCategoryId } : {}),
        ...(params.serviceCategoryName ? { serviceCategoryName: params.serviceCategoryName } : {}),
        ...(params.serviceDuration ? { serviceDuration: params.serviceDuration } : {}),
        ...(params.mode ? { mode: params.mode } : {}),
        ...(params.packageId ? { packageId: params.packageId } : {}),
        healthQuestionnaireCompleted: "true",
      },
    });
  };

  // ─── Step 1: PAR-Q ─────────────────────────────────────────────────────────
  const renderPARQ = () => (
    <Animated.View style={{ transform: [{ translateY: slideAnim }] }}>
      {/* Warning info */}
      <View
        style={{
          backgroundColor: "#1A1000",
          borderRadius: 16,
          borderWidth: 1,
          borderColor: "#7C5A00",
          padding: 14,
          marginBottom: hp("2.5%"),
          flexDirection: "row",
          alignItems: "flex-start",
          gap: 10,
        }}
      >
        <ExclamationTriangleIcon size={20} color="#F59E0B" style={{ marginTop: 2 }} />
        <Text style={{ color: "#FDE68A", fontSize: RFValue(11), flex: 1, lineHeight: 18 }}>
          Jawab setiap pertanyaan dengan jujur. Jika ada jawaban <Text style={{ fontWeight: "bold" }}>Ya</Text>, trainer Anda akan diberitahu untuk mempertimbangkan kondisi kesehatan Anda.
        </Text>
      </View>

      {/* Questions */}
      {PAR_Q.map((q, i) => (
        <View
          key={i}
          style={{
            backgroundColor: CARD,
            borderRadius: 16,
            borderWidth: 1,
            borderColor: parqAnswers[i] === true ? "#EF444440" : parqAnswers[i] === false ? "#10B98140" : BORDER,
            padding: 14,
            marginBottom: 12,
          }}
        >
          <Text style={{ color: TEXT_SUB, fontSize: RFValue(10), marginBottom: 4 }}>
            Pertanyaan {i + 1} dari {PAR_Q.length}
          </Text>
          <Text style={{ color: TEXT, fontSize: RFValue(13), lineHeight: 20 }}>{q}</Text>
          <YesNoToggle
            value={parqAnswers[i]}
            onChange={(val) => updateParq(i, val)}
          />
        </View>
      ))}

      {/* PAR-Q warning if any yes */}
      {parqHasYes && parqAllAnswered && (
        <View
          style={{
            backgroundColor: "#2D0A0A",
            borderRadius: 14,
            borderWidth: 1,
            borderColor: "#EF4444",
            padding: 14,
            marginBottom: 14,
            flexDirection: "row",
            gap: 10,
          }}
        >
          <ExclamationTriangleIcon size={18} color="#EF4444" style={{ marginTop: 2 }} />
          <Text style={{ color: "#FCA5A5", fontSize: RFValue(11), flex: 1, lineHeight: 18 }}>
            Anda menjawab <Text style={{ fontWeight: "bold" }}>Ya</Text> pada beberapa pertanyaan. Disarankan konsultasi dengan dokter sebelum memulai program latihan. Trainer Anda akan mengetahui kondisi ini.
          </Text>
        </View>
      )}

      <TouchableOpacity activeOpacity={0.9} onPress={goToStep2} disabled={!parqAllAnswered}>
        <LinearGradient
          colors={parqAllAnswered ? ["#E7CA66", "#C79B44", "#B8860B"] : ["#3A3324", "#2E2820"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            paddingVertical: hp("1.8%"),
            borderRadius: 30,
            alignItems: "center",
            marginTop: 4,
            opacity: parqAllAnswered ? 1 : 0.7,
          }}
        >
          <Text style={{ color: parqAllAnswered ? "#fff" : TEXT_SUB, fontWeight: "bold", fontSize: RFValue(14), letterSpacing: 1 }}>
            LANJUT
          </Text>
        </LinearGradient>
      </TouchableOpacity>
    </Animated.View>
  );

  // ─── Step 2: Lifestyle ──────────────────────────────────────────────────────
  const renderLifestyle = () => (
    <Animated.View style={{ transform: [{ translateY: slideAnim }] }}>
      {LIFESTYLE_QS.map((q) => {
        const ans = lifeAnswers[q.id] ?? {};
        return (
          <View
            key={q.id}
            style={{
              backgroundColor: CARD,
              borderRadius: 16,
              borderWidth: 1,
              borderColor: BORDER,
              padding: 14,
              marginBottom: 12,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "flex-start", marginBottom: 4, gap: 6 }}>
              <View
                style={{
                  backgroundColor: "#2A2110",
                  borderRadius: 8,
                  paddingHorizontal: 8,
                  paddingVertical: 2,
                  alignSelf: "flex-start",
                }}
              >
                <Text style={{ color: GOLD, fontWeight: "bold", fontSize: RFValue(10) }}>{q.id}</Text>
              </View>
              {q.required && (
                <Text style={{ color: "#EF4444", fontSize: RFValue(11), marginTop: 1 }}>*</Text>
              )}
            </View>
            <Text style={{ color: TEXT, fontSize: RFValue(13), lineHeight: 20 }}>{q.question}</Text>

            {/* Text input */}
            {q.type === "text" && (
              <TextInput
                placeholder={q.placeholder}
                placeholderTextColor="#5A4E30"
                value={ans.text || ""}
                onChangeText={(t) => updateLife(q.id, { text: t })}
                multiline
                style={{
                  marginTop: 10,
                  backgroundColor: CARD2,
                  borderWidth: 1,
                  borderColor: ans.text ? GOLD + "60" : BORDER,
                  borderRadius: 12,
                  padding: 12,
                  color: TEXT,
                  fontSize: RFValue(13),
                  minHeight: 60,
                  textAlignVertical: "top",
                }}
              />
            )}

            {/* Yes/No */}
            {q.type === "yesno" && (
              <YesNoToggle
                value={ans.bool ?? null}
                onChange={(v) => updateLife(q.id, { bool: v })}
              />
            )}

            {/* Yes/No + conditional text */}
            {q.type === "yesno_text" && (
              <>
                <YesNoToggle
                  value={ans.bool ?? null}
                  onChange={(v) => updateLife(q.id, { bool: v })}
                />
                {ans.bool === true && (
                  <TextInput
                    placeholder={q.placeholder}
                    placeholderTextColor="#5A4E30"
                    value={ans.text || ""}
                    onChangeText={(t) => updateLife(q.id, { text: t })}
                    multiline
                    style={{
                      marginTop: 10,
                      backgroundColor: CARD2,
                      borderWidth: 1,
                      borderColor: GOLD + "60",
                      borderRadius: 12,
                      padding: 12,
                      color: TEXT,
                      fontSize: RFValue(13),
                      minHeight: 60,
                      textAlignVertical: "top",
                    }}
                  />
                )}
              </>
            )}

            {/* Scale 0-10 */}
            {q.type === "scale" && (
              <>
                <ScalePicker
                  value={ans.num ?? null}
                  onChange={(v) => updateLife(q.id, { num: v })}
                />
                <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 4 }}>
                  <Text style={{ color: TEXT_SUB, fontSize: RFValue(9) }}>Sangat rendah</Text>
                  <Text style={{ color: TEXT_SUB, fontSize: RFValue(9) }}>Sangat tinggi</Text>
                </View>
              </>
            )}

            {/* Days 0-7 */}
            {q.type === "days" && (
              <>
                <DayPicker
                  value={ans.num ?? null}
                  onChange={(v) => updateLife(q.id, { num: v })}
                />
                <Text style={{ color: TEXT_SUB, fontSize: RFValue(9), marginTop: 4 }}>
                  hari per minggu
                </Text>
              </>
            )}

            {/* Low/Medium/High */}
            {q.type === "low_med_high" && (
              <LMHPicker
                value={ans.lmh ?? null}
                onChange={(v) => updateLife(q.id, { lmh: v })}
              />
            )}
          </View>
        );
      })}

      <TouchableOpacity activeOpacity={0.9} onPress={handleSubmit} disabled={submitting}>
        <LinearGradient
          colors={["#E7CA66", "#C79B44", "#B8860B"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            paddingVertical: hp("1.8%"),
            borderRadius: 30,
            alignItems: "center",
            marginTop: 4,
            opacity: submitting ? 0.7 : 1,
          }}
        >
          <Text style={{ color: "#fff", fontWeight: "bold", fontSize: RFValue(14), letterSpacing: 1 }}>
            {submitting ? "MENYIMPAN..." : "SELESAI & LANJUT BOOKING"}
          </Text>
        </LinearGradient>
      </TouchableOpacity>

      <TouchableOpacity
        onPress={() => {
          setStep(1);
          animateStep();
        }}
        style={{ alignSelf: "center", marginTop: 14, paddingVertical: 8 }}
      >
        <Text style={{ color: GOLD, textDecorationLine: "underline", fontSize: RFValue(12) }}>
          Kembali ke PAR-Q
        </Text>
      </TouchableOpacity>
    </Animated.View>
  );

  // ─── Layout ─────────────────────────────────────────────────────────────────
  return (
    <View style={{ flex: 1, backgroundColor: BG }}>
      <SafeAreaView style={{ flex: 1 }}>
        {/* Header */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            paddingHorizontal: wp("5%"),
            paddingVertical: hp("1.5%"),
            borderBottomWidth: 1,
            borderBottomColor: BORDER,
          }}
        >
          <TouchableOpacity
            onPress={() => router.back()}
            style={{
              padding: 8,
              borderRadius: 999,
              backgroundColor: CARD,
              borderWidth: 1,
              borderColor: BORDER,
            }}
          >
            <ArrowLeftIcon size={wp("5%")} color="#D6B24E" />
          </TouchableOpacity>

          <View style={{ flex: 1, marginLeft: 14 }}>
            <Text style={{ color: GOLD_LIGHT, fontWeight: "bold", fontSize: RFValue(15) }}>
              {step === 1 ? "PAR-Q" : "Riwayat Gaya Hidup"}
            </Text>
            <Text style={{ color: TEXT_SUB, fontSize: RFValue(10), marginTop: 1 }}>
              {step === 1
                ? "Kuesioner Kesiapan Aktivitas Fisik"
                : "Kuesioner Kesehatan & Gaya Hidup"}
            </Text>
          </View>

          {/* Step icon */}
          <View
            style={{
              width: 36,
              height: 36,
              borderRadius: 18,
              backgroundColor: step === 1 ? "#2A1C00" : "#052E16",
              borderWidth: 1,
              borderColor: step === 1 ? GOLD : "#10B981",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {step === 1 ? (
              <HeartIcon size={18} color={GOLD} />
            ) : (
              <ClipboardDocumentListIcon size={18} color="#10B981" />
            )}
          </View>
        </View>

        {/* Progress bar */}
        <View
          style={{
            flexDirection: "row",
            paddingHorizontal: wp("5%"),
            paddingTop: hp("1.5%"),
            paddingBottom: hp("0.5%"),
            gap: 8,
          }}
        >
          {[1, 2].map((s) => (
            <View
              key={s}
              style={{
                flex: 1,
                height: 4,
                borderRadius: 2,
                backgroundColor:
                  s < step ? "#10B981" : s === step ? GOLD : "#2E2A1E",
              }}
            />
          ))}
        </View>

        <Text
          style={{
            color: TEXT_SUB,
            fontSize: RFValue(10),
            textAlign: "center",
            paddingBottom: hp("1%"),
          }}
        >
          Bagian {step} dari 2
        </Text>

        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: wp("5%"),
            paddingBottom: hp("4%"),
          }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {step === 1 ? renderPARQ() : renderLifestyle()}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}
