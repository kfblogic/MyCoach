// CustomerHealthModal.tsx
// Modal trainer isi data kesehatan customer (PAR-Q + Gaya Hidup)
// Muncul saat customer belum punya profil kesehatan (first training).
// Data disimpan ke tabel customer_health_profiles di Supabase.
//
// SQL (jalankan di Supabase SQL Editor):
// CREATE TABLE IF NOT EXISTS customer_health_profiles (
//   id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
//   customer_id UUID REFERENCES profiles(id) ON DELETE CASCADE UNIQUE,
//   parq_data JSONB NOT NULL DEFAULT '[]',
//   lifestyle_data JSONB NOT NULL DEFAULT '[]',
//   filled_by_trainer_id UUID,
//   filled_by_trainer_name TEXT,
//   created_at TIMESTAMPTZ DEFAULT NOW(),
//   updated_at TIMESTAMPTZ DEFAULT NOW()
// );
// ALTER TABLE customer_health_profiles ENABLE ROW LEVEL SECURITY;
// CREATE POLICY "Trainer can insert/update" ON customer_health_profiles FOR ALL USING (true) WITH CHECK (true);
// CREATE POLICY "Everyone can read" ON customer_health_profiles FOR SELECT USING (true);

import React, { useCallback, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Modal,
  ActivityIndicator,
  Alert,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import {
  ArrowLeftIcon,
  ExclamationTriangleIcon,
  HeartIcon,
  ClipboardDocumentListIcon,
  CheckCircleIcon,
} from "react-native-heroicons/solid";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { supabase } from "@lib/supabase";

// ─── Constants ────────────────────────────────────────────────────────────────
const GOLD = "#C79B44";
const GOLD_LIGHT = "#E7CA66";
const BG = "#0D0D0D";
const CARD = "#1A1812";
const CARD2 = "#1F1E1A";
const TEXT = "#F3E8C9";
const TEXT_SUB = "#A89060";
const BORDER = "#2E2A1E";

// ─── PAR-Q ────────────────────────────────────────────────────────────────────
const PAR_Q = [
  "Apakah dokter pernah mengatakan bahwa customer memiliki penyakit jantung dan hanya boleh melakukan aktivitas fisik yang direkomendasikan dokter?",
  "Apakah customer pernah merasakan nyeri di dada saat melakukan aktivitas fisik?",
  "Apakah customer pernah merasakan nyeri dada saat tidak melakukan aktivitas fisik dalam beberapa bulan terakhir?",
  "Apakah customer pernah kehilangan kesadaran (pingsan) atau pusing yang menyebabkan kehilangan keseimbangan?",
  "Apakah customer memiliki masalah tulang atau sendi yang bisa memburuk akibat aktivitas fisik?",
  "Apakah dokter meresepkan obat untuk tekanan darah atau kondisi jantung customer?",
  "Apakah ada alasan medis lain mengapa customer tidak boleh melakukan aktivitas fisik?",
];

type QType = "text" | "yesno" | "yesno_text" | "scale" | "days" | "low_med_high";
interface LifeQ { id: number; question: string; type: QType; placeholder?: string; required?: boolean; }

const LIFESTYLE_QS: LifeQ[] = [
  { id: 1, type: "text", question: "Aktivitas olahraga apa yang saat ini diikuti customer?", placeholder: "Contoh: lari, angkat beban..." },
  { id: 2, type: "days", question: "Berapa hari per minggu customer berolahraga minimal 60 menit intensitas sedang?", required: true },
  { id: 3, type: "scale", question: "Skala 0–10: Seberapa penting tujuan kebugaran bagi customer?", required: true },
  { id: 4, type: "scale", question: "Skala 0–10: Seberapa sehat pola makan customer secara keseluruhan?", required: true },
  { id: 5, type: "yesno_text", question: "Apakah customer mengikuti diet tertentu? Jika ya, diet apa?", placeholder: "Contoh: diet keto..." },
  { id: 6, type: "low_med_high", question: "Bagaimana asupan garam harian customer?", required: true },
  { id: 7, type: "low_med_high", question: "Bagaimana asupan gula harian customer?", required: true },
  { id: 8, type: "low_med_high", question: "Bagaimana asupan lemak harian customer?", required: true },
  { id: 9, type: "scale", question: "Skala 0–10: Seberapa efektif customer mengendalikan godaan makanan cepat saji?", required: true },
  { id: 10, type: "text", question: "Berapa banyak minuman beralkohol yang dikonsumsi per minggu?", placeholder: "Contoh: tidak ada, 1-2 gelas..." },
  { id: 11, type: "yesno_text", question: "Apakah customer mengonsumsi minuman berkafein? Berapa banyak?", placeholder: "Contoh: 3-4 cangkir kopi..." },
  { id: 12, type: "yesno", question: "Apakah customer merasa cukup tidur dan bangun segar setiap hari?", required: true },
  { id: 13, type: "scale", question: "Skala 0–10: Tingkat stres rata-rata customer?", required: true },
  { id: 14, type: "text", question: "Teknik apa yang digunakan customer untuk mengelola stres?", placeholder: "Contoh: meditasi, olahraga..." },
  { id: 15, type: "yesno", question: "Apakah customer merokok tembakau atau menggunakan vaporizer?", required: true },
  { id: 16, type: "yesno_text", question: "Apakah customer pernah mengalami cedera/operasi dengan rehabilitasi selesai?", placeholder: "Jelaskan riwayat cedera..." },
  { id: 17, type: "yesno_text", question: "Apakah customer memiliki kondisi kesehatan kronis (kardiovaskular, hipertensi, diabetes)?", placeholder: "Mohon jelaskan kondisi..." },
  { id: 18, type: "yesno_text", question: "Apakah customer sedang mengonsumsi obat-obatan? Sudah ada izin dokter?", placeholder: "Sebutkan obat-obatan..." },
];

// ─── Sub-components ────────────────────────────────────────────────────────────
const YesNoToggle = ({ value, onChange }: { value: boolean | null; onChange: (v: boolean) => void }) => (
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
            flex: 1, paddingVertical: 10, borderRadius: 12, borderWidth: 1.5,
            borderColor: active ? opt.activeColor : BORDER,
            backgroundColor: active ? opt.activeBg : CARD2,
            alignItems: "center",
          }}
        >
          <Text style={{ color: active ? opt.activeColor : TEXT_SUB, fontWeight: "600", fontSize: 13 }}>
            {opt.label}
          </Text>
        </TouchableOpacity>
      );
    })}
  </View>
);

const ScalePicker = ({ value, onChange }: { value: number | null; onChange: (v: number) => void }) => (
  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
    {Array.from({ length: 11 }, (_, i) => {
      const active = value === i;
      return (
        <TouchableOpacity
          key={i} onPress={() => onChange(i)}
          style={{
            width: 34, height: 34, borderRadius: 17, borderWidth: 1.5,
            borderColor: active ? GOLD_LIGHT : BORDER,
            backgroundColor: active ? "#2A2110" : CARD2,
            alignItems: "center", justifyContent: "center",
          }}
        >
          <Text style={{ color: active ? GOLD_LIGHT : TEXT_SUB, fontWeight: active ? "700" : "400", fontSize: 12 }}>{i}</Text>
        </TouchableOpacity>
      );
    })}
  </View>
);

const DayPicker = ({ value, onChange }: { value: number | null; onChange: (v: number) => void }) => (
  <View style={{ flexDirection: "row", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
    {Array.from({ length: 8 }, (_, i) => {
      const active = value === i;
      return (
        <TouchableOpacity
          key={i} onPress={() => onChange(i)}
          style={{
            width: 38, height: 38, borderRadius: 10, borderWidth: 1.5,
            borderColor: active ? GOLD_LIGHT : BORDER,
            backgroundColor: active ? "#2A2110" : CARD2,
            alignItems: "center", justifyContent: "center",
          }}
        >
          <Text style={{ color: active ? GOLD_LIGHT : TEXT_SUB, fontWeight: active ? "700" : "400", fontSize: 13 }}>{i}</Text>
        </TouchableOpacity>
      );
    })}
  </View>
);

const LMHPicker = ({ value, onChange }: { value: "Rendah" | "Sedang" | "Tinggi" | null; onChange: (v: "Rendah" | "Sedang" | "Tinggi") => void }) => (
  <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
    {(["Rendah", "Sedang", "Tinggi"] as const).map((opt) => {
      const active = value === opt;
      const colors = { Rendah: "#10B981", Sedang: "#F59E0B", Tinggi: "#EF4444" };
      const bgs = { Rendah: "#052E16", Sedang: "#1A1200", Tinggi: "#2D0A0A" };
      return (
        <TouchableOpacity
          key={opt} onPress={() => onChange(opt)}
          style={{
            flex: 1, paddingVertical: 10, borderRadius: 12, borderWidth: 1.5,
            borderColor: active ? colors[opt] : BORDER,
            backgroundColor: active ? bgs[opt] : CARD2,
            alignItems: "center",
          }}
        >
          <Text style={{ color: active ? colors[opt] : TEXT_SUB, fontWeight: "600", fontSize: 12 }}>{opt}</Text>
        </TouchableOpacity>
      );
    })}
  </View>
);

// ─── Types ────────────────────────────────────────────────────────────────────
type ParqAnswers = (boolean | null)[];
interface LifeAnswers { [id: number]: { bool?: boolean | null; text?: string; num?: number | null; lmh?: "Rendah" | "Sedang" | "Tinggi" | null } }

export interface CustomerHealthModalProps {
  visible: boolean;
  customerId: string;
  customerName: string;
  trainerId: string;
  trainerName: string;
  onClose: () => void;
  onHealthChecked: (hasProfile: boolean) => void;
}

// ─── Main Component ────────────────────────────────────────────────────────────
export default function CustomerHealthModal({
  visible,
  customerId,
  customerName,
  trainerId,
  trainerName,
  onClose,
  onHealthChecked,
}: CustomerHealthModalProps) {
  const [checking, setChecking] = useState(false);
  const [hasProfile, setHasProfile] = useState<boolean | null>(null);
  const [step, setStep] = useState<0 | 1 | 2>(0); // 0=check, 1=PARQ, 2=lifestyle
  const [parqAnswers, setParqAnswers] = useState<ParqAnswers>(Array(PAR_Q.length).fill(null));
  const [lifeAnswers, setLifeAnswers] = useState<LifeAnswers>({});
  const [submitting, setSubmitting] = useState(false);

  const checkProfile = useCallback(async () => {
    if (!customerId) return;
    setChecking(true);
    try {
      const { data, error } = await supabase
        .from("customer_health_profiles")
        .select("id")
        .eq("customer_id", customerId)
        .maybeSingle();

      if (error && error.code !== "PGRST116") {
        // table might not exist yet - treat as no profile
        setHasProfile(false);
        setStep(1);
        return;
      }

      if (data) {
        setHasProfile(true);
        onHealthChecked(true);
      } else {
        setHasProfile(false);
        setStep(1);
      }
    } finally {
      setChecking(false);
    }
  }, [customerId, onHealthChecked]);

  // Check on open
  React.useEffect(() => {
    if (visible && hasProfile === null) {
      checkProfile();
    }
    if (!visible) {
      setHasProfile(null);
      setStep(0);
      setParqAnswers(Array(PAR_Q.length).fill(null));
      setLifeAnswers({});
    }
  }, [visible]);

  const updateLife = useCallback((id: number, patch: Partial<LifeAnswers[number]>) => {
    setLifeAnswers((prev) => ({ ...prev, [id]: { ...(prev[id] ?? {}), ...patch } }));
  }, []);

  const validateLifestyle = (): string | null => {
    for (const q of LIFESTYLE_QS.filter((q) => q.required)) {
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
    const err = validateLifestyle();
    if (err) { Alert.alert("Belum Lengkap", err); return; }

    setSubmitting(true);
    try {
      const parqData = PAR_Q.map((q, i) => ({ question: q, answer: parqAnswers[i] ? "Ya" : "Tidak" }));
      const lifestyleData = LIFESTYLE_QS.map((q) => {
        const ans = lifeAnswers[q.id] ?? {};
        let answer = "-";
        if (q.type === "text") answer = ans.text || "-";
        else if (q.type === "yesno") answer = ans.bool === true ? "Ya" : ans.bool === false ? "Tidak" : "-";
        else if (q.type === "yesno_text") answer = ans.bool === true ? `Ya — ${ans.text || ""}` : ans.bool === false ? "Tidak" : "-";
        else if (q.type === "scale" || q.type === "days") answer = ans.num != null ? String(ans.num) : "-";
        else if (q.type === "low_med_high") answer = ans.lmh || "-";
        return { question: q.question, answer };
      });

      const { error } = await supabase.from("customer_health_profiles").upsert({
        customer_id: customerId,
        parq_data: parqData,
        lifestyle_data: lifestyleData,
        filled_by_trainer_id: trainerId,
        filled_by_trainer_name: trainerName,
        updated_at: new Date().toISOString(),
      }, { onConflict: "customer_id" });

      if (error) {
        Alert.alert("Gagal Menyimpan", error.message);
        return;
      }

      setHasProfile(true);
      onHealthChecked(true);
    } catch (e: any) {
      Alert.alert("Error", "Gagal menyimpan data kesehatan customer.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: BG }}>
        {/* Header */}
        <View style={{
          flexDirection: "row", alignItems: "center",
          paddingHorizontal: wp("5%"), paddingTop: hp("5%"), paddingBottom: hp("1.5%"),
          borderBottomWidth: 1, borderBottomColor: BORDER,
        }}>
          <TouchableOpacity
            onPress={onClose}
            style={{ padding: 8, borderRadius: 999, backgroundColor: CARD, borderWidth: 1, borderColor: BORDER }}
          >
            <ArrowLeftIcon size={wp("5%")} color="#D6B24E" />
          </TouchableOpacity>
          <View style={{ flex: 1, marginLeft: 14 }}>
            <Text style={{ color: GOLD_LIGHT, fontWeight: "bold", fontSize: 15 }}>
              {step === 1 ? "PAR-Q — " : step === 2 ? "Gaya Hidup — " : "Profil Kesehatan — "}
              {customerName}
            </Text>
            <Text style={{ color: TEXT_SUB, fontSize: 11, marginTop: 1 }}>
              {step === 1 ? "Kesiapan Aktivitas Fisik" : step === 2 ? "Kesehatan & Gaya Hidup" : "Mengecek data..."}
            </Text>
          </View>
          {step > 0 && (
            <View style={{
              width: 36, height: 36, borderRadius: 18,
              backgroundColor: step === 1 ? "#2A1C00" : "#052E16",
              borderWidth: 1, borderColor: step === 1 ? GOLD : "#10B981",
              alignItems: "center", justifyContent: "center",
            }}>
              {step === 1 ? <HeartIcon size={18} color={GOLD} /> : <ClipboardDocumentListIcon size={18} color="#10B981" />}
            </View>
          )}
        </View>

        {/* Progress bar */}
        {step > 0 && (
          <View style={{ flexDirection: "row", paddingHorizontal: wp("5%"), paddingVertical: 10, gap: 8 }}>
            {[1, 2].map((s) => (
              <View key={s} style={{
                flex: 1, height: 4, borderRadius: 2,
                backgroundColor: s < step ? "#10B981" : s === step ? GOLD : BORDER,
              }} />
            ))}
          </View>
        )}

        {/* Content */}
        {checking || step === 0 ? (
          <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
            <ActivityIndicator color={GOLD_LIGHT} size="large" />
            <Text style={{ color: TEXT_SUB, marginTop: 12, fontSize: 14 }}>
              Mengecek profil kesehatan customer...
            </Text>
          </View>
        ) : hasProfile ? (
          <View style={{ flex: 1, justifyContent: "center", alignItems: "center", padding: 32 }}>
            <CheckCircleIcon size={64} color="#10B981" />
            <Text style={{ color: "#10B981", fontSize: 18, fontWeight: "bold", marginTop: 16 }}>
              Data Kesehatan Tersedia
            </Text>
            <Text style={{ color: TEXT_SUB, textAlign: "center", marginTop: 8, fontSize: 13, lineHeight: 20 }}>
              Customer sudah memiliki data kesehatan gaya hidup yang tersimpan dari pelatihan sebelumnya.
            </Text>
            <TouchableOpacity
              onPress={() => { onHealthChecked(true); onClose(); }}
              style={{
                marginTop: 28, paddingHorizontal: 40, paddingVertical: 14,
                borderRadius: 30, backgroundColor: GOLD_LIGHT,
              }}
            >
              <Text style={{ color: "#000", fontWeight: "bold", fontSize: 15 }}>Lanjutkan Start Pelatihan</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <ScrollView
            contentContainerStyle={{ paddingHorizontal: wp("5%"), paddingBottom: hp("4%"), paddingTop: 8 }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Step 1: PAR-Q */}
            {step === 1 && (
              <>
                <View style={{
                  backgroundColor: "#1A1000", borderRadius: 14, borderWidth: 1, borderColor: "#7C5A00",
                  padding: 12, marginBottom: 16, flexDirection: "row", alignItems: "flex-start", gap: 10,
                }}>
                  <ExclamationTriangleIcon size={18} color="#F59E0B" style={{ marginTop: 2 }} />
                  <Text style={{ color: "#FDE68A", fontSize: 11, flex: 1, lineHeight: 17 }}>
                    Isi berdasarkan kondisi dan riwayat kesehatan customer. Jawab dengan jujur untuk keselamatan latihan.
                  </Text>
                </View>

                {PAR_Q.map((q, i) => (
                  <View key={i} style={{
                    backgroundColor: CARD, borderRadius: 14, borderWidth: 1,
                    borderColor: parqAnswers[i] === true ? "#EF444440" : parqAnswers[i] === false ? "#10B98140" : BORDER,
                    padding: 12, marginBottom: 10,
                  }}>
                    <Text style={{ color: TEXT_SUB, fontSize: 10, marginBottom: 4 }}>Pertanyaan {i + 1}</Text>
                    <Text style={{ color: TEXT, fontSize: 13, lineHeight: 19 }}>{q}</Text>
                    <YesNoToggle value={parqAnswers[i]} onChange={(val) => {
                      const next = [...parqAnswers];
                      next[i] = val;
                      setParqAnswers(next);
                    }} />
                  </View>
                ))}

                <TouchableOpacity
                  onPress={() => {
                    if (parqAnswers.some((a) => a === null)) {
                      Alert.alert("Belum Lengkap", "Harap jawab semua pertanyaan PAR-Q.");
                      return;
                    }
                    setStep(2);
                  }}
                  style={{ marginTop: 8 }}
                >
                  <LinearGradient
                    colors={["#E7CA66", "#C79B44", "#B8860B"]}
                    start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                    style={{ paddingVertical: 14, borderRadius: 30, alignItems: "center" }}
                  >
                    <Text style={{ color: "#fff", fontWeight: "bold", fontSize: 14 }}>LANJUT KE GAYA HIDUP</Text>
                  </LinearGradient>
                </TouchableOpacity>
              </>
            )}

            {/* Step 2: Lifestyle */}
            {step === 2 && (
              <>
                {LIFESTYLE_QS.map((q) => {
                  const ans = lifeAnswers[q.id] ?? {};
                  return (
                    <View key={q.id} style={{
                      backgroundColor: CARD, borderRadius: 14, borderWidth: 1, borderColor: BORDER,
                      padding: 12, marginBottom: 10,
                    }}>
                      <View style={{ flexDirection: "row", alignItems: "flex-start", marginBottom: 4, gap: 6 }}>
                        <View style={{ backgroundColor: "#2A2110", borderRadius: 8, paddingHorizontal: 7, paddingVertical: 2 }}>
                          <Text style={{ color: GOLD, fontWeight: "bold", fontSize: 10 }}>{q.id}</Text>
                        </View>
                        {q.required && <Text style={{ color: "#EF4444", fontSize: 11 }}>*</Text>}
                      </View>
                      <Text style={{ color: TEXT, fontSize: 13, lineHeight: 19 }}>{q.question}</Text>

                      {q.type === "text" && (
                        <TextInput
                          placeholder={q.placeholder} placeholderTextColor="#5A4E30"
                          value={ans.text || ""} onChangeText={(t) => updateLife(q.id, { text: t })}
                          multiline style={{
                            marginTop: 8, backgroundColor: CARD2, borderWidth: 1,
                            borderColor: ans.text ? GOLD + "60" : BORDER, borderRadius: 10,
                            padding: 10, color: TEXT, fontSize: 13, minHeight: 52, textAlignVertical: "top",
                          }}
                        />
                      )}
                      {q.type === "yesno" && (
                        <YesNoToggle value={ans.bool ?? null} onChange={(v) => updateLife(q.id, { bool: v })} />
                      )}
                      {q.type === "yesno_text" && (
                        <>
                          <YesNoToggle value={ans.bool ?? null} onChange={(v) => updateLife(q.id, { bool: v })} />
                          {ans.bool === true && (
                            <TextInput
                              placeholder={q.placeholder} placeholderTextColor="#5A4E30"
                              value={ans.text || ""} onChangeText={(t) => updateLife(q.id, { text: t })}
                              multiline style={{
                                marginTop: 8, backgroundColor: CARD2, borderWidth: 1,
                                borderColor: GOLD + "60", borderRadius: 10, padding: 10,
                                color: TEXT, fontSize: 13, minHeight: 52, textAlignVertical: "top",
                              }}
                            />
                          )}
                        </>
                      )}
                      {q.type === "scale" && (
                        <>
                          <ScalePicker value={ans.num ?? null} onChange={(v) => updateLife(q.id, { num: v })} />
                          <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 4 }}>
                            <Text style={{ color: TEXT_SUB, fontSize: 9 }}>Sangat rendah</Text>
                            <Text style={{ color: TEXT_SUB, fontSize: 9 }}>Sangat tinggi</Text>
                          </View>
                        </>
                      )}
                      {q.type === "days" && (
                        <>
                          <DayPicker value={ans.num ?? null} onChange={(v) => updateLife(q.id, { num: v })} />
                          <Text style={{ color: TEXT_SUB, fontSize: 9, marginTop: 4 }}>hari per minggu</Text>
                        </>
                      )}
                      {q.type === "low_med_high" && (
                        <LMHPicker value={ans.lmh ?? null} onChange={(v) => updateLife(q.id, { lmh: v })} />
                      )}
                    </View>
                  );
                })}

                <TouchableOpacity onPress={handleSubmit} disabled={submitting} style={{ marginTop: 8 }}>
                  <LinearGradient
                    colors={submitting ? ["#3A3324", "#2E2820"] : ["#E7CA66", "#C79B44", "#B8860B"]}
                    start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                    style={{ paddingVertical: 14, borderRadius: 30, alignItems: "center", opacity: submitting ? 0.7 : 1 }}
                  >
                    <Text style={{ color: "#fff", fontWeight: "bold", fontSize: 14 }}>
                      {submitting ? "MENYIMPAN..." : "SIMPAN & MULAI PELATIHAN"}
                    </Text>
                  </LinearGradient>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setStep(1)}
                  style={{ alignSelf: "center", marginTop: 14, paddingVertical: 8 }}
                >
                  <Text style={{ color: GOLD, textDecorationLine: "underline", fontSize: 12 }}>Kembali ke PAR-Q</Text>
                </TouchableOpacity>
              </>
            )}
          </ScrollView>
        )}
      </View>
    </Modal>
  );
}
